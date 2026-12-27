const express = require('express');
const { query, queryOne, run } = require('../db/client');
const { requireAuth } = require('../middleware/auth');
const { diffDays, todayUtcString } = require('../middleware/validate');
const { evaluateCoupon } = require('./coupons');
const { streamInvoicePdf } = require('../utils/invoicePdf');

const router = express.Router();

const CHAUFFEUR_RATE_PER_DAY = 900;
const TAX_RATE = 0.12; // 12% GST

async function computeQuote({ carId, pickupDate, dropoffDate, driverOption, couponCode }) {
  const car = await queryOne(
    `SELECT c.*, cat.name AS category_name
     FROM cars c
     JOIN categories cat ON cat.id = c.category_id
     WHERE c.id = ?`,
    [Number(carId)]
  );

  if (!car) {
    return { error: 'Selected vehicle was not found.', status: 404 };
  }

  const days = diffDays(pickupDate, dropoffDate);
  if (days === null || days < 1) {
    return { error: 'Drop-off date must be at least 1 day after pickup date.', status: 400 };
  }
  if (days > 90) {
    return { error: 'Maximum online rental duration is 90 days. Contact us on WhatsApp for long-term leases.', status: 400 };
  }

  const basePrice = Math.round(Number(car.price_per_day) * days);
  const chauffeurFee = driverOption === 'chauffeur' ? CHAUFFEUR_RATE_PER_DAY * days : 0;
  const subtotal = basePrice + chauffeurFee;

  let discountAmount = 0;
  let appliedCoupon = null;
  let couponError = null;

  if (couponCode && String(couponCode).trim() !== '') {
    const evalRes = await evaluateCoupon(couponCode, subtotal);
    if (evalRes.valid) {
      discountAmount = evalRes.discount;
      appliedCoupon = evalRes.coupon;
    } else {
      couponError = evalRes.error;
    }
  }

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxes = Math.round(taxableAmount * TAX_RATE);
  const finalPrice = Math.round(taxableAmount + taxes);

  return {
    car,
    days,
    basePrice,
    chauffeurFee,
    subtotal,
    discountAmount,
    appliedCoupon,
    couponError,
    taxes,
    finalPrice,
  };
}

function generateBookingRef() {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  const suffix = Date.now().toString().slice(-3);
  return `DE-${year}-${rand}${suffix}`;
}

// POST /api/bookings/calculate
router.post('/calculate', async (req, res) => {
  try {
    const {
      car_id,
      pickup_date,
      dropoff_date,
      driver_option = 'self-drive',
      coupon_code = '',
    } = req.body;

    if (!car_id || !pickup_date || !dropoff_date) {
      return res.status(400).json({ error: 'Car, pickup date, and drop-off date are required.' });
    }

    const quote = await computeQuote({
      carId: car_id,
      pickupDate: pickup_date,
      dropoffDate: dropoff_date,
      driverOption: driver_option === 'chauffeur' ? 'chauffeur' : 'self-drive',
      couponCode: coupon_code,
    });

    if (quote.error) {
      return res.status(quote.status || 400).json({ error: quote.error });
    }

    return res.json({
      car_id: quote.car.id,
      price_per_day: quote.car.price_per_day,
      total_days: quote.days,
      base_price: quote.basePrice,
      chauffeur_fee: quote.chauffeurFee,
      subtotal: quote.subtotal,
      coupon_applied: quote.appliedCoupon,
      coupon_error: quote.couponError,
      discount_amount: quote.discountAmount,
      taxes: quote.taxes,
      final_price: quote.finalPrice,
    });
  } catch (err) {
    console.error('Calculate booking error:', err);
    return res.status(500).json({ error: 'Failed to calculate rental price.' });
  }
});

// POST /api/bookings
router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      car_id,
      pickup_date,
      dropoff_date,
      pickup_location = '',
      driver_option = 'self-drive',
      coupon_code = '',
      notes = '',
    } = req.body;

    if (!car_id || !pickup_date || !dropoff_date) {
      return res.status(400).json({ error: 'Car, pickup date, and drop-off date are required.' });
    }

    if (pickup_date < todayUtcString()) {
      return res.status(400).json({ error: 'Pickup date cannot be in the past.' });
    }

    const normalizedDriver = driver_option === 'chauffeur' ? 'chauffeur' : 'self-drive';

    const quote = await computeQuote({
      carId: car_id,
      pickupDate: pickup_date,
      dropoffDate: dropoff_date,
      driverOption: normalizedDriver,
      couponCode: coupon_code,
    });

    if (quote.error) {
      return res.status(quote.status || 400).json({ error: quote.error });
    }

    if (!quote.car.is_available) {
      return res.status(409).json({ error: 'This vehicle is currently marked unavailable for rent.' });
    }

    // Double-booking prevention check
    const conflict = await queryOne(
      `SELECT id, booking_ref FROM bookings
       WHERE car_id = ?
         AND status IN ('pending', 'confirmed')
         AND pickup_date < ?
         AND dropoff_date > ?`,
      [quote.car.id, dropoff_date, pickup_date]
    );

    if (conflict) {
      return res.status(409).json({
        error: 'This car is already reserved for overlapping dates. Please choose different dates.',
      });
    }

    const bookingRef = generateBookingRef();
    const resolvedLocation = String(pickup_location || '').trim() || `${quote.car.location} DriveEase Hub`;

    const result = await run(
      `INSERT INTO bookings (
        booking_ref, user_id, car_id, pickup_date, dropoff_date,
        pickup_location, driver_option, total_days, base_price,
        chauffeur_fee, coupon_code, discount_amount, taxes, final_price, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [
        bookingRef,
        req.user.id,
        quote.car.id,
        pickup_date,
        dropoff_date,
        resolvedLocation,
        normalizedDriver,
        quote.days,
        quote.basePrice,
        quote.chauffeurFee,
        quote.appliedCoupon ? quote.appliedCoupon.code : null,
        quote.discountAmount,
        quote.taxes,
        quote.finalPrice,
        String(notes || '').trim(),
      ]
    );

    if (quote.appliedCoupon) {
      await run('UPDATE coupons SET used_count = used_count + 1 WHERE UPPER(code) = ?', [
        quote.appliedCoupon.code,
      ]);
    }

    const booking = await queryOne(
      `SELECT b.*, c.name AS car_name, c.slug AS car_slug, c.brand, c.model, c.images AS car_images
       FROM bookings b
       JOIN cars c ON c.id = b.car_id
       WHERE b.id = ?`,
      [result.lastInsertRowid]
    );

    return res.status(201).json({
      message: 'Booking created successfully! Our team will confirm shortly.',
      booking,
    });
  } catch (err) {
    console.error('Create booking error:', err);
    return res.status(500).json({ error: 'Unable to complete booking right now.' });
  }
});

// GET /api/bookings/my
router.get('/my', requireAuth, async (req, res) => {
  try {
    const bookings = await query(
      `SELECT b.*,
        c.name AS car_name,
        c.slug AS car_slug,
        c.brand,
        c.model,
        c.fuel_type,
        c.transmission,
        c.images AS car_images,
        c.location AS car_location
       FROM bookings b
       JOIN cars c ON c.id = b.car_id
       WHERE b.user_id = ?
       ORDER BY b.created_at DESC`,
      [req.user.id]
    );

    res.json({ bookings });
  } catch (err) {
    console.error('Get my bookings error:', err);
    res.status(500).json({ error: 'Failed to load your bookings.' });
  }
});

// POST /api/bookings/:id/cancel
router.post('/:id/cancel', requireAuth, async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const booking = await queryOne('SELECT * FROM bookings WHERE id = ?', [bookingId]);

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to cancel this booking.' });
    }
    if (booking.status === 'cancelled') {
      return res.status(400).json({ error: 'Booking is already cancelled.' });
    }
    if (booking.status === 'completed') {
      return res.status(400).json({ error: 'Completed bookings cannot be cancelled.' });
    }

    await run("UPDATE bookings SET status = 'cancelled' WHERE id = ?", [bookingId]);
    res.json({ message: 'Booking cancelled successfully.' });
  } catch (err) {
    console.error('Cancel booking error:', err);
    res.status(500).json({ error: 'Failed to cancel booking.' });
  }
});

// GET /api/bookings/:id/invoice
router.get('/:id/invoice', requireAuth, async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const booking = await queryOne(
      `SELECT b.*,
        c.name AS car_name,
        u.name AS customer_name,
        u.email AS customer_email,
        u.contact AS customer_contact,
        u.address AS customer_address
       FROM bookings b
       JOIN cars c ON c.id = b.car_id
       JOIN users u ON u.id = b.user_id
       WHERE b.id = ?`,
      [bookingId]
    );

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to download this invoice.' });
    }

    streamInvoicePdf(res, booking);
  } catch (err) {
    console.error('Invoice PDF error:', err);
    return res.status(500).json({ error: 'Failed to generate PDF invoice.' });
  }
});

module.exports = router;
