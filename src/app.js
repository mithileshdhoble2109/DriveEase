const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const { ensureInitialized, query, queryOne, getDbMode } = require('./db/client');
const { escapeHtml, escapeXml, safeJsonParse } = require('./middleware/validate');

const authRoutes = require('./routes/auth');
const carsRoutes = require('./routes/cars');
const { router: couponsRoutes } = require('./routes/coupons');
const bookingsRoutes = require('./routes/bookings');
const reviewsRoutes = require('./routes/reviews');
const wishlistRoutes = require('./routes/wishlist');
const blogsRoutes = require('./routes/blogs');
const adminRoutes = require('./routes/admin');

const app = express();
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

function getSiteUrl(req) {
  if (process.env.SITE_URL && process.env.SITE_URL.trim() !== '') {
    return process.env.SITE_URL.trim().replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.get('host') || 'driveease.vercel.app';
  return `${proto}://${host}`;
}

// Security headers (configured to allow Tailwind CDN, Google Fonts, Unsplash images, Chart.js)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting on auth & API endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
});

// Ensure database schema & seed are ready before handling dynamic requests
app.use(async (req, res, next) => {
  if (
    req.path.startsWith('/css/') ||
    req.path.startsWith('/js/') ||
    req.path.startsWith('/assets/') ||
    req.path === '/favicon.ico'
  ) {
    return next();
  }
  try {
    await ensureInitialized();
    next();
  } catch (err) {
    console.error('Database initialization error:', err);
    if (req.path.startsWith('/api/')) {
      return res.status(500).json({ error: 'Database connection error. Please check Turso configuration.' });
    }
    next();
  }
});

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'DriveEase Car Rental API',
    database_mode: getDbMode(),
    timestamp: new Date().toISOString(),
  });
});

// Public site config for frontend (WhatsApp number, etc.)
app.get('/api/config', (req, res) => {
  res.json({
    brand: 'DriveEase',
    whatsapp_number: (process.env.WHATSAPP_NUMBER || '919876543210').replace(/\D/g, ''),
    site_url: getSiteUrl(req),
  });
});

// API Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api', apiLimiter, carsRoutes);
app.use('/api', apiLimiter, reviewsRoutes);
app.use('/api/coupons', apiLimiter, couponsRoutes);
app.use('/api/bookings', apiLimiter, bookingsRoutes);
app.use('/api/wishlist', apiLimiter, wishlistRoutes);
app.use('/api/blogs', apiLimiter, blogsRoutes);
app.use('/api/admin', apiLimiter, adminRoutes);

// Dynamic SEO robots.txt
app.get('/robots.txt', (req, res) => {
  const siteUrl = getSiteUrl(req);
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /admin.html',
      'Disallow: /bookings',
      'Disallow: /api/',
      '',
      `Sitemap: ${siteUrl}/sitemap.xml`,
    ].join('\n')
  );
});

// Dynamic SEO sitemap.xml
app.get('/sitemap.xml', async (req, res) => {
  try {
    const siteUrl = getSiteUrl(req);
    const today = new Date().toISOString().slice(0, 10);

    const cars = await query('SELECT slug, created_at FROM cars ORDER BY created_at DESC');
    const blogs = await query('SELECT slug, published_at FROM blogs ORDER BY published_at DESC');

    const staticPages = [
      { loc: '/', changefreq: 'daily', priority: '1.0' },
      { loc: '/cars', changefreq: 'daily', priority: '0.9' },
      { loc: '/compare', changefreq: 'weekly', priority: '0.7' },
      { loc: '/blog', changefreq: 'weekly', priority: '0.8' },
      { loc: '/login', changefreq: 'monthly', priority: '0.4' },
    ];

    const urlEntries = [];

    for (const page of staticPages) {
      urlEntries.push(`
  <url>
    <loc>${escapeXml(siteUrl + page.loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`);
    }

    for (const car of cars) {
      const lastmod = String(car.created_at || today).slice(0, 10);
      urlEntries.push(`
  <url>
    <loc>${escapeXml(`${siteUrl}/cars/${car.slug}`)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
  </url>`);
    }

    for (const blog of blogs) {
      const lastmod = String(blog.published_at || today).slice(0, 10);
      urlEntries.push(`
  <url>
    <loc>${escapeXml(`${siteUrl}/blog/${blog.slug}`)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`);
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urlEntries.join('')}
</urlset>`;

    res.set('Content-Type', 'application/xml');
    res.send(xml);
  } catch (err) {
    console.error('Sitemap generation error:', err);
    res.status(500).type('text/plain').send('Error generating sitemap');
  }
});

// Server-side SEO injection for /cars/:slug
app.get('/cars/:slug', async (req, res) => {
  const filePath = path.join(PUBLIC_DIR, 'car-detail.html');
  try {
    let html = fs.readFileSync(filePath, 'utf8');
    const siteUrl = getSiteUrl(req);
    const car = await queryOne(
      `SELECT c.*, cat.name AS category_name, COALESCE(AVG(r.rating), 0) AS avg_rating, COUNT(r.id) AS review_count
       FROM cars c
       JOIN categories cat ON cat.id = c.category_id
       LEFT JOIN reviews r ON r.car_id = c.id
       WHERE c.slug = ?
       GROUP BY c.id`,
      [req.params.slug]
    );

    if (car) {
      const images = safeJsonParse(car.images, []);
      const firstImage = images[0] || `${siteUrl}/assets/images/hero-suv.jpg`;
      const title = `Rent ${car.name} (${car.year}) | ₹${car.price_per_day}/day | DriveEase`;
      const description = `Book ${car.name} in ${car.location}. ${car.fuel_type}, ${car.transmission}, ${car.seats} seats. Instant booking, transparent pricing & PDF invoice on DriveEase.`;
      const canonical = `${siteUrl}/cars/${car.slug}`;

      const schema = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: `${car.name} Car Rental`,
        description,
        image: firstImage,
        brand: { '@type': 'Brand', name: car.brand },
        offers: {
          '@type': 'Offer',
          url: canonical,
          priceCurrency: 'INR',
          price: String(car.price_per_day),
          availability: car.is_available
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        },
        ...(Number(car.review_count) > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: Number(car.avg_rating).toFixed(1),
                reviewCount: Number(car.review_count),
              },
            }
          : {}),
      };

      html = html
        .replace(/<title>.*?<\/title>/s, `<title>${escapeHtml(title)}</title>`)
        .replace(
          /<meta name="description" content=".*?"\s*\/?>/i,
          `<meta name="description" content="${escapeHtml(description)}" />`
        )
        .replace(
          /<link rel="canonical" href=".*?"\s*\/?>/i,
          `<link rel="canonical" href="${escapeHtml(canonical)}" />`
        )
        .replace(
          '</head>',
          `<script type="application/ld+json">${JSON.stringify(schema)}</script>\n</head>`
        );
    }

    res.send(html);
  } catch (err) {
    res.sendFile(filePath);
  }
});

// Server-side SEO injection for /blog/:slug
app.get('/blog/:slug', async (req, res) => {
  const filePath = path.join(PUBLIC_DIR, 'blog-post.html');
  try {
    let html = fs.readFileSync(filePath, 'utf8');
    const siteUrl = getSiteUrl(req);
    const blog = await queryOne('SELECT * FROM blogs WHERE slug = ?', [req.params.slug]);

    if (blog) {
      const title = blog.meta_title || `${blog.title} | DriveEase Blog`;
      const description = blog.meta_description || blog.excerpt;
      const keywords = blog.meta_keywords || 'car rental blog, DriveEase';
      const canonical = `${siteUrl}/blog/${blog.slug}`;
      const imageUrl = blog.cover_image.startsWith('http')
        ? blog.cover_image
        : `${siteUrl}${blog.cover_image}`;

      const schema = {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: blog.title,
        description,
        image: imageUrl,
        author: { '@type': 'Organization', name: blog.author },
        publisher: {
          '@type': 'Organization',
          name: 'DriveEase',
          logo: { '@type': 'ImageObject', url: `${siteUrl}/assets/images/hero-suv.jpg` },
        },
        datePublished: String(blog.published_at || '').slice(0, 10),
        mainEntityOfPage: canonical,
      };

      html = html
        .replace(/<title>.*?<\/title>/s, `<title>${escapeHtml(title)}</title>`)
        .replace(
          /<meta name="description" content=".*?"\s*\/?>/i,
          `<meta name="description" content="${escapeHtml(description)}" />`
        )
        .replace(
          /<meta name="keywords" content=".*?"\s*\/?>/i,
          `<meta name="keywords" content="${escapeHtml(keywords)}" />`
        )
        .replace(
          /<link rel="canonical" href=".*?"\s*\/?>/i,
          `<link rel="canonical" href="${escapeHtml(canonical)}" />`
        )
        .replace(
          '</head>',
          `<script type="application/ld+json">${JSON.stringify(schema)}</script>\n</head>`
        );
    }

    res.send(html);
  } catch (err) {
    res.sendFile(filePath);
  }
});

// Clean SEO-friendly page routes
const cleanRoutes = {
  '/cars': 'cars.html',
  '/compare': 'compare.html',
  '/bookings': 'bookings.html',
  '/login': 'login.html',
  '/admin': 'admin.html',
  '/blog': 'blog.html',
};

Object.entries(cleanRoutes).forEach(([route, file]) => {
  app.get(route, (_req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, file));
  });
});

// Static assets
app.use(express.static(PUBLIC_DIR));

// Fallback 404 for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

module.exports = app;
