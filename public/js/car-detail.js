document.addEventListener('DOMContentLoaded', async () => {
  await DriveEase.init();

  const parts = window.location.pathname.split('/').filter(Boolean);
  const slugOrId = parts[1] || new URLSearchParams(window.location.search).get('id');

  const loadingEl = document.getElementById('detail-loading');
  const contentEl = document.getElementById('detail-content');

  if (!slugOrId) {
    loadingEl.innerHTML = '<div class="col-span-full bg-white p-10 rounded-2xl text-center">No vehicle specified. <a href="/cars" class="text-emerald-600 font-semibold">Browse Fleet</a></div>';
    return;
  }

  let car = null;
  let activeCoupon = '';

  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);
  const dayAfter = new Date(today.getTime() + 3 * 86400000);
  const fmtDate = (d) => d.toISOString().slice(0, 10);

  const pickupInput = document.getElementById('pickup-date');
  const dropoffInput = document.getElementById('dropoff-date');
  pickupInput.min = fmtDate(today);
  pickupInput.value = fmtDate(tomorrow);
  dropoffInput.min = fmtDate(tomorrow);
  dropoffInput.value = fmtDate(dayAfter);

  try {
    const data = await DriveEase.api(`/api/cars/${encodeURIComponent(slugOrId)}`);
    car = data.car;

    document.title = `Rent ${car.name} | ${DriveEase.formatINR(car.price_per_day)}/day | DriveEase`;
    document.getElementById('breadcrumb-car').textContent = car.name;
    document.getElementById('car-brand-meta').textContent = `${car.brand} · ${car.year} · ${car.location}`;
    document.getElementById('car-title').textContent = car.name;
    document.getElementById('car-description').textContent = car.description;
    document.getElementById('car-category-badge').textContent = car.category_name;
    document.getElementById('sidebar-price').textContent = DriveEase.formatINR(car.price_per_day);
    document.getElementById('pickup-location').value = `${car.location} Airport / Hub`;

    const availBadge = document.getElementById('car-availability-badge');
    if (car.is_available) {
      availBadge.textContent = 'Available';
      availBadge.className = 'px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500 text-slate-950';
    } else {
      availBadge.textContent = 'Currently Unavailable';
      availBadge.className = 'px-3 py-1 rounded-full text-xs font-semibold bg-rose-500 text-white';
      const btn = document.getElementById('book-submit-btn');
      btn.disabled = true;
      btn.classList.add('opacity-50', 'cursor-not-allowed');
      btn.textContent = 'Currently Unavailable';
    }

    // Gallery
    const images = car.images && car.images.length ? car.images : [DriveEase.FALLBACK_CAR_SVG];
    const mainImg = document.getElementById('main-image');
    mainImg.src = images[0];
    mainImg.alt = car.name;
    mainImg.onerror = () => (mainImg.src = DriveEase.FALLBACK_CAR_SVG);

    const thumbStrip = document.getElementById('thumbnail-strip');
    thumbStrip.innerHTML = images
      .map(
        (img, idx) => `
        <button type="button" data-img="${DriveEase.escapeHtml(img)}"
                class="thumb-btn w-24 h-16 rounded-xl overflow-hidden border-2 shrink-0 ${idx === 0 ? 'border-emerald-500' : 'border-transparent opacity-70 hover:opacity-100'} transition">
          <img src="${DriveEase.escapeHtml(img)}" alt="${DriveEase.escapeHtml(car.name)} view ${idx + 1}" class="w-full h-full object-cover" onerror="this.src='${DriveEase.FALLBACK_CAR_SVG}'" />
        </button>`
      )
      .join('');

    thumbStrip.querySelectorAll('.thumb-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        mainImg.src = btn.dataset.img;
        thumbStrip.querySelectorAll('.thumb-btn').forEach((b) => {
          b.classList.remove('border-emerald-500');
          b.classList.add('border-transparent', 'opacity-70');
        });
        btn.classList.add('border-emerald-500');
        btn.classList.remove('border-transparent', 'opacity-70');
      });
    });

    // Specs
    const specs = [
      { label: 'Fuel', value: car.fuel_type },
      { label: 'Gearbox', value: car.transmission },
      { label: 'Seats', value: `${car.seats} Persons` },
      { label: 'Luggage', value: `${car.luggage} Bags` },
      { label: 'Efficiency', value: car.mileage || '16 km/l' },
      { label: 'Color', value: car.color || 'Standard' },
    ];
    document.getElementById('specs-grid').innerHTML = specs
      .map(
        (s) => `
        <div class="bg-slate-50 rounded-xl p-3 border border-slate-100">
          <p class="text-[10px] uppercase font-bold text-slate-400">${DriveEase.escapeHtml(s.label)}</p>
          <p class="text-xs font-bold text-slate-900 mt-1">${DriveEase.escapeHtml(s.value)}</p>
        </div>`
      )
      .join('');

    // Features
    document.getElementById('features-list').innerHTML = (car.features || [])
      .map(
        (f) => `
        <div class="flex items-center gap-2.5 text-sm text-slate-700">
          <span class="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-xs font-bold">✓</span>
          <span>${DriveEase.escapeHtml(f)}</span>
        </div>`
      )
      .join('');

    // Booked ranges
    if (data.booked_ranges && data.booked_ranges.length > 0) {
      document.getElementById('booked-ranges-card').classList.remove('hidden');
      document.getElementById('booked-ranges-list').innerHTML = data.booked_ranges
        .map(
          (r) => `<span class="px-3 py-1 rounded-full bg-white border border-amber-300 text-amber-900 font-medium">${r.pickup_date} → ${r.dropoff_date}</span>`
        )
        .join('');
    }

    // Wishlist & Compare buttons
    document.getElementById('wishlist-btn').addEventListener('click', (e) => {
      DriveEase.toggleWishlist(car.id, e.currentTarget);
    });
    document.getElementById('compare-btn').addEventListener('click', () => {
      DriveEase.toggleCompare(car.id, car.name);
    });

    loadingEl.classList.add('hidden');
    contentEl.classList.remove('hidden');

    await loadReviews();
    await updateQuote();
  } catch (err) {
    loadingEl.innerHTML = `<div class="col-span-full bg-white p-10 rounded-2xl text-center text-rose-600">${DriveEase.escapeHtml(err.message)} <a href="/cars" class="block mt-3 text-emerald-600 font-semibold">Back to Fleet</a></div>`;
  }

  async function updateQuote(showCouponFeedback = false) {
    if (!car) return;
    const pickup = pickupInput.value;
    const dropoff = dropoffInput.value;
    const driverOption = document.querySelector('input[name="driver_option"]:checked')?.value || 'self-drive';
    const feedback = document.getElementById('coupon-feedback');

    if (!pickup || !dropoff) return;

    try {
      const q = await DriveEase.api('/api/bookings/calculate', {
        method: 'POST',
        body: JSON.stringify({
          car_id: car.id,
          pickup_date: pickup,
          dropoff_date: dropoff,
          driver_option: driverOption,
          coupon_code: activeCoupon,
        }),
      });

      document.getElementById('calc-base-label').textContent = `${DriveEase.formatINR(q.price_per_day)} × ${q.total_days} day(s)`;
      document.getElementById('calc-base').textContent = DriveEase.formatINR(q.base_price);

      const chaufRow = document.getElementById('calc-chauffeur-row');
      if (q.chauffeur_fee > 0) {
        chaufRow.classList.remove('hidden');
        document.getElementById('calc-chauffeur').textContent = DriveEase.formatINR(q.chauffeur_fee);
      } else {
        chaufRow.classList.add('hidden');
      }

      const discRow = document.getElementById('calc-discount-row');
      if (q.discount_amount > 0 && q.coupon_applied) {
        discRow.classList.remove('hidden');
        document.getElementById('calc-discount-label').textContent = `Coupon (${q.coupon_applied.code})`;
        document.getElementById('calc-discount').textContent = '-' + DriveEase.formatINR(q.discount_amount);
        if (showCouponFeedback) {
          feedback.textContent = `✓ Coupon ${q.coupon_applied.code} applied! You saved ${DriveEase.formatINR(q.discount_amount)}.`;
          feedback.className = 'text-xs mt-1.5 text-emerald-600 font-semibold';
        }
      } else {
        discRow.classList.add('hidden');
        if (showCouponFeedback && q.coupon_error) {
          feedback.textContent = q.coupon_error;
          feedback.className = 'text-xs mt-1.5 text-rose-500 font-medium';
        } else if (!activeCoupon) {
          feedback.className = 'text-xs mt-1.5 hidden';
        }
      }

      document.getElementById('calc-taxes').textContent = DriveEase.formatINR(q.taxes);
      document.getElementById('calc-total').textContent = DriveEase.formatINR(q.final_price);
    } catch (err) {
      document.getElementById('calc-total').textContent = 'Invalid dates';
      if (showCouponFeedback) {
        feedback.textContent = err.message;
        feedback.className = 'text-xs mt-1.5 text-rose-500 font-medium';
      }
    }
  }

  pickupInput.addEventListener('change', () => {
    dropoffInput.min = pickupInput.value;
    if (dropoffInput.value <= pickupInput.value) {
      const next = new Date(new Date(pickupInput.value).getTime() + 86400000);
      dropoffInput.value = fmtDate(next);
    }
    updateQuote();
  });
  dropoffInput.addEventListener('change', () => updateQuote());
  document.querySelectorAll('input[name="driver_option"]').forEach((r) =>
    r.addEventListener('change', () => updateQuote())
  );

  document.getElementById('apply-coupon-btn').addEventListener('click', () => {
    activeCoupon = document.getElementById('coupon-input').value.trim().toUpperCase();
    updateQuote(true);
  });

  // Submit booking
  document.getElementById('booking-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!DriveEase.getUser()) {
      DriveEase.showToast('Please sign in to complete your booking.', 'info');
      setTimeout(() => {
        window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
      }, 650);
      return;
    }

    const submitBtn = document.getElementById('book-submit-btn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Reserving...';

    try {
      const res = await DriveEase.api('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          car_id: car.id,
          pickup_date: pickupInput.value,
          dropoff_date: dropoffInput.value,
          pickup_location: document.getElementById('pickup-location').value.trim(),
          driver_option: document.querySelector('input[name="driver_option"]:checked')?.value || 'self-drive',
          coupon_code: activeCoupon,
          notes: document.getElementById('booking-notes').value.trim(),
        }),
      });
      DriveEase.showToast(`Booked! Ref: ${res.booking.booking_ref}`, 'success');
      setTimeout(() => {
        window.location.href = '/bookings';
      }, 1000);
    } catch (err) {
      DriveEase.showToast(err.message, 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Confirm Reservation';
    }
  });

  // Reviews
  async function loadReviews() {
    try {
      const { reviews } = await DriveEase.api(`/api/cars/${car.id}/reviews`);
      const list = document.getElementById('reviews-list');
      const summary = document.getElementById('rating-summary');
      summary.textContent = reviews.length
        ? `${reviews.length} verified review(s) · Average ${Number(car.avg_rating || 5).toFixed(1)} / 5`
        : 'Be the first to review this vehicle.';

      list.innerHTML = reviews.length
        ? reviews
            .map(
              (r) => `
              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <div class="flex items-center justify-between mb-1.5">
                  <span class="font-semibold text-sm text-slate-900">${DriveEase.escapeHtml(r.user_name)}</span>
                  <span class="text-amber-500 text-xs">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
                </div>
                <p class="text-sm text-slate-600 leading-relaxed">${DriveEase.escapeHtml(r.comment)}</p>
                <p class="text-[11px] text-slate-400 mt-2">${String(r.created_at || '').slice(0, 10)}</p>
              </div>`
            )
            .join('')
        : '<p class="text-sm text-slate-400">No reviews yet.</p>';
    } catch (_e) {
      // ignore
    }
  }

  document.getElementById('review-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!DriveEase.getUser()) {
      DriveEase.showToast('Please login to submit a review.', 'info');
      setTimeout(() => {
        window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
      }, 600);
      return;
    }
    try {
      await DriveEase.api(`/api/cars/${car.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          rating: Number(document.getElementById('review-rating').value),
          comment: document.getElementById('review-comment').value.trim(),
        }),
      });
      document.getElementById('review-comment').value = '';
      DriveEase.showToast('Review published. Thank you!', 'success');
      await loadReviews();
    } catch (err) {
      DriveEase.showToast(err.message, 'error');
    }
  });
});
