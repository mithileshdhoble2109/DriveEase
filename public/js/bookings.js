document.addEventListener('DOMContentLoaded', async () => {
  const user = await DriveEase.init();
  if (!user) {
    window.location.href = '/login?redirect=/bookings';
    return;
  }

  document.getElementById('user-name').textContent = user.name.split(' ')[0];

  const tabBookings = document.getElementById('tab-bookings');
  const tabWishlist = document.getElementById('tab-wishlist');
  const bookingsSection = document.getElementById('bookings-section');
  const wishlistSection = document.getElementById('wishlist-section');

  tabBookings.addEventListener('click', () => {
    bookingsSection.classList.remove('hidden');
    wishlistSection.classList.add('hidden');
    tabBookings.className = 'px-4 py-2 rounded-lg text-sm font-semibold bg-slate-900 text-white transition';
    tabWishlist.className = 'px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:text-slate-900 transition';
  });

  tabWishlist.addEventListener('click', () => {
    bookingsSection.classList.add('hidden');
    wishlistSection.classList.remove('hidden');
    tabWishlist.className = 'px-4 py-2 rounded-lg text-sm font-semibold bg-slate-900 text-white transition';
    tabBookings.className = 'px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:text-slate-900 transition';
    loadWishlist();
  });

  const statusStyles = {
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    completed: 'bg-sky-50 text-sky-700 border-sky-200',
    cancelled: 'bg-slate-100 text-slate-500 border-slate-200',
    rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  };

  async function loadBookings() {
    const container = document.getElementById('bookings-list');
    try {
      const { bookings } = await DriveEase.api('/api/bookings/my');
      if (!bookings.length) {
        container.innerHTML = `
          <div class="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <p class="font-display text-xl font-bold text-slate-900 mb-2">No reservations yet</p>
            <p class="text-sm text-slate-500 mb-5">Browse our fleet to book your first ride in under a minute.</p>
            <a href="/cars" class="inline-block px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition">Explore Fleet</a>
          </div>`;
        return;
      }

      container.innerHTML = bookings
        .map((b) => {
          let imgs = [];
          try {
            imgs = JSON.parse(b.car_images || '[]');
          } catch (_e) {
            imgs = [];
          }
          const img = imgs[0] || DriveEase.FALLBACK_CAR_SVG;
          const canCancel = b.status === 'pending' || b.status === 'confirmed';

          return `
            <div class="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col md:flex-row gap-5 items-start md:items-center shadow-sm">
              <img src="${DriveEase.escapeHtml(img)}" alt="${DriveEase.escapeHtml(b.car_name)}"
                   onerror="this.src='${DriveEase.FALLBACK_CAR_SVG}'"
                   class="w-full md:w-44 h-28 rounded-xl object-cover bg-slate-900 shrink-0" />
              <div class="flex-1 min-w-0 space-y-1.5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-mono text-xs font-bold text-slate-500">${DriveEase.escapeHtml(b.booking_ref)}</span>
                  <span class="px-2.5 py-0.5 rounded-full border text-[11px] font-bold uppercase ${statusStyles[b.status] || statusStyles.pending}">${DriveEase.escapeHtml(b.status)}</span>
                  <span class="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">${b.driver_option === 'chauffeur' ? 'Chauffeur-Driven' : 'Self-Drive'}</span>
                </div>
                <a href="/cars/${DriveEase.escapeHtml(b.car_slug)}" class="font-display text-lg font-bold text-slate-900 hover:text-emerald-600 transition block">${DriveEase.escapeHtml(b.car_name)}</a>
                <p class="text-xs text-slate-600">${b.pickup_date} → ${b.dropoff_date} (${b.total_days} day${b.total_days === 1 ? '' : 's'}) · ${DriveEase.escapeHtml(b.pickup_location || '')}</p>
                ${b.coupon_code ? `<p class="text-[11px] text-emerald-600 font-semibold">Coupon applied: ${DriveEase.escapeHtml(b.coupon_code)} (-${DriveEase.formatINR(b.discount_amount)})</p>` : ''}
              </div>
              <div class="flex flex-row md:flex-col items-center md:items-end justify-between w-full md:w-auto gap-3 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100">
                <div class="text-left md:text-right">
                  <p class="text-[11px] text-slate-400">Total Paid</p>
                  <p class="font-display text-xl font-extrabold text-slate-900">${DriveEase.formatINR(b.final_price)}</p>
                </div>
                <div class="flex items-center gap-2">
                  <button onclick="downloadInvoice(${b.id}, '${DriveEase.escapeHtml(b.booking_ref)}')"
                          class="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-emerald-600 text-white text-xs font-semibold transition">
                    PDF Invoice
                  </button>
                  ${
                    canCancel
                      ? `<button onclick="cancelBooking(${b.id})" class="px-3.5 py-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition">Cancel</button>`
                      : ''
                  }
                </div>
              </div>
            </div>`;
        })
        .join('');
    } catch (err) {
      container.innerHTML = `<p class="text-rose-500 text-sm">${DriveEase.escapeHtml(err.message)}</p>`;
    }
  }

  async function loadWishlist() {
    const grid = document.getElementById('wishlist-grid');
    try {
      const { items } = await DriveEase.api('/api/wishlist');
      if (!items.length) {
        grid.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">Your wishlist is empty. Tap the heart icon on any car to save it here.</div>`;
        return;
      }
      const savedSet = new Set(items.map((i) => Number(i.id)));
      grid.innerHTML = items.map((car) => DriveEase.renderCarCard(car, savedSet)).join('');
    } catch (err) {
      grid.innerHTML = `<p class="col-span-full text-rose-500 text-sm">${DriveEase.escapeHtml(err.message)}</p>`;
    }
  }

  window.cancelBooking = async (id) => {
    if (!confirm('Are you sure you want to cancel this booking?')) return;
    try {
      await DriveEase.api(`/api/bookings/${id}/cancel`, { method: 'POST' });
      DriveEase.showToast('Booking cancelled.', 'info');
      loadBookings();
    } catch (err) {
      DriveEase.showToast(err.message, 'error');
    }
  };

  window.downloadInvoice = async (id, ref) => {
    try {
      const token = DriveEase.getToken();
      const res = await fetch(`/api/bookings/${id}/invoice`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Unable to download invoice.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DriveEase-Invoice-${ref}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      DriveEase.showToast('PDF invoice downloaded!', 'success');
    } catch (err) {
      DriveEase.showToast(err.message, 'error');
    }
  };

  loadBookings();
});
