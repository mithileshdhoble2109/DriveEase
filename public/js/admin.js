document.addEventListener('DOMContentLoaded', async () => {
  const user = await DriveEase.init();
  if (!user || user.role !== 'admin') {
    DriveEase.showToast('Admin sign-in required.', 'error');
    setTimeout(() => {
      window.location.href = '/login?redirect=/admin';
    }, 600);
    return;
  }

  let catChart = null;
  let statusChart = null;
  let cachedCars = [];
  let cachedCategories = [];

  // Tab navigation
  const tabs = document.querySelectorAll('.admin-tab');
  const panels = document.querySelectorAll('.admin-panel');

  function switchTab(name) {
    tabs.forEach((t) => {
      const active = t.dataset.tab === name;
      t.className = `admin-tab px-4 py-2 rounded-xl text-xs font-bold transition ${
        active ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-400'
      }`;
    });
    panels.forEach((p) => p.classList.toggle('hidden', p.id !== `panel-${name}`));

    if (name === 'overview') loadOverview();
    if (name === 'cars') loadCars();
    if (name === 'bookings') loadBookings();
    if (name === 'categories') loadCategories();
    if (name === 'coupons') loadCoupons();
    if (name === 'customers') loadCustomers();
  }

  tabs.forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));

  // ---- OVERVIEW ----
  async function loadOverview() {
    const { stats, revenue_by_category, recent_bookings } = await DriveEase.api('/api/admin/stats');

    const kpis = [
      { label: 'Confirmed Revenue', value: DriveEase.formatINR(stats.total_revenue), accent: 'text-emerald-600' },
      { label: 'Total Bookings', value: stats.total_bookings, sub: `${stats.pending_bookings} pending approval` },
      { label: 'Active Fleet', value: `${stats.available_cars} / ${stats.total_cars}`, sub: 'Available right now' },
      { label: 'Registered Customers', value: stats.total_customers, sub: `${stats.active_coupons} active coupons` },
    ];

    document.getElementById('kpi-grid').innerHTML = kpis
      .map(
        (k) => `
        <div class="bg-white rounded-2xl border border-slate-200/80 p-5">
          <p class="text-xs font-semibold text-slate-500 mb-1">${k.label}</p>
          <p class="font-display text-2xl sm:text-3xl font-extrabold ${k.accent || 'text-slate-900'}">${k.value}</p>
          ${k.sub ? `<p class="text-[11px] text-slate-400 mt-1">${k.sub}</p>` : ''}
        </div>`
      )
      .join('');

    // Charts
    if (window.Chart) {
      if (catChart) catChart.destroy();
      catChart = new Chart(document.getElementById('chart-category-revenue'), {
        type: 'bar',
        data: {
          labels: revenue_by_category.map((r) => r.category),
          datasets: [
            {
              label: 'Revenue (INR)',
              data: revenue_by_category.map((r) => Number(r.revenue || 0)),
              backgroundColor: '#10b981',
              borderRadius: 8,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true } },
        },
      });

      if (statusChart) statusChart.destroy();
      statusChart = new Chart(document.getElementById('chart-booking-status'), {
        type: 'doughnut',
        data: {
          labels: ['Pending', 'Confirmed', 'Completed', 'Cancelled/Rejected'],
          datasets: [
            {
              data: [
                stats.pending_bookings,
                stats.confirmed_bookings,
                stats.completed_bookings,
                stats.cancelled_bookings,
              ],
              backgroundColor: ['#f59e0b', '#10b981', '#0ea5e9', '#94a3b8'],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } },
        },
      });
    }

    document.getElementById('recent-bookings-table').innerHTML = recent_bookings.length
      ? `<table class="w-full text-left text-sm min-w-[600px]">
          <thead><tr class="border-b border-slate-200 text-xs uppercase text-slate-400">
            <th class="py-2.5 pr-4">Ref</th><th class="py-2.5 pr-4">Customer</th><th class="py-2.5 pr-4">Vehicle</th>
            <th class="py-2.5 pr-4">Dates</th><th class="py-2.5 pr-4">Total</th><th class="py-2.5">Status</th>
          </tr></thead>
          <tbody>
            ${recent_bookings
              .map(
                (b) => `<tr class="border-b border-slate-100">
                  <td class="py-3 pr-4 font-mono text-xs font-bold">${DriveEase.escapeHtml(b.booking_ref)}</td>
                  <td class="py-3 pr-4">${DriveEase.escapeHtml(b.customer_name)}</td>
                  <td class="py-3 pr-4 font-medium">${DriveEase.escapeHtml(b.car_name)}</td>
                  <td class="py-3 pr-4 text-xs text-slate-500">${b.pickup_date} → ${b.dropoff_date}</td>
                  <td class="py-3 pr-4 font-semibold">${DriveEase.formatINR(b.final_price)}</td>
                  <td class="py-3 uppercase text-xs font-bold">${DriveEase.escapeHtml(b.status)}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '<p class="text-sm text-slate-400">No bookings yet.</p>';
  }

  // ---- CARS CRUD ----
  async function populateCategorySelect() {
    const { categories } = await DriveEase.api('/api/admin/categories');
    cachedCategories = categories;
    const sel = document.getElementById('car-category-id');
    sel.innerHTML = categories
      .map((c) => `<option value="${c.id}">${DriveEase.escapeHtml(c.name)}</option>`)
      .join('');
  }

  async function loadCars() {
    await populateCategorySelect();
    const { cars } = await DriveEase.api('/api/admin/cars');
    cachedCars = cars;
    document.getElementById('admin-cars-table').innerHTML = `
      <table class="w-full text-left text-sm min-w-[780px]">
        <thead><tr class="border-b border-slate-200 text-xs uppercase text-slate-400">
          <th class="py-2.5 pr-4">Vehicle</th><th class="py-2.5 pr-4">Category</th><th class="py-2.5 pr-4">Price/Day</th>
          <th class="py-2.5 pr-4">Specs</th><th class="py-2.5 pr-4">Available</th><th class="py-2.5">Actions</th>
        </tr></thead>
        <tbody>
          ${cars
            .map(
              (c) => `<tr class="border-b border-slate-100">
                <td class="py-3 pr-4 flex items-center gap-3">
                  <img src="${DriveEase.escapeHtml(DriveEase.carImage(c))}" onerror="this.src='${DriveEase.FALLBACK_CAR_SVG}'" class="w-14 h-10 rounded-lg object-cover bg-slate-900" />
                  <div>
                    <div class="font-bold text-slate-900">${DriveEase.escapeHtml(c.name)}</div>
                    <div class="text-xs text-slate-500">${DriveEase.escapeHtml(c.location)} · ${c.year}</div>
                  </div>
                </td>
                <td class="py-3 pr-4">${DriveEase.escapeHtml(c.category_name)}</td>
                <td class="py-3 pr-4 font-bold text-emerald-600">${DriveEase.formatINR(c.price_per_day)}</td>
                <td class="py-3 pr-4 text-xs text-slate-600">${c.fuel_type} · ${c.transmission} · ${c.seats} seats</td>
                <td class="py-3 pr-4">
                  <button onclick="toggleCarAvailability(${c.id}, ${!c.is_available})"
                          class="px-2.5 py-1 rounded-full text-[11px] font-bold ${c.is_available ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">
                    ${c.is_available ? 'Available' : 'Unavailable'}
                  </button>
                </td>
                <td class="py-3 space-x-2">
                  <button onclick="editCar(${c.id})" class="text-xs font-semibold text-sky-600 hover:underline">Edit</button>
                  <button onclick="deleteCar(${c.id})" class="text-xs font-semibold text-rose-600 hover:underline">Delete</button>
                </td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>`;
  }

  document.getElementById('admin-car-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = document.getElementById('car-edit-id').value;
    const payload = {
      name: document.getElementById('car-name').value.trim(),
      brand: document.getElementById('car-brand').value.trim(),
      model: document.getElementById('car-model').value.trim(),
      category_id: Number(document.getElementById('car-category-id').value),
      price_per_day: Number(document.getElementById('car-price').value),
      fuel_type: document.getElementById('car-fuel').value,
      transmission: document.getElementById('car-transmission').value,
      seats: Number(document.getElementById('car-seats').value || 5),
      year: Number(document.getElementById('car-year').value || 2025),
      mileage: document.getElementById('car-mileage').value.trim(),
      location: document.getElementById('car-location').value.trim(),
      color: document.getElementById('car-color').value.trim(),
      images: document.getElementById('car-images').value.trim(),
      features: document.getElementById('car-features').value.trim(),
      description: document.getElementById('car-description').value.trim(),
      is_available: document.getElementById('car-available').checked,
      is_featured: document.getElementById('car-featured').checked,
    };
    try {
      if (editId) {
        await DriveEase.api(`/api/admin/cars/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
        DriveEase.showToast('Car updated successfully!', 'success');
      } else {
        await DriveEase.api('/api/admin/cars', { method: 'POST', body: JSON.stringify(payload) });
        DriveEase.showToast('Car added to fleet!', 'success');
      }
      resetCarForm();
      loadCars();
    } catch (err) {
      DriveEase.showToast(err.message, 'error');
    }
  });

  function resetCarForm() {
    document.getElementById('admin-car-form').reset();
    document.getElementById('car-edit-id').value = '';
    document.getElementById('car-form-title').textContent = 'Add New Car';
    document.getElementById('car-submit-btn').textContent = 'Save Car';
    document.getElementById('cancel-edit-car').classList.add('hidden');
  }

  document.getElementById('cancel-edit-car').addEventListener('click', resetCarForm);

  window.editCar = (id) => {
    const c = cachedCars.find((x) => Number(x.id) === Number(id));
    if (!c) return;
    document.getElementById('car-edit-id').value = c.id;
    document.getElementById('car-name').value = c.name;
    document.getElementById('car-brand').value = c.brand;
    document.getElementById('car-model').value = c.model;
    document.getElementById('car-category-id').value = c.category_id;
    document.getElementById('car-price').value = c.price_per_day;
    document.getElementById('car-fuel').value = c.fuel_type;
    document.getElementById('car-transmission').value = c.transmission;
    document.getElementById('car-seats').value = c.seats;
    document.getElementById('car-year').value = c.year;
    document.getElementById('car-mileage').value = c.mileage;
    document.getElementById('car-location').value = c.location;
    document.getElementById('car-color').value = c.color;
    document.getElementById('car-images').value = (c.images || []).join(', ');
    document.getElementById('car-features').value = (c.features || []).join(', ');
    document.getElementById('car-description').value = c.description || '';
    document.getElementById('car-available').checked = Boolean(c.is_available);
    document.getElementById('car-featured').checked = Boolean(c.is_featured);
    document.getElementById('car-form-title').textContent = `Edit: ${c.name}`;
    document.getElementById('car-submit-btn').textContent = 'Update Car';
    document.getElementById('cancel-edit-car').classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.toggleCarAvailability = async (id, nextState) => {
    try {
      await DriveEase.api(`/api/admin/cars/${id}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ is_available: nextState }),
      });
      DriveEase.showToast('Availability updated.', 'success');
      loadCars();
    } catch (err) {
      DriveEase.showToast(err.message, 'error');
    }
  };

  window.deleteCar = async (id) => {
    if (!confirm('Delete this vehicle from the fleet?')) return;
    try {
      await DriveEase.api(`/api/admin/cars/${id}`, { method: 'DELETE' });
      DriveEase.showToast('Car deleted.', 'info');
      loadCars();
    } catch (err) {
      DriveEase.showToast(err.message, 'error');
    }
  };

  // ---- BOOKINGS ----
  async function loadBookings() {
    const { bookings } = await DriveEase.api('/api/admin/bookings');
    document.getElementById('admin-bookings-table').innerHTML = bookings.length
      ? `<table class="w-full text-left text-sm min-w-[880px]">
          <thead><tr class="border-b border-slate-200 text-xs uppercase text-slate-400">
            <th class="py-2.5 pr-3">Ref</th><th class="py-2.5 pr-3">Customer</th><th class="py-2.5 pr-3">Vehicle</th>
            <th class="py-2.5 pr-3">Dates</th><th class="py-2.5 pr-3">Amount</th><th class="py-2.5 pr-3">Status</th><th class="py-2.5">Update</th>
          </tr></thead>
          <tbody>
            ${bookings
              .map(
                (b) => `<tr class="border-b border-slate-100">
                  <td class="py-3 pr-3 font-mono text-xs font-bold">${DriveEase.escapeHtml(b.booking_ref)}</td>
                  <td class="py-3 pr-3">
                    <div class="font-semibold">${DriveEase.escapeHtml(b.customer_name)}</div>
                    <div class="text-[11px] text-slate-400">${DriveEase.escapeHtml(b.customer_contact)}</div>
                  </td>
                  <td class="py-3 pr-3">${DriveEase.escapeHtml(b.car_name)}</td>
                  <td class="py-3 pr-3 text-xs">${b.pickup_date} → ${b.dropoff_date} (${b.total_days}d)</td>
                  <td class="py-3 pr-3 font-bold">${DriveEase.formatINR(b.final_price)}</td>
                  <td class="py-3 pr-3 uppercase text-xs font-bold">${DriveEase.escapeHtml(b.status)}</td>
                  <td class="py-3 flex items-center gap-1.5">
                    <select onchange="updateBookingStatus(${b.id}, this.value)" class="px-2 py-1 rounded-lg border border-slate-200 text-xs bg-white">
                      ${['pending', 'confirmed', 'completed', 'rejected', 'cancelled']
                        .map((s) => `<option value="${s}" ${b.status === s ? 'selected' : ''}>${s}</option>`)
                        .join('')}
                    </select>
                  </td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '<p class="text-sm text-slate-400">No bookings recorded yet.</p>';
  }

  window.updateBookingStatus = async (id, status) => {
    try {
      await DriveEase.api(`/api/admin/bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      DriveEase.showToast(`Booking marked ${status}.`, 'success');
      loadBookings();
    } catch (err) {
      DriveEase.showToast(err.message, 'error');
    }
  };

  // ---- CATEGORIES ----
  async function loadCategories() {
    const { categories } = await DriveEase.api('/api/admin/categories');
    document.getElementById('admin-categories-list').innerHTML = categories
      .map(
        (c) => `
        <div class="border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3">
          <div>
            <h3 class="font-display font-bold text-slate-900">${DriveEase.escapeHtml(c.name)}</h3>
            <p class="text-xs text-slate-500 mt-1">${DriveEase.escapeHtml(c.description || '')}</p>
            <p class="text-[11px] font-semibold text-emerald-600 mt-2">${c.car_count || 0} car(s)</p>
          </div>
          <button onclick="deleteCategory(${c.id})" class="text-xs font-semibold text-rose-500 hover:underline">Delete</button>
        </div>`
      )
      .join('');
  }

  document.getElementById('admin-category-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await DriveEase.api('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('cat-name').value.trim(),
          description: document.getElementById('cat-desc').value.trim(),
        }),
      });
      e.target.reset();
      DriveEase.showToast('Category added.', 'success');
      loadCategories();
    } catch (err) {
      DriveEase.showToast(err.message, 'error');
    }
  });

  window.deleteCategory = async (id) => {
    try {
      await DriveEase.api(`/api/admin/categories/${id}`, { method: 'DELETE' });
      DriveEase.showToast('Category deleted.', 'info');
      loadCategories();
    } catch (err) {
      DriveEase.showToast(err.message, 'error');
    }
  };

  // ---- COUPONS ----
  async function loadCoupons() {
    const { coupons } = await DriveEase.api('/api/admin/coupons');
    document.getElementById('admin-coupons-table').innerHTML = `
      <table class="w-full text-left text-sm min-w-[700px]">
        <thead><tr class="border-b border-slate-200 text-xs uppercase text-slate-400">
          <th class="py-2.5 pr-4">Code</th><th class="py-2.5 pr-4">Discount</th><th class="py-2.5 pr-4">Min Amount</th>
          <th class="py-2.5 pr-4">Used</th><th class="py-2.5 pr-4">Status</th><th class="py-2.5">Actions</th>
        </tr></thead>
        <tbody>
          ${coupons
            .map(
              (cp) => `<tr class="border-b border-slate-100">
                <td class="py-3 pr-4 font-mono font-bold text-slate-900">${DriveEase.escapeHtml(cp.code)}</td>
                <td class="py-3 pr-4">${cp.discount_type === 'percent' ? `${cp.discount_value}%` : DriveEase.formatINR(cp.discount_value)}</td>
                <td class="py-3 pr-4">${DriveEase.formatINR(cp.min_booking_amount)}</td>
                <td class="py-3 pr-4">${cp.used_count} / ${cp.usage_limit || '∞'}</td>
                <td class="py-3 pr-4">
                  <button onclick="toggleCoupon(${cp.id})" class="px-2.5 py-1 rounded-full text-[11px] font-bold ${cp.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}">
                    ${cp.is_active ? 'Active' : 'Paused'}
                  </button>
                </td>
                <td class="py-3">
                  <button onclick="deleteCoupon(${cp.id})" class="text-xs font-semibold text-rose-600 hover:underline">Delete</button>
                </td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>`;
  }

  document.getElementById('admin-coupon-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await DriveEase.api('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: document.getElementById('cp-code').value.trim().toUpperCase(),
          discount_type: document.getElementById('cp-type').value,
          discount_value: Number(document.getElementById('cp-value').value),
          min_booking_amount: Number(document.getElementById('cp-min').value || 0),
          max_discount: document.getElementById('cp-max').value ? Number(document.getElementById('cp-max').value) : null,
          expires_at: document.getElementById('cp-expires').value || null,
          description: document.getElementById('cp-desc').value.trim(),
        }),
      });
      e.target.reset();
      DriveEase.showToast('Coupon created!', 'success');
      loadCoupons();
    } catch (err) {
      DriveEase.showToast(err.message, 'error');
    }
  });

  window.toggleCoupon = async (id) => {
    await DriveEase.api(`/api/admin/coupons/${id}/toggle`, { method: 'PATCH' });
    loadCoupons();
  };

  window.deleteCoupon = async (id) => {
    if (!confirm('Delete this coupon?')) return;
    await DriveEase.api(`/api/admin/coupons/${id}`, { method: 'DELETE' });
    DriveEase.showToast('Coupon deleted.', 'info');
    loadCoupons();
  };

  // ---- CUSTOMERS ----
  async function loadCustomers() {
    const { customers } = await DriveEase.api('/api/admin/customers');
    document.getElementById('admin-customers-table').innerHTML = customers.length
      ? `<table class="w-full text-left text-sm min-w-[760px]">
          <thead><tr class="border-b border-slate-200 text-xs uppercase text-slate-400">
            <th class="py-2.5 pr-4">Name</th><th class="py-2.5 pr-4">Email</th><th class="py-2.5 pr-4">Contact</th>
            <th class="py-2.5 pr-4">Address</th><th class="py-2.5 pr-4">Bookings</th><th class="py-2.5">Total Spent</th>
          </tr></thead>
          <tbody>
            ${customers
              .map(
                (u) => `<tr class="border-b border-slate-100">
                  <td class="py-3 pr-4 font-semibold">${DriveEase.escapeHtml(u.name)}</td>
                  <td class="py-3 pr-4">${DriveEase.escapeHtml(u.email)}</td>
                  <td class="py-3 pr-4 font-mono text-xs">${DriveEase.escapeHtml(u.contact)}</td>
                  <td class="py-3 pr-4 text-xs text-slate-500 max-w-xs truncate">${DriveEase.escapeHtml(u.address)}</td>
                  <td class="py-3 pr-4">${u.total_bookings}</td>
                  <td class="py-3 font-bold text-emerald-600">${DriveEase.formatINR(u.total_spent)}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '<p class="text-sm text-slate-400">No registered customers yet.</p>';
  }

  loadOverview();
});
