const express = require('express');
const { query, queryOne, run } = require('../db/client');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { slugify, safeJsonParse } = require('../middleware/validate');

const router = express.Router();

// All admin routes require authentication + admin role
router.use(requireAuth, requireAdmin);

// GET /api/admin/stats
router.get('/stats', async (_req, res) => {
  try {
    const revenueRow = await queryOne(
      `SELECT COALESCE(SUM(final_price), 0) AS total_revenue,
              COALESCE(SUM(discount_amount), 0) AS total_discounts
       FROM bookings
       WHERE status IN ('confirmed', 'completed')`
    );
    const totalBookingsRow = await queryOne('SELECT COUNT(*) AS count FROM bookings');
    const pendingBookingsRow = await queryOne(
      "SELECT COUNT(*) AS count FROM bookings WHERE status = 'pending'"
    );
    const confirmedBookingsRow = await queryOne(
      "SELECT COUNT(*) AS count FROM bookings WHERE status = 'confirmed'"
    );
    const completedBookingsRow = await queryOne(
      "SELECT COUNT(*) AS count FROM bookings WHERE status = 'completed'"
    );
    const cancelledBookingsRow = await queryOne(
      "SELECT COUNT(*) AS count FROM bookings WHERE status IN ('cancelled', 'rejected')"
    );
    const totalCarsRow = await queryOne('SELECT COUNT(*) AS count FROM cars');
    const availableCarsRow = await queryOne('SELECT COUNT(*) AS count FROM cars WHERE is_available = 1');
    const customersRow = await queryOne("SELECT COUNT(*) AS count FROM users WHERE role = 'customer'");
    const activeCouponsRow = await queryOne('SELECT COUNT(*) AS count FROM coupons WHERE is_active = 1');

    const revenueByCategory = await query(
      `SELECT cat.name AS category, COALESCE(SUM(b.final_price), 0) AS revenue, COUNT(b.id) AS bookings
       FROM categories cat
       LEFT JOIN cars c ON c.category_id = cat.id
       LEFT JOIN bookings b ON b.car_id = c.id AND b.status IN ('confirmed', 'completed')
       GROUP BY cat.id
       ORDER BY revenue DESC`
    );

    const recentBookings = await query(
      `SELECT b.id, b.booking_ref, b.final_price, b.status, b.pickup_date, b.dropoff_date, b.created_at,
        u.name AS customer_name, c.name AS car_name
       FROM bookings b
       JOIN users u ON u.id = b.user_id
       JOIN cars c ON c.id = b.car_id
       ORDER BY b.created_at DESC
       LIMIT 6`
    );

    const monthlyRevenue = await query(
      `SELECT strftime('%Y-%m', created_at) AS month,
              COALESCE(SUM(final_price), 0) AS revenue,
              COUNT(id) AS bookings
       FROM bookings
       WHERE status IN ('confirmed', 'completed')
       GROUP BY month
       ORDER BY month ASC
       LIMIT 12`
    );

    res.json({
      stats: {
        total_revenue: Number(revenueRow.total_revenue || 0),
        total_discounts: Number(revenueRow.total_discounts || 0),
        total_bookings: Number(totalBookingsRow.count || 0),
        pending_bookings: Number(pendingBookingsRow.count || 0),
        confirmed_bookings: Number(confirmedBookingsRow.count || 0),
        completed_bookings: Number(completedBookingsRow.count || 0),
        cancelled_bookings: Number(cancelledBookingsRow.count || 0),
        total_cars: Number(totalCarsRow.count || 0),
        available_cars: Number(availableCarsRow.count || 0),
        total_customers: Number(customersRow.count || 0),
        active_coupons: Number(activeCouponsRow.count || 0),
      },
      revenue_by_category: revenueByCategory,
      monthly_revenue: monthlyRevenue,
      recent_bookings: recentBookings,
    });
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Failed to load dashboard statistics.' });
  }
});

// ---- CARS CRUD ----
router.get('/cars', async (_req, res) => {
  try {
    const rows = await query(
      `SELECT c.*, cat.name AS category_name
       FROM cars c
       JOIN categories cat ON cat.id = c.category_id
       ORDER BY c.created_at DESC`
    );
    const cars = rows.map((r) => ({
      ...r,
      features: safeJsonParse(r.features, []),
      images: safeJsonParse(r.images, []),
      is_available: Boolean(r.is_available),
      is_featured: Boolean(r.is_featured),
    }));
    res.json({ cars });
  } catch (err) {
    console.error('Admin list cars error:', err);
    res.status(500).json({ error: 'Failed to fetch fleet.' });
  }
});

router.post('/cars', async (req, res) => {
  try {
    const {
      name,
      brand,
      model,
      category_id,
      year = 2025,
      price_per_day,
      fuel_type,
      transmission,
      seats = 5,
      luggage = 3,
      mileage = '16 km/l',
      location = 'Mumbai',
      color = 'Obsidian Black',
      description = '',
      features = [],
      images = [],
      is_available = true,
      is_featured = false,
    } = req.body;

    if (!name || !brand || !model || !category_id || !price_per_day || !fuel_type || !transmission) {
      return res.status(400).json({ error: 'Please fill all required car fields.' });
    }

    let slug = slugify(`${name}-${year}`);
    const existingSlug = await queryOne('SELECT id FROM cars WHERE slug = ?', [slug]);
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const normalizedImages = Array.isArray(images)
      ? images.filter(Boolean)
      : String(images || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const normalizedFeatures = Array.isArray(features)
      ? features.filter(Boolean)
      : String(features || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const result = await run(
      `INSERT INTO cars (
        name, brand, model, slug, category_id, year, price_per_day,
        fuel_type, transmission, seats, luggage, mileage, location, color,
        description, features, images, is_available, is_featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(name).trim(),
        String(brand).trim(),
        String(model).trim(),
        slug,
        Number(category_id),
        Number(year),
        Number(price_per_day),
        fuel_type,
        transmission,
        Number(seats),
        Number(luggage),
        String(mileage).trim(),
        String(location).trim(),
        String(color).trim(),
        String(description).trim(),
        JSON.stringify(normalizedFeatures),
        JSON.stringify(normalizedImages),
        is_available ? 1 : 0,
        is_featured ? 1 : 0,
      ]
    );

    const car = await queryOne('SELECT * FROM cars WHERE id = ?', [result.lastInsertRowid]);
    res.status(201).json({
      message: 'Car added to fleet successfully.',
      car: {
        ...car,
        features: safeJsonParse(car.features, []),
        images: safeJsonParse(car.images, []),
        is_available: Boolean(car.is_available),
        is_featured: Boolean(car.is_featured),
      },
    });
  } catch (err) {
    console.error('Admin add car error:', err);
    res.status(500).json({ error: 'Failed to add car.' });
  }
});

router.put('/cars/:id', async (req, res) => {
  try {
    const carId = Number(req.params.id);
    const existing = await queryOne('SELECT * FROM cars WHERE id = ?', [carId]);
    if (!existing) {
      return res.status(404).json({ error: 'Car not found.' });
    }

    const {
      name = existing.name,
      brand = existing.brand,
      model = existing.model,
      category_id = existing.category_id,
      year = existing.year,
      price_per_day = existing.price_per_day,
      fuel_type = existing.fuel_type,
      transmission = existing.transmission,
      seats = existing.seats,
      luggage = existing.luggage,
      mileage = existing.mileage,
      location = existing.location,
      color = existing.color,
      description = existing.description,
      features,
      images,
      is_available = Boolean(existing.is_available),
      is_featured = Boolean(existing.is_featured),
    } = req.body;

    const normalizedImages =
      images !== undefined
        ? Array.isArray(images)
          ? images.filter(Boolean)
          : String(images || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
        : safeJsonParse(existing.images, []);

    const normalizedFeatures =
      features !== undefined
        ? Array.isArray(features)
          ? features.filter(Boolean)
          : String(features || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
        : safeJsonParse(existing.features, []);

    await run(
      `UPDATE cars SET
        name = ?, brand = ?, model = ?, category_id = ?, year = ?,
        price_per_day = ?, fuel_type = ?, transmission = ?, seats = ?, luggage = ?,
        mileage = ?, location = ?, color = ?, description = ?, features = ?,
        images = ?, is_available = ?, is_featured = ?
       WHERE id = ?`,
      [
        String(name).trim(),
        String(brand).trim(),
        String(model).trim(),
        Number(category_id),
        Number(year),
        Number(price_per_day),
        fuel_type,
        transmission,
        Number(seats),
        Number(luggage),
        String(mileage).trim(),
        String(location).trim(),
        String(color).trim(),
        String(description).trim(),
        JSON.stringify(normalizedFeatures),
        JSON.stringify(normalizedImages),
        is_available ? 1 : 0,
        is_featured ? 1 : 0,
        carId,
      ]
    );

    const updated = await queryOne('SELECT * FROM cars WHERE id = ?', [carId]);
    res.json({
      message: 'Car updated successfully.',
      car: {
        ...updated,
        features: safeJsonParse(updated.features, []),
        images: safeJsonParse(updated.images, []),
        is_available: Boolean(updated.is_available),
        is_featured: Boolean(updated.is_featured),
      },
    });
  } catch (err) {
    console.error('Admin update car error:', err);
    res.status(500).json({ error: 'Failed to update car.' });
  }
});

router.patch('/cars/:id/availability', async (req, res) => {
  try {
    const carId = Number(req.params.id);
    const isAvailable = req.body.is_available ? 1 : 0;
    const result = await run('UPDATE cars SET is_available = ? WHERE id = ?', [isAvailable, carId]);
    if (result.rowsAffected === 0) {
      return res.status(404).json({ error: 'Car not found.' });
    }
    res.json({ message: 'Availability updated.', is_available: Boolean(isAvailable) });
  } catch (err) {
    console.error('Admin availability error:', err);
    res.status(500).json({ error: 'Failed to update car availability.' });
  }
});

router.delete('/cars/:id', async (req, res) => {
  try {
    const carId = Number(req.params.id);
    const result = await run('DELETE FROM cars WHERE id = ?', [carId]);
    if (result.rowsAffected === 0) {
      return res.status(404).json({ error: 'Car not found.' });
    }
    res.json({ message: 'Car removed from fleet.' });
  } catch (err) {
    console.error('Admin delete car error:', err);
    res.status(500).json({ error: 'Failed to delete car.' });
  }
});

// ---- CATEGORIES CRUD ----
router.get('/categories', async (_req, res) => {
  try {
    const categories = await query(
      `SELECT cat.*, (SELECT COUNT(*) FROM cars WHERE cars.category_id = cat.id) AS car_count
       FROM categories cat
       ORDER BY cat.name ASC`
    );
    res.json({ categories });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch categories.' });
  }
});

router.post('/categories', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const icon = String(req.body.icon || 'car').trim();
    if (name.length < 2) {
      return res.status(400).json({ error: 'Category name is required.' });
    }
    const slug = slugify(name);
    const existing = await queryOne('SELECT id FROM categories WHERE slug = ?', [slug]);
    if (existing) {
      return res.status(409).json({ error: 'A category with that name already exists.' });
    }
    const result = await run(
      'INSERT INTO categories (name, slug, description, icon) VALUES (?, ?, ?, ?)',
      [name, slug, description, icon]
    );
    const category = await queryOne('SELECT * FROM categories WHERE id = ?', [result.lastInsertRowid]);
    res.status(201).json({ message: 'Category added.', category });
  } catch (err) {
    console.error('Add category error:', err);
    res.status(500).json({ error: 'Failed to add category.' });
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    const catId = Number(req.params.id);
    const used = await queryOne('SELECT COUNT(*) AS count FROM cars WHERE category_id = ?', [catId]);
    if (Number(used.count) > 0) {
      return res.status(400).json({ error: 'Cannot delete a category that still has cars assigned.' });
    }
    await run('DELETE FROM categories WHERE id = ?', [catId]);
    res.json({ message: 'Category deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete category.' });
  }
});

// ---- COUPONS CRUD ----
router.get('/coupons', async (_req, res) => {
  try {
    const coupons = await query('SELECT * FROM coupons ORDER BY created_at DESC');
    res.json({ coupons });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch coupons.' });
  }
});

router.post('/coupons', async (req, res) => {
  try {
    const code = String(req.body.code || '').trim().toUpperCase();
    const description = String(req.body.description || '').trim();
    const discountType = req.body.discount_type === 'flat' ? 'flat' : 'percent';
    const discountValue = Number(req.body.discount_value || 0);
    const minAmount = Number(req.body.min_booking_amount || 0);
    const maxDiscount = req.body.max_discount ? Number(req.body.max_discount) : null;
    const expiresAt = req.body.expires_at ? String(req.body.expires_at).trim() : null;
    const usageLimit = Number(req.body.usage_limit || 1000);

    if (code.length < 3 || discountValue <= 0) {
      return res.status(400).json({ error: 'Provide a valid coupon code and positive discount value.' });
    }
    if (discountType === 'percent' && discountValue > 90) {
      return res.status(400).json({ error: 'Percentage discount cannot exceed 90%.' });
    }

    const existing = await queryOne('SELECT id FROM coupons WHERE UPPER(code) = ?', [code]);
    if (existing) {
      return res.status(409).json({ error: 'Coupon code already exists.' });
    }

    const result = await run(
      `INSERT INTO coupons (
        code, description, discount_type, discount_value,
        min_booking_amount, max_discount, expires_at, usage_limit, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [code, description, discountType, discountValue, minAmount, maxDiscount, expiresAt, usageLimit]
    );
    const coupon = await queryOne('SELECT * FROM coupons WHERE id = ?', [result.lastInsertRowid]);
    res.status(201).json({ message: 'Coupon created.', coupon });
  } catch (err) {
    console.error('Add coupon error:', err);
    res.status(500).json({ error: 'Failed to create coupon.' });
  }
});

router.patch('/coupons/:id/toggle', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await queryOne('SELECT is_active FROM coupons WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ error: 'Coupon not found.' });
    const next = existing.is_active ? 0 : 1;
    await run('UPDATE coupons SET is_active = ? WHERE id = ?', [next, id]);
    res.json({ message: 'Coupon status updated.', is_active: Boolean(next) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to toggle coupon.' });
  }
});

router.delete('/coupons/:id', async (req, res) => {
  try {
    await run('DELETE FROM coupons WHERE id = ?', [Number(req.params.id)]);
    res.json({ message: 'Coupon deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete coupon.' });
  }
});

// ---- CUSTOMERS ----
router.get('/customers', async (_req, res) => {
  try {
    const customers = await query(
      `SELECT u.id, u.name, u.email, u.contact, u.address, u.created_at,
        COUNT(b.id) AS total_bookings,
        COALESCE(SUM(CASE WHEN b.status IN ('confirmed','completed') THEN b.final_price ELSE 0 END), 0) AS total_spent
       FROM users u
       LEFT JOIN bookings b ON b.user_id = u.id
       WHERE u.role = 'customer'
       GROUP BY u.id
       ORDER BY u.created_at DESC`
    );
    res.json({ customers });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch customers.' });
  }
});

// ---- BOOKINGS MANAGEMENT ----
router.get('/bookings', async (_req, res) => {
  try {
    const bookings = await query(
      `SELECT b.*,
        u.name AS customer_name, u.email AS customer_email, u.contact AS customer_contact,
        c.name AS car_name, c.brand, c.model
       FROM bookings b
       JOIN users u ON u.id = b.user_id
       JOIN cars c ON c.id = b.car_id
       ORDER BY b.created_at DESC`
    );
    res.json({ bookings });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch bookings.' });
  }
});

router.patch('/bookings/:id/status', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body.status || '').toLowerCase();
    const allowed = ['pending', 'confirmed', 'completed', 'cancelled', 'rejected'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid booking status.' });
    }
    const result = await run('UPDATE bookings SET status = ? WHERE id = ?', [status, id]);
    if (result.rowsAffected === 0) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    res.json({ message: `Booking marked as ${status}.`, status });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update booking status.' });
  }
});

module.exports = router;
