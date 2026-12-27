const express = require('express');
const { query, queryOne, run } = require('../db/client');
const { requireAuth } = require('../middleware/auth');
const { safeJsonParse } = require('../middleware/validate');

const router = express.Router();

// GET /api/wishlist
router.get('/', requireAuth, async (req, res) => {
  try {
    const rows = await query(
      `SELECT w.id AS wishlist_id, w.created_at AS saved_at,
        c.*, cat.name AS category_name, cat.slug AS category_slug
       FROM wishlists w
       JOIN cars c ON c.id = w.car_id
       JOIN categories cat ON cat.id = c.category_id
       WHERE w.user_id = ?
       ORDER BY w.created_at DESC`,
      [req.user.id]
    );

    const items = rows.map((r) => ({
      ...r,
      features: safeJsonParse(r.features, []),
      images: safeJsonParse(r.images, []),
      is_available: Boolean(r.is_available),
      is_featured: Boolean(r.is_featured),
    }));

    res.json({ items });
  } catch (err) {
    console.error('Get wishlist error:', err);
    res.status(500).json({ error: 'Failed to load wishlist.' });
  }
});

// POST /api/wishlist/:carId
router.post('/:carId', requireAuth, async (req, res) => {
  try {
    const carId = Number(req.params.carId);
    const car = await queryOne('SELECT id FROM cars WHERE id = ?', [carId]);
    if (!car) {
      return res.status(404).json({ error: 'Car not found.' });
    }

    const existing = await queryOne(
      'SELECT id FROM wishlists WHERE user_id = ? AND car_id = ?',
      [req.user.id, carId]
    );
    if (!existing) {
      await run('INSERT INTO wishlists (user_id, car_id) VALUES (?, ?)', [req.user.id, carId]);
    }
    res.status(201).json({ message: 'Saved to your wishlist.', car_id: carId });
  } catch (err) {
    console.error('Add wishlist error:', err);
    res.status(500).json({ error: 'Failed to save to wishlist.' });
  }
});

// DELETE /api/wishlist/:carId
router.delete('/:carId', requireAuth, async (req, res) => {
  try {
    const carId = Number(req.params.carId);
    await run('DELETE FROM wishlists WHERE user_id = ? AND car_id = ?', [req.user.id, carId]);
    res.json({ message: 'Removed from wishlist.', car_id: carId });
  } catch (err) {
    console.error('Remove wishlist error:', err);
    res.status(500).json({ error: 'Failed to remove from wishlist.' });
  }
});

module.exports = router;
