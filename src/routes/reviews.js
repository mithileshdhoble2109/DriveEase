const express = require('express');
const { query, queryOne, run } = require('../db/client');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/cars/:carId/reviews
router.get('/cars/:carId/reviews', async (req, res) => {
  try {
    const carId = Number(req.params.carId);
    const reviews = await query(
      `SELECT r.id, r.car_id, r.rating, r.comment, r.created_at, u.name AS user_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.car_id = ?
       ORDER BY r.created_at DESC`,
      [carId]
    );
    res.json({ reviews });
  } catch (err) {
    console.error('Get reviews error:', err);
    res.status(500).json({ error: 'Failed to load reviews.' });
  }
});

// POST /api/cars/:carId/reviews
router.post('/cars/:carId/reviews', requireAuth, async (req, res) => {
  try {
    const carId = Number(req.params.carId);
    const rating = Number(req.body.rating);
    const comment = String(req.body.comment || '').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
    }
    if (comment.length < 5) {
      return res.status(400).json({ error: 'Please write a short review (at least 5 characters).' });
    }

    const car = await queryOne('SELECT id FROM cars WHERE id = ?', [carId]);
    if (!car) {
      return res.status(404).json({ error: 'Car not found.' });
    }

    const result = await run(
      'INSERT INTO reviews (car_id, user_id, rating, comment) VALUES (?, ?, ?, ?)',
      [carId, req.user.id, rating, comment]
    );

    const review = await queryOne(
      `SELECT r.id, r.car_id, r.rating, r.comment, r.created_at, u.name AS user_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.id = ?`,
      [result.lastInsertRowid]
    );

    res.status(201).json({ message: 'Thank you for your review!', review });
  } catch (err) {
    console.error('Create review error:', err);
    res.status(500).json({ error: 'Failed to submit review.' });
  }
});

module.exports = router;
