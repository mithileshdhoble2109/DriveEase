const express = require('express');
const { queryOne } = require('../db/client');
const { todayUtcString } = require('../middleware/validate');

const router = express.Router();

async function evaluateCoupon(code, subtotal) {
  if (!code || String(code).trim() === '') {
    return { valid: false, discount: 0, coupon: null, error: null };
  }

  const normalized = String(code).trim().toUpperCase();
  const coupon = await queryOne('SELECT * FROM coupons WHERE UPPER(code) = ?', [normalized]);

  if (!coupon) {
    return { valid: false, discount: 0, coupon: null, error: 'Coupon code not found.' };
  }
  if (!coupon.is_active) {
    return { valid: false, discount: 0, coupon: null, error: 'This coupon is currently inactive.' };
  }
  if (coupon.expires_at && coupon.expires_at < todayUtcString()) {
    return { valid: false, discount: 0, coupon: null, error: 'This coupon has expired.' };
  }
  if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
    return { valid: false, discount: 0, coupon: null, error: 'This coupon has reached its usage limit.' };
  }
  if (Number(subtotal) < Number(coupon.min_booking_amount || 0)) {
    return {
      valid: false,
      discount: 0,
      coupon: null,
      error: `Minimum booking amount of INR ${Number(coupon.min_booking_amount).toLocaleString('en-IN')} required for ${coupon.code}.`,
    };
  }

  let discount = 0;
  if (coupon.discount_type === 'percent') {
    discount = (Number(subtotal) * Number(coupon.discount_value)) / 100;
    if (coupon.max_discount && Number(coupon.max_discount) > 0) {
      discount = Math.min(discount, Number(coupon.max_discount));
    }
  } else {
    discount = Number(coupon.discount_value);
  }

  discount = Math.round(Math.min(discount, Number(subtotal)));

  return {
    valid: true,
    discount,
    coupon: {
      code: coupon.code,
      description: coupon.description,
      discount_type: coupon.discount_type,
      discount_value: coupon.discount_value,
      max_discount: coupon.max_discount,
    },
    error: null,
  };
}

// POST /api/coupons/validate
router.post('/validate', async (req, res) => {
  try {
    const { code, amount } = req.body;
    if (!code) {
      return res.status(400).json({ error: 'Please enter a coupon code.' });
    }
    const result = await evaluateCoupon(code, Number(amount || 0));
    if (!result.valid) {
      return res.status(400).json({ valid: false, error: result.error });
    }
    return res.json({
      valid: true,
      discount: result.discount,
      coupon: result.coupon,
    });
  } catch (err) {
    console.error('Coupon validate error:', err);
    return res.status(500).json({ error: 'Failed to validate coupon.' });
  }
});

module.exports = { router, evaluateCoupon };
