const express = require('express');
const { query, queryOne } = require('../db/client');

const router = express.Router();

// GET /api/blogs
router.get('/', async (_req, res) => {
  try {
    const blogs = await query(
      `SELECT id, title, slug, excerpt, cover_image, author, category, read_time, published_at
       FROM blogs
       ORDER BY published_at DESC`
    );
    res.json({ blogs });
  } catch (err) {
    console.error('Get blogs error:', err);
    res.status(500).json({ error: 'Failed to load blog posts.' });
  }
});

// GET /api/blogs/:slug
router.get('/:slug', async (req, res) => {
  try {
    const blog = await queryOne('SELECT * FROM blogs WHERE slug = ?', [req.params.slug]);
    if (!blog) {
      return res.status(404).json({ error: 'Article not found.' });
    }
    const related = await query(
      `SELECT id, title, slug, excerpt, cover_image, category, read_time, published_at
       FROM blogs
       WHERE slug != ?
       ORDER BY published_at DESC
       LIMIT 3`,
      [req.params.slug]
    );
    res.json({ blog, related });
  } catch (err) {
    console.error('Get blog detail error:', err);
    res.status(500).json({ error: 'Failed to load article.' });
  }
});

module.exports = router;
