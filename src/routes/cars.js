const express = require('express');
const { query, queryOne } = require('../db/client');
const { safeJsonParse } = require('../middleware/validate');

const router = express.Router();

function formatCar(row) {
  return {
    ...row,
    features: safeJsonParse(row.features, []),
    images: safeJsonParse(row.images, []),
    is_available: Boolean(row.is_available),
    is_featured: Boolean(row.is_featured),
    avg_rating: row.avg_rating ? Number(Number(row.avg_rating).toFixed(1)) : 0,
    review_count: Number(row.review_count || 0),
  };
}

// GET /api/categories
router.get('/categories', async (_req, res) => {
  try {
    const categories = await query(
      `SELECT c.*,
        (SELECT COUNT(*) FROM cars WHERE cars.category_id = c.id) AS car_count
       FROM categories c
       ORDER BY c.name ASC`
    );
    res.json({ categories });
  } catch (err) {
    console.error('Get categories error:', err);
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

// GET /api/cars
router.get('/cars', async (req, res) => {
  try {
    const {
      search,
      category,
      fuel,
      transmission,
      minPrice,
      maxPrice,
      featured,
      available,
      location,
      sort,
    } = req.query;

    const conditions = [];
    const args = [];

    if (search && String(search).trim() !== '') {
      const q = `%${String(search).trim().toLowerCase()}%`;
      conditions.push(
        '(LOWER(c.name) LIKE ? OR LOWER(c.brand) LIKE ? OR LOWER(c.model) LIKE ? OR LOWER(c.location) LIKE ? OR LOWER(cat.name) LIKE ?)'
      );
      args.push(q, q, q, q, q);
    }

    if (category && category !== 'all') {
      conditions.push('(LOWER(cat.slug) = ? OR CAST(c.category_id AS TEXT) = ?)');
      args.push(String(category).toLowerCase(), String(category));
    }

    if (fuel && fuel !== 'all') {
      conditions.push('LOWER(c.fuel_type) = ?');
      args.push(String(fuel).toLowerCase());
    }

    if (transmission && transmission !== 'all') {
      conditions.push('LOWER(c.transmission) = ?');
      args.push(String(transmission).toLowerCase());
    }

    if (location && location !== 'all') {
      conditions.push('LOWER(c.location) LIKE ?');
      args.push(`%${String(location).toLowerCase()}%`);
    }

    if (minPrice !== undefined && minPrice !== '') {
      conditions.push('c.price_per_day >= ?');
      args.push(Number(minPrice));
    }

    if (maxPrice !== undefined && maxPrice !== '') {
      conditions.push('c.price_per_day <= ?');
      args.push(Number(maxPrice));
    }

    if (featured === '1' || featured === 'true') {
      conditions.push('c.is_featured = 1');
    }

    if (available === '1' || available === 'true') {
      conditions.push('c.is_available = 1');
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderBy = 'c.is_featured DESC, c.created_at DESC';
    if (sort === 'price_asc') orderBy = 'c.price_per_day ASC';
    if (sort === 'price_desc') orderBy = 'c.price_per_day DESC';
    if (sort === 'newest') orderBy = 'c.year DESC, c.created_at DESC';
    if (sort === 'rating') orderBy = 'avg_rating DESC, review_count DESC';

    const rows = await query(
      `SELECT c.*,
        cat.name AS category_name,
        cat.slug AS category_slug,
        COALESCE(AVG(r.rating), 0) AS avg_rating,
        COUNT(r.id) AS review_count
       FROM cars c
       JOIN categories cat ON cat.id = c.category_id
       LEFT JOIN reviews r ON r.car_id = c.id
       ${whereClause}
       GROUP BY c.id
       ORDER BY ${orderBy}`,
      args
    );

    res.json({ cars: rows.map(formatCar) });
  } catch (err) {
    console.error('Get cars error:', err);
    res.status(500).json({ error: 'Failed to load cars.' });
  }
});

// GET /api/compare?ids=1,2,3
router.get('/compare', async (req, res) => {
  try {
    const rawIds = String(req.query.ids || '')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0)
      .slice(0, 3);

    if (rawIds.length === 0) {
      return res.json({ cars: [] });
    }

    const placeholders = rawIds.map(() => '?').join(',');
    const rows = await query(
      `SELECT c.*,
        cat.name AS category_name,
        cat.slug AS category_slug,
        COALESCE(AVG(r.rating), 0) AS avg_rating,
        COUNT(r.id) AS review_count
       FROM cars c
       JOIN categories cat ON cat.id = c.category_id
       LEFT JOIN reviews r ON r.car_id = c.id
       WHERE c.id IN (${placeholders})
       GROUP BY c.id`,
      rawIds
    );

    res.json({ cars: rows.map(formatCar) });
  } catch (err) {
    console.error('Compare cars error:', err);
    res.status(500).json({ error: 'Failed to compare cars.' });
  }
});

// GET /api/cars/:slugOrId
router.get('/cars/:slugOrId', async (req, res) => {
  try {
    const param = req.params.slugOrId;
    const isNumeric = /^\d+$/.test(param);

    const row = await queryOne(
      `SELECT c.*,
        cat.name AS category_name,
        cat.slug AS category_slug,
        COALESCE(AVG(r.rating), 0) AS avg_rating,
        COUNT(r.id) AS review_count
       FROM cars c
       JOIN categories cat ON cat.id = c.category_id
       LEFT JOIN reviews r ON r.car_id = c.id
       WHERE ${isNumeric ? 'c.id = ?' : 'c.slug = ?'}
       GROUP BY c.id`,
      [isNumeric ? Number(param) : param]
    );

    if (!row) {
      return res.status(404).json({ error: 'Car not found.' });
    }

    const bookedDates = await query(
      `SELECT pickup_date, dropoff_date, status
       FROM bookings
       WHERE car_id = ? AND status IN ('pending', 'confirmed')
       ORDER BY pickup_date ASC`,
      [row.id]
    );

    res.json({
      car: formatCar(row),
      booked_ranges: bookedDates,
    });
  } catch (err) {
    console.error('Get car detail error:', err);
    res.status(500).json({ error: 'Failed to load car details.' });
  }
});

module.exports = router;
