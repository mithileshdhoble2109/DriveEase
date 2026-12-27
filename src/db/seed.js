require('dotenv').config();
const bcrypt = require('bcryptjs');
const { queryOne, run, ensureInitialized } = require('./client');

const DEFAULT_CATEGORIES = [
  { name: 'SUV', slug: 'suv', description: 'Spacious, high-clearance SUVs engineered for family road trips and highway comfort.', icon: 'suv' },
  { name: 'Sedan', slug: 'sedan', description: 'Executive and midsize sedans built for effortless city and business travel.', icon: 'sedan' },
  { name: 'Luxury', slug: 'luxury', description: 'Flagship German and British luxury machines for unforgettable occasions.', icon: 'luxury' },
  { name: 'Electric', slug: 'electric', description: 'Whisper-quiet zero-emission EVs with fast charging and instant torque.', icon: 'electric' },
  { name: 'Hatchback', slug: 'hatchback', description: 'Agile, fuel-efficient city hatchbacks ideal for quick urban commutes.', icon: 'hatchback' },
];

const DEFAULT_CARS = [
  {
    name: 'BMW X5 xDrive40i',
    brand: 'BMW',
    model: 'X5 xDrive40i',
    slug: 'bmw-x5-xdrive40i',
    categorySlug: 'suv',
    year: 2025,
    price_per_day: 9500,
    fuel_type: 'Petrol',
    transmission: 'Automatic',
    seats: 5,
    luggage: 4,
    mileage: '12 km/l',
    location: 'Mumbai',
    color: 'Mineral White',
    description: 'The BMW X5 combines commanding SUV presence with razor-sharp highway dynamics. Featuring a panoramic sky-lounge sunroof, curved digital cockpit, adaptive air suspension, and Harman Kardon surround audio.',
    features: ['Panoramic Sunroof', 'Adaptive Air Suspension', 'Apple CarPlay & Android Auto', '360° Surround Camera', 'Heated Leather Seats', 'Harman Kardon Audio'],
    images: [
      'https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=1200&q=85',
      'https://images.unsplash.com/photo-1556189250-72ba954cfc2b?auto=format&fit=crop&w=1200&q=85'
    ],
    is_available: 1,
    is_featured: 1
  },
  {
    name: 'Mercedes-Benz E-Class',
    brand: 'Mercedes-Benz',
    model: 'E 200 Exclusive',
    slug: 'mercedes-benz-e-class',
    categorySlug: 'luxury',
    year: 2025,
    price_per_day: 11200,
    fuel_type: 'Petrol',
    transmission: 'Automatic',
    seats: 5,
    luggage: 3,
    mileage: '14 km/l',
    location: 'Delhi NCR',
    color: 'Obsidian Black',
    description: 'First-class rear-seat lounge comfort meets timeless executive design. Ideal for airport transfers, corporate delegations, and luxury weddings with optional uniformed chauffeur service.',
    features: ['Executive Rear Lounge', '64-Color Ambient Lighting', 'Burmester Sound System', 'Dual-Zone Climate Control', 'Active Brake Assist', 'Wireless Charging'],
    images: [
      'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=1200&q=85',
      'https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=1200&q=85'
    ],
    is_available: 1,
    is_featured: 1
  },
  {
    name: 'Tesla Model 3 Long Range',
    brand: 'Tesla',
    model: 'Model 3 LR',
    slug: 'tesla-model-3-long-range',
    categorySlug: 'electric',
    year: 2025,
    price_per_day: 7800,
    fuel_type: 'Electric',
    transmission: 'Automatic',
    seats: 5,
    luggage: 3,
    mileage: '600 km range',
    location: 'Bengaluru',
    color: 'Midnight Silver',
    description: 'Experience zero-emission performance with instant all-wheel-drive acceleration, minimalist glass-roof interior, Autopilot highway assist, and seamless fast-charging navigation.',
    features: ['600 km Full Charge Range', 'Full Glass Roof', '15-inch Touchscreen', 'Keyless Smartphone Entry', 'Autopilot Assist', 'Heated Seats & Steering'],
    images: [
      'https://images.unsplash.com/photo-1560958089-b8a1929cea89?auto=format&fit=crop&w=1200&q=85',
      'https://images.unsplash.com/photo-1536700503339-1e4b06520771?auto=format&fit=crop&w=1200&q=85'
    ],
    is_available: 1,
    is_featured: 1
  },
  {
    name: 'Toyota Fortuner Legender',
    brand: 'Toyota',
    model: 'Fortuner Legender 4x4',
    slug: 'toyota-fortuner-legender',
    categorySlug: 'suv',
    year: 2024,
    price_per_day: 5200,
    fuel_type: 'Diesel',
    transmission: 'Automatic',
    seats: 7,
    luggage: 5,
    mileage: '14 km/l',
    location: 'Pune',
    color: 'Pearl White',
    description: 'India’s most trusted full-size 7-seater SUV for mountain highways, weekend getaways, and group road trips. Rugged 4x4 diesel torque paired with refined cabin comfort.',
    features: ['7-Seater Cabin', '4x4 Drive Mode', 'Ventilated Front Seats', 'Cruise Control', 'Rear AC Vents', 'Powered Tailgate'],
    images: [
      'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1200&q=85',
      'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=1200&q=85'
    ],
    is_available: 1,
    is_featured: 1
  },
  {
    name: 'Audi A4 Technology',
    brand: 'Audi',
    model: 'A4 40 TFSI',
    slug: 'audi-a4-technology',
    categorySlug: 'luxury',
    year: 2025,
    price_per_day: 8400,
    fuel_type: 'Petrol',
    transmission: 'Automatic',
    seats: 5,
    luggage: 3,
    mileage: '16 km/l',
    location: 'Hyderabad',
    color: 'Navarra Blue',
    description: 'Precision German engineering wrapped in a crisp, athletic sedan silhouette. Equipped with Audi Virtual Cockpit Plus, Matrix LED headlights, and whisper-quiet cabin insulation.',
    features: ['Virtual Cockpit Plus', 'Matrix LED Headlamps', 'Three-Zone Climate Control', 'Bang & Olufsen Audio', 'Park Assist', 'Electric Sunroof'],
    images: [
      'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?auto=format&fit=crop&w=1200&q=85',
      'https://images.unsplash.com/photo-1542282088-fe8426682b8f?auto=format&fit=crop&w=1200&q=85'
    ],
    is_available: 1,
    is_featured: 1
  },
  {
    name: 'Hyundai Ioniq 5',
    brand: 'Hyundai',
    model: 'Ioniq 5 RWD',
    slug: 'hyundai-ioniq-5',
    categorySlug: 'electric',
    year: 2025,
    price_per_day: 6400,
    fuel_type: 'Electric',
    transmission: 'Automatic',
    seats: 5,
    luggage: 4,
    mileage: '631 km range',
    location: 'Mumbai',
    color: 'Gravity Gold',
    description: 'Retro-futuristic award-winning EV with ultra-fast 800V charging, flat lounge-like cabin floor, dual 12.3-inch panoramic displays, and Vehicle-to-Load power output.',
    features: ['800V Ultra-Fast Charging', 'Vehicle-to-Load (V2L)', 'Vision Roof', 'BOSE 8-Speaker Audio', 'Level-2 ADAS', 'Sliding Console'],
    images: [
      'https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=1200&q=85',
      'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&w=1200&q=85'
    ],
    is_available: 1,
    is_featured: 1
  },
  {
    name: 'Honda City e:HEV',
    brand: 'Honda',
    model: 'City Hybrid ZX',
    slug: 'honda-city-ehev',
    categorySlug: 'sedan',
    year: 2024,
    price_per_day: 3200,
    fuel_type: 'Hybrid',
    transmission: 'Automatic',
    seats: 5,
    luggage: 3,
    mileage: '27 km/l',
    location: 'Bengaluru',
    color: 'Radiant Red',
    description: 'Remarkable hybrid fuel economy meets signature City rear-seat legroom. Whisper-quiet e-CVT smoothness and Honda Sensing active safety for long intercity commutes.',
    features: ['Self-Charging Hybrid', 'Honda Sensing ADAS', 'LaneWatch Camera', 'Electric Sunroof', 'Wireless Apple CarPlay', 'Cruise Control'],
    images: [
      'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=1200&q=85',
      'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=85'
    ],
    is_available: 1,
    is_featured: 0
  },
  {
    name: 'Mahindra Thar 4x4',
    brand: 'Mahindra',
    model: 'Thar LX Hard Top',
    slug: 'mahindra-thar-4x4',
    categorySlug: 'suv',
    year: 2024,
    price_per_day: 3800,
    fuel_type: 'Diesel',
    transmission: 'Manual',
    seats: 4,
    luggage: 2,
    mileage: '15 km/l',
    location: 'Goa',
    color: 'Napoli Black',
    description: 'Iconic adventure SUV built for coastal drives, monsoon trails, and spontaneous weekend escapes. High ground clearance, tough chassis, and unmistakable road presence.',
    features: ['True 4x4 Low-Range', 'Hard Top Cabin', 'Touchscreen Infotainment', 'Cruise Control', 'Water-Resistant Interior', 'All-Terrain Tyres'],
    images: [
      'https://images.unsplash.com/photo-1544636331-e26879cd4d9b?auto=format&fit=crop&w=1200&q=85',
      'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=1200&q=85'
    ],
    is_available: 1,
    is_featured: 0
  },
  {
    name: 'Volkswagen Polo GT',
    brand: 'Volkswagen',
    model: 'Polo GT TSI',
    slug: 'volkswagen-polo-gt',
    categorySlug: 'hatchback',
    year: 2024,
    price_per_day: 2100,
    fuel_type: 'Petrol',
    transmission: 'Manual',
    seats: 5,
    luggage: 2,
    mileage: '19 km/l',
    location: 'Pune',
    color: 'Flash Red',
    description: 'Enthusiast-favorite compact hatchback with tight European handling, punchy turbocharged engine, and effortless city parking. Built for spirited daily drives.',
    features: ['Turbocharged TSI Engine', 'European Build Quality', 'Cruise Control', 'Touchscreen Audio', 'Dual Airbags & ABS', 'Automatic Climate Control'],
    images: [
      'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&w=1200&q=85',
      'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1200&q=85'
    ],
    is_available: 1,
    is_featured: 0
  }
];

const DEFAULT_COUPONS = [
  {
    code: 'WELCOME10',
    description: '10% off on your first DriveEase booking (up to ₹2,000)',
    discount_type: 'percent',
    discount_value: 10,
    min_booking_amount: 1500,
    max_discount: 2000,
    expires_at: '2027-12-31',
    usage_limit: 5000,
    is_active: 1
  },
  {
    code: 'WEEKEND500',
    description: 'Flat ₹500 off on bookings above ₹4,000',
    discount_type: 'flat',
    discount_value: 500,
    min_booking_amount: 4000,
    max_discount: 500,
    expires_at: '2027-12-31',
    usage_limit: 2000,
    is_active: 1
  },
  {
    code: 'LUXURY15',
    description: '15% off on luxury & long-duration trips above ₹10,000',
    discount_type: 'percent',
    discount_value: 15,
    min_booking_amount: 10000,
    max_discount: 4500,
    expires_at: '2027-12-31',
    usage_limit: 1000,
    is_active: 1
  }
];

const DEFAULT_BLOGS = [
  {
    title: 'How Online Car Rental Systems Work: Architecture & Booking Flow',
    slug: 'how-online-car-rental-systems-work',
    excerpt: 'A technical deep dive into real-time inventory availability, date-overlap prevention, dynamic pricing engines, coupon validation, and automated PDF invoicing.',
    cover_image: '/assets/images/blog-architecture.jpg',
    author: 'DriveEase Engineering Team',
    category: 'System Architecture',
    read_time: '6 min read',
    meta_title: 'How Online Car Rental Systems Work | DriveEase Engineering Blog',
    meta_description: 'Discover how modern online car rental booking platforms handle real-time availability, date overlap checks, dynamic pricing, bcrypt authentication, and automated PDF invoices.',
    meta_keywords: 'how online car rental systems work, car rental booking architecture, rental inventory system, SQLite Turso booking app, DriveEase blog',
    content: `
      <p>Modern online car rental platforms look effortless on the surface: pick a vehicle, choose pickup and drop-off dates, apply a coupon code, and receive an instant confirmation invoice. Underneath that clean interface sits a carefully coordinated distributed workflow designed to prevent double bookings, calculate accurate fares, and safeguard customer data.</p>

      <h2>1. Fleet Discovery &amp; Multi-Faceted Filtering</h2>
      <p>When a traveler opens the DriveEase catalog, query parameters such as category, fuel type, transmission, and price ceiling are dispatched to a REST API. Using indexed relational columns in <strong>SQLite / Turso (libSQL)</strong>, the backend filters thousands of vehicles in single-digit milliseconds while returning normalized specs, gallery images, and average customer ratings.</p>

      <h2>2. Preventing Double Bookings with Date-Overlap Checks</h2>
      <p>The most critical invariant of any reservation engine is ensuring two customers never book the exact same car for overlapping dates. For any requested interval <code>[newPickup, newDropoff]</code>, the system queries existing active bookings (<code>pending</code> or <code>confirmed</code>) where:</p>
      <pre><code>existing.pickup_date &lt; newDropoff AND existing.dropoff_date &gt; newPickup</code></pre>
      <p>If any row matches, the reservation is immediately rejected before a booking reference is issued.</p>

      <h2>3. Server-Side Dynamic Pricing &amp; Coupon Engine</h2>
      <p>Never trust prices submitted from a browser. DriveEase recalculates every quote server-side from authoritative database records: base daily rate multiplied by rental duration, optional chauffeur service fee, validated coupon discount (enforcing expiry date, minimum spend, usage limits, and maximum discount caps), and applicable GST taxes.</p>

      <h2>4. Secure Authentication &amp; Role-Based Access</h2>
      <p>Customer and administrator passwords are never stored in plain text. Every password is salted and hashed using <strong>bcrypt</strong> prior to persistence. Upon login, the server issues a signed JSON Web Token (JWT) carried via HTTP-only cookies and Bearer headers, allowing fine-grained route guards separating customer endpoints from admin analytics.</p>

      <h2>5. Automated PDF Invoice Generation</h2>
      <p>Immediately after a booking is confirmed, DriveEase streams a print-ready PDF invoice generated dynamically via <strong>PDFKit</strong>—complete with a unique booking reference, itemized fare breakdown, coupon savings, pickup details, and customer contact metadata—eliminating manual billing delays.</p>
    `
  },
  {
    title: 'Self-Drive vs Chauffeur-Driven Cars: Which Should You Choose?',
    slug: 'self-drive-vs-chauffeur-driven-cars',
    excerpt: 'Compare privacy, cost, flexibility, stress, and highway comfort between self-drive rentals and chauffeur-driven luxury sedans to pick the smartest option for your trip.',
    cover_image: '/assets/images/blog-self-drive-vs-chauffeur.jpg',
    author: 'DriveEase Mobility Desk',
    category: 'Travel Guide',
    read_time: '5 min read',
    meta_title: 'Self-Drive vs Chauffeur-Driven Cars | Complete Comparison Guide',
    meta_description: 'Compare self-drive car rentals vs chauffeur-driven cars on cost, privacy, flexibility, business travel, and safety. Choose the best ride with DriveEase.',
    meta_keywords: 'self drive vs chauffeur driven cars, car rental comparison, chauffeur car service India, best self drive rental, DriveEase',
    content: `
      <p>Whether you are planning a coastal weekend getaway, attending back-to-back client meetings, or hosting wedding guests, choosing between a <strong>self-drive car rental</strong> and a <strong>chauffeur-driven car</strong> fundamentally shapes your travel experience.</p>

      <h2>When Self-Drive Cars Shine</h2>
      <p>Self-drive rentals put complete control in your hands. You decide when to depart, which scenic detour to take, and what playlist fills the cabin—without sharing your private space with a stranger.</p>
      <ul>
        <li><strong>Total Privacy:</strong> Ideal for couples, families, and solo explorers who value uninterrupted personal time.</li>
        <li><strong>Budget Efficiency:</strong> Eliminates daily driver allowances, making multi-day road trips noticeably more economical.</li>
        <li><strong>Spontaneous Flexibility:</strong> Stop for roadside coffee, extend your stay, or explore winding mountain passes at your own pace.</li>
      </ul>

      <h2>When Chauffeur-Driven Cars Win</h2>
      <p>In dense metropolitan traffic or high-stakes corporate itineraries, handing the wheel to a vetted professional chauffeur turns transit time into productive or restful hours.</p>
      <ul>
        <li><strong>Zero Parking &amp; Traffic Stress:</strong> Step directly out at airport terminals, hotels, or conference venues.</li>
        <li><strong>Productive Travel:</strong> Answer emails, take video calls, or unwind between meetings in the rear lounge of a Mercedes-Benz E-Class or Audi A4.</li>
        <li><strong>Local Route Expertise:</strong> Experienced drivers navigate peak-hour shortcuts and unfamiliar highways with confidence.</li>
      </ul>

      <h2>Side-by-Side Quick Comparison</h2>
      <p>On DriveEase, you don’t have to lock yourself into one platform. Every eligible vehicle lets you toggle seamlessly between <strong>Self-Drive</strong> and <strong>Chauffeur-Driven</strong> right inside the booking calculator, updating your transparent itemized fare before you confirm.</p>
    `
  },
  {
    title: 'Technology Behind Modern Car Rental Platforms: Cloud, Edge & EVs',
    slug: 'technology-behind-modern-car-rental-platforms',
    excerpt: 'Explore how edge-distributed SQLite databases like Turso, serverless APIs, smart EV telemetry, responsive UI systems, and technical SEO power next-generation mobility apps.',
    cover_image: '/assets/images/blog-platform-tech.jpg',
    author: 'DriveEase Engineering Team',
    category: 'Technology',
    read_time: '7 min read',
    meta_title: 'Technology Behind Modern Car Rental Platforms | DriveEase',
    meta_description: 'Learn how serverless Node.js, Turso edge SQLite, responsive Tailwind UI, structured JSON-LD SEO, and EV fleet tech power modern car rental platforms.',
    meta_keywords: 'car rental platform technology, Turso SQLite Vercel, serverless car rental app, EV rental technology, JSON-LD SEO car rental',
    content: `
      <p>The car rental industry has undergone a massive digital transformation over the past decade. What once required paper contracts, physical counter queues, and phone calls is now delivered through fast, globally distributed web platforms that load in under a second on any smartphone.</p>

      <h2>1. Serverless APIs + Edge SQLite (Turso)</h2>
      <p>Traditional monolithic servers sit idle between traffic spikes and struggle with sudden holiday demand. By pairing <strong>Node.js serverless functions on Vercel</strong> with <strong>Turso (libSQL)</strong>, DriveEase delivers persistent SQLite-compatible storage that scales horizontally, survives ephemeral function restarts, and keeps read latency remarkably low worldwide.</p>

      <h2>2. Security-First Web Foundations</h2>
      <p>Modern mobility platforms handle sensitive personal data—phone numbers, residential addresses, and travel histories. Defense in depth combines HTTP security headers via <strong>Helmet</strong>, API rate limiting against brute-force attacks, strict input validation, bcrypt password hashing, and parameterized SQL queries that eliminate SQL injection risks.</p>

      <h2>3. Technical SEO &amp; Structured Data</h2>
      <p>Organic discovery drives sustainable fleet utilization. Modern platforms bake search optimization directly into their routing layer: clean human-readable URLs like <code>/cars/tesla-model-3-long-range</code>, server-injected canonical tags, dynamic XML sitemaps, and Schema.org JSON-LD markup (<code>AutoRental</code>, <code>Product</code>, and <code>BlogPosting</code>) so Google and Bing can surface rich results quickly.</p>

      <h2>4. Built for Electric &amp; Connected Fleets</h2>
      <p>As EV adoption accelerates with vehicles like the Tesla Model 3 and Hyundai Ioniq 5, rental software evolves to track driving range per charge, charging connector compatibility, and transparent fuel/battery policies. DriveEase’s comparison engine lets travelers evaluate EV range, luggage capacity, and daily cost side by side before reserving.</p>
    `
  }
];

async function seedDatabase() {
  // 1. Seed default Admin account
  const adminEmail = 'admin@gmail.com';
  const existingAdmin = await queryOne('SELECT id FROM users WHERE email = ?', [adminEmail]);
  if (!existingAdmin) {
    const adminHash = await bcrypt.hash('Admin@123', 10);
    await run(
      `INSERT INTO users (name, email, contact, address, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'admin')`,
      ['DriveEase Admin', adminEmail, '9876543210', 'DriveEase HQ, Mumbai', adminHash]
    );
  }

  // 2. Seed sample Customer account for demo
  const demoEmail = 'rahul@example.com';
  let demoUser = await queryOne('SELECT id FROM users WHERE email = ?', [demoEmail]);
  if (!demoUser) {
    const userHash = await bcrypt.hash('Customer@123', 10);
    const res = await run(
      `INSERT INTO users (name, email, contact, address, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'customer')`,
      ['Rahul Sharma', demoEmail, '9820112233', 'Bandra West, Mumbai 400050', userHash]
    );
    demoUser = { id: res.lastInsertRowid };
  }

  // 3. Seed categories
  const categoryMap = {};
  for (const cat of DEFAULT_CATEGORIES) {
    let existing = await queryOne('SELECT id FROM categories WHERE slug = ?', [cat.slug]);
    if (!existing) {
      const res = await run(
        'INSERT INTO categories (name, slug, description, icon) VALUES (?, ?, ?, ?)',
        [cat.name, cat.slug, cat.description, cat.icon]
      );
      existing = { id: res.lastInsertRowid };
    }
    categoryMap[cat.slug] = existing.id;
  }

  // 4. Seed cars
  for (const car of DEFAULT_CARS) {
    const existing = await queryOne('SELECT id FROM cars WHERE slug = ?', [car.slug]);
    if (!existing) {
      const categoryId = categoryMap[car.categorySlug];
      const res = await run(
        `INSERT INTO cars (
          name, brand, model, slug, category_id, year, price_per_day,
          fuel_type, transmission, seats, luggage, mileage, location, color,
          description, features, images, is_available, is_featured
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          car.name,
          car.brand,
          car.model,
          car.slug,
          categoryId,
          car.year,
          car.price_per_day,
          car.fuel_type,
          car.transmission,
          car.seats,
          car.luggage,
          car.mileage,
          car.location,
          car.color,
          car.description,
          JSON.stringify(car.features),
          JSON.stringify(car.images),
          car.is_available,
          car.is_featured
        ]
      );

      // Add a starter verified review for featured cars
      if (car.is_featured && demoUser && demoUser.id && res.lastInsertRowid) {
        await run(
          'INSERT INTO reviews (car_id, user_id, rating, comment) VALUES (?, ?, ?, ?)',
          [
            res.lastInsertRowid,
            demoUser.id,
            5,
            `Spotless ${car.name}! Pickup was instant, the cabin felt brand new, and the booking invoice arrived immediately.`
          ]
        );
      }
    }
  }

  // 5. Seed coupons
  for (const coupon of DEFAULT_COUPONS) {
    const existing = await queryOne('SELECT id FROM coupons WHERE code = ?', [coupon.code]);
    if (!existing) {
      await run(
        `INSERT INTO coupons (
          code, description, discount_type, discount_value, min_booking_amount,
          max_discount, expires_at, usage_limit, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          coupon.code,
          coupon.description,
          coupon.discount_type,
          coupon.discount_value,
          coupon.min_booking_amount,
          coupon.max_discount,
          coupon.expires_at,
          coupon.usage_limit,
          coupon.is_active
        ]
      );
    }
  }

  // 6. Seed SEO technical blogs
  for (const blog of DEFAULT_BLOGS) {
    const existing = await queryOne('SELECT id FROM blogs WHERE slug = ?', [blog.slug]);
    if (!existing) {
      await run(
        `INSERT INTO blogs (
          title, slug, excerpt, content, cover_image, author, category,
          read_time, meta_title, meta_description, meta_keywords
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          blog.title,
          blog.slug,
          blog.excerpt,
          blog.content,
          blog.cover_image,
          blog.author,
          blog.category,
          blog.read_time,
          blog.meta_title,
          blog.meta_description,
          blog.meta_keywords
        ]
      );
    }
  }

  // 7. Seed one sample confirmed booking for admin analytics visibility
  const existingBooking = await queryOne('SELECT id FROM bookings LIMIT 1');
  if (!existingBooking && demoUser && demoUser.id) {
    const sampleCar = await queryOne('SELECT id, price_per_day FROM cars WHERE slug = ?', ['bmw-x5-xdrive40i']);
    if (sampleCar) {
      const days = 3;
      const base = sampleCar.price_per_day * days;
      const discount = 2000;
      const taxes = Math.round((base - discount) * 0.12);
      const total = base - discount + taxes;
      await run(
        `INSERT INTO bookings (
          booking_ref, user_id, car_id, pickup_date, dropoff_date,
          pickup_location, driver_option, total_days, base_price,
          chauffeur_fee, coupon_code, discount_amount, taxes, final_price, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'DE-2026-1001',
          demoUser.id,
          sampleCar.id,
          '2026-12-20',
          '2026-12-23',
          'Mumbai Airport Terminal 2',
          'self-drive',
          days,
          base,
          0,
          'WELCOME10',
          discount,
          taxes,
          total,
          'confirmed',
          'Weekend coastal trip'
        ]
      );
    }
  }
}

if (require.main === module) {
  (async () => {
    try {
      await ensureInitialized();
      console.log('DriveEase database initialized and seeded successfully.');
      process.exit(0);
    } catch (err) {
      console.error('Failed to seed DriveEase database:', err);
      process.exit(1);
    }
  })();
}

module.exports = { seedDatabase };
