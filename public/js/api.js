// DriveEase shared client utilities, auth state, API wrapper, header/footer & WhatsApp widget

const DriveEase = (() => {
  const TOKEN_KEY = 'driveease_token';
  const COMPARE_KEY = 'driveease_compare_ids';
  let currentUser = null;
  let whatsappNumber = '919876543210';

  const FALLBACK_CAR_SVG =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#1e293b"/>
          </linearGradient>
        </defs>
        <rect width="800" height="500" fill="url(#g)"/>
        <text x="50%" y="50%" fill="#10b981" font-family="sans-serif" font-size="36" font-weight="700" text-anchor="middle" dominant-baseline="middle">DriveEase Fleet</text>
      </svg>`
    );

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch (_e) {
      return '';
    }
  }

  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (_e) {
      // ignore storage errors
    }
  }

  function formatINR(value) {
    return '₹' + Math.round(Number(value || 0)).toLocaleString('en-IN');
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function carImage(car) {
    if (car && Array.isArray(car.images) && car.images.length > 0 && car.images[0]) {
      return car.images[0];
    }
    return FALLBACK_CAR_SVG;
  }

  function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }

    const styles = {
      success: 'bg-slate-900 text-white border-emerald-500/60',
      error: 'bg-rose-950 text-white border-rose-500/60',
      info: 'bg-slate-900 text-white border-sky-400/60',
    };

    const dot = {
      success: 'bg-emerald-400',
      error: 'bg-rose-400',
      info: 'bg-sky-400',
    };

    const el = document.createElement('div');
    el.className = `toast flex items-center gap-3 px-4 py-3 rounded-xl border shadow-2xl text-sm font-medium ${styles[type] || styles.success}`;
    el.innerHTML = `<span class="w-2.5 h-2.5 rounded-full shrink-0 ${dot[type] || dot.success}"></span><span>${escapeHtml(message)}</span>`;
    container.appendChild(el);

    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3600);
  }

  async function api(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const token = getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(url, {
      credentials: 'include',
      ...options,
      headers,
    });

    let data = {};
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      data = await res.json();
    }

    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  async function fetchCurrentUser() {
    try {
      const data = await api('/api/auth/me');
      currentUser = data.user;
      return currentUser;
    } catch (_err) {
      currentUser = null;
      return null;
    }
  }

  function getUser() {
    return currentUser;
  }

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch (_e) {
      // ignore
    }
    setToken('');
    currentUser = null;
    showToast('Logged out successfully.', 'info');
    setTimeout(() => {
      window.location.href = '/';
    }, 400);
  }

  // Compare helpers (localStorage)
  function getCompareIds() {
    try {
      const raw = JSON.parse(localStorage.getItem(COMPARE_KEY) || '[]');
      return Array.isArray(raw) ? raw.map(Number).filter(Boolean).slice(0, 3) : [];
    } catch (_e) {
      return [];
    }
  }

  function toggleCompare(carId, carName = 'Vehicle') {
    const id = Number(carId);
    let ids = getCompareIds();
    if (ids.includes(id)) {
      ids = ids.filter((x) => x !== id);
      localStorage.setItem(COMPARE_KEY, JSON.stringify(ids));
      showToast(`Removed ${carName} from comparison.`, 'info');
      renderCompareBadge();
      return false;
    }
    if (ids.length >= 3) {
      showToast('You can compare up to 3 cars at once.', 'error');
      return false;
    }
    ids.push(id);
    localStorage.setItem(COMPARE_KEY, JSON.stringify(ids));
    showToast(`Added ${carName} to compare (${ids.length}/3).`, 'success');
    renderCompareBadge();
    return true;
  }

  function clearCompare() {
    localStorage.setItem(COMPARE_KEY, JSON.stringify([]));
    renderCompareBadge();
  }

  function renderCompareBadge() {
    const count = getCompareIds().length;
    document.querySelectorAll('[data-compare-count]').forEach((el) => {
      el.textContent = count;
      el.classList.toggle('hidden', count === 0);
    });
  }

  // Wishlist helper
  async function toggleWishlist(carId, btnEl) {
    if (!currentUser) {
      showToast('Please login to save cars to your wishlist.', 'info');
      setTimeout(() => {
        window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
      }, 650);
      return;
    }
    const isSaved = btnEl && btnEl.dataset.saved === 'true';
    try {
      if (isSaved) {
        await api(`/api/wishlist/${carId}`, { method: 'DELETE' });
        if (btnEl) {
          btnEl.dataset.saved = 'false';
          btnEl.classList.remove('text-rose-500', 'bg-rose-50');
          btnEl.classList.add('text-slate-500', 'bg-white/90');
          const svg = btnEl.querySelector('svg');
          if (svg) svg.setAttribute('fill', 'none');
        }
        showToast('Removed from wishlist.', 'info');
      } else {
        await api(`/api/wishlist/${carId}`, { method: 'POST' });
        if (btnEl) {
          btnEl.dataset.saved = 'true';
          btnEl.classList.add('text-rose-500', 'bg-rose-50');
          btnEl.classList.remove('text-slate-500', 'bg-white/90');
          const svg = btnEl.querySelector('svg');
          if (svg) svg.setAttribute('fill', 'currentColor');
        }
        showToast('Saved to your wishlist!', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderNavbar() {
    const header = document.getElementById('site-header');
    if (!header) return;
    const path = window.location.pathname;
    const isActive = (target) => {
      if (target === '/' && (path === '/' || path === '/index.html')) return true;
      if (target !== '/' && path.startsWith(target)) return true;
      return false;
    };

    const linkClass = (target) =>
      `text-sm font-medium transition-colors ${
        isActive(target) ? 'text-emerald-400' : 'text-slate-200 hover:text-white'
      }`;

    const userArea = currentUser
      ? `
        <div class="flex items-center gap-3">
          ${
            currentUser.role === 'admin'
              ? `<a href="/admin" class="px-3.5 py-2 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300 hover:bg-amber-500/30 text-xs font-semibold transition">Admin Panel</a>`
              : `<a href="/bookings" class="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition">My Bookings</a>`
          }
          <button onclick="DriveEase.logout()" class="px-3.5 py-2 rounded-lg border border-white/15 text-slate-300 hover:text-white hover:border-white/35 text-xs font-medium transition">Logout</button>
        </div>`
      : `
        <div class="flex items-center gap-2.5">
          <a href="/login" class="px-4 py-2 rounded-lg text-sm font-medium text-slate-200 hover:text-white transition">Sign In</a>
          <a href="/login?mode=register" class="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-semibold transition shadow-lg shadow-emerald-500/25">Get Started</a>
        </div>`;

    header.className = 'glass-nav sticky top-0 z-50';
    header.innerHTML = `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex items-center justify-between h-[72px]">
          <a href="/" class="flex items-center gap-2.5 group">
            <span class="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/30 group-hover:scale-105 transition">
              <svg class="w-5 h-5 text-slate-950" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 13l2-5a2 2 0 012-1h10a2 2 0 012 1l2 5M5 13h14M6 16h.01M18 16h.01M4 13v4a1 1 0 001 1h1a1 1 0 001-1v-1h10v1a1 1 0 001 1h1a1 1 0 001-1v-4"/>
              </svg>
            </span>
            <span class="font-display text-xl font-extrabold text-white tracking-tight">Drive<span class="text-emerald-400">Ease</span></span>
          </a>

          <nav class="hidden md:flex items-center gap-7">
            <a href="/" class="${linkClass('/')}">Home</a>
            <a href="/cars" class="${linkClass('/cars')}">Fleet</a>
            <a href="/compare" class="${linkClass('/compare')} flex items-center gap-1.5">
              Compare
              <span data-compare-count class="hidden px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500 text-slate-950">0</span>
            </a>
            <a href="/blog" class="${linkClass('/blog')}">Blog</a>
            ${currentUser && currentUser.role === 'customer' ? `<a href="/bookings" class="${linkClass('/bookings')}">Bookings</a>` : ''}
          </nav>

          <div class="hidden md:flex items-center">${userArea}</div>

          <button id="mobile-menu-btn" aria-label="Open menu" class="md:hidden p-2 rounded-lg text-slate-200 hover:bg-white/10">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
            </svg>
          </button>
        </div>

        <div id="mobile-menu" class="hidden md:hidden pb-5 pt-2 border-t border-white/10 space-y-3">
          <div class="flex flex-col space-y-2">
            <a href="/" class="px-2 py-2 text-sm text-slate-200 hover:text-emerald-400">Home</a>
            <a href="/cars" class="px-2 py-2 text-sm text-slate-200 hover:text-emerald-400">Fleet</a>
            <a href="/compare" class="px-2 py-2 text-sm text-slate-200 hover:text-emerald-400">Compare Cars</a>
            <a href="/blog" class="px-2 py-2 text-sm text-slate-200 hover:text-emerald-400">Blog</a>
            ${currentUser && currentUser.role === 'admin' ? `<a href="/admin" class="px-2 py-2 text-sm text-amber-300 font-semibold">Admin Dashboard</a>` : ''}
            ${currentUser && currentUser.role === 'customer' ? `<a href="/bookings" class="px-2 py-2 text-sm text-slate-200 hover:text-emerald-400">My Bookings &amp; Wishlist</a>` : ''}
          </div>
          <div class="pt-2 border-t border-white/10 flex gap-2">
            ${
              currentUser
                ? `<button onclick="DriveEase.logout()" class="w-full py-2.5 rounded-lg border border-white/20 text-slate-200 text-sm font-medium">Logout</button>`
                : `<a href="/login" class="flex-1 text-center py-2.5 rounded-lg border border-white/20 text-white text-sm font-medium">Sign In</a>
                   <a href="/login?mode=register" class="flex-1 text-center py-2.5 rounded-lg bg-emerald-500 text-slate-950 text-sm font-semibold">Register</a>`
            }
          </div>
        </div>
      </div>
    `;

    const btn = document.getElementById('mobile-menu-btn');
    const menu = document.getElementById('mobile-menu');
    if (btn && menu) {
      btn.addEventListener('click', () => menu.classList.toggle('hidden'));
    }
    renderCompareBadge();
  }

  function renderFooter() {
    const footer = document.getElementById('site-footer');
    if (!footer) return;
    footer.className = 'bg-[#070C17] text-slate-400 border-t border-white/10';
    footer.innerHTML = `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div class="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div class="md:col-span-1">
            <a href="/" class="flex items-center gap-2.5 mb-4">
              <span class="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center">
                <svg class="w-4 h-4 text-slate-950" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 13l2-5a2 2 0 012-1h10a2 2 0 012 1l2 5M5 13h14"/>
                </svg>
              </span>
              <span class="font-display text-lg font-extrabold text-white">Drive<span class="text-emerald-400">Ease</span></span>
            </a>
            <p class="text-sm leading-relaxed">Premium self-drive and chauffeur-driven car rentals with transparent pricing, instant PDF invoices, and 24/7 roadside assistance.</p>
          </div>
          <div>
            <h4 class="text-white font-semibold text-sm mb-4">Explore</h4>
            <ul class="space-y-2.5 text-sm">
              <li><a href="/cars" class="hover:text-emerald-400 transition">Browse Full Fleet</a></li>
              <li><a href="/cars?category=luxury" class="hover:text-emerald-400 transition">Luxury Collection</a></li>
              <li><a href="/cars?category=electric" class="hover:text-emerald-400 transition">Electric Vehicles</a></li>
              <li><a href="/compare" class="hover:text-emerald-400 transition">Compare Cars</a></li>
            </ul>
          </div>
          <div>
            <h4 class="text-white font-semibold text-sm mb-4">Resources</h4>
            <ul class="space-y-2.5 text-sm">
              <li><a href="/blog" class="hover:text-emerald-400 transition">Engineering &amp; Travel Blog</a></li>
              <li><a href="/blog/how-online-car-rental-systems-work" class="hover:text-emerald-400 transition">How Rental Systems Work</a></li>
              <li><a href="/blog/self-drive-vs-chauffeur-driven-cars" class="hover:text-emerald-400 transition">Self-Drive vs Chauffeur</a></li>
              <li><a href="/sitemap.xml" class="hover:text-emerald-400 transition">Sitemap</a></li>
            </ul>
          </div>
          <div>
            <h4 class="text-white font-semibold text-sm mb-4">Concierge Support</h4>
            <p class="text-sm mb-2">support@driveease.in</p>
            <p class="text-sm mb-4">Mumbai · Delhi NCR · Bengaluru · Pune · Goa</p>
            <a href="https://wa.me/${whatsappNumber}?text=${encodeURIComponent('Hi DriveEase! I need assistance with a car rental booking.')}" target="_blank" rel="noopener"
               class="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-xs font-semibold hover:bg-emerald-500/25 transition">
              WhatsApp 24/7 Support
            </a>
          </div>
        </div>
        <div class="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-slate-500">
          <p>© ${new Date().getFullYear()} DriveEase Car Rentals. All rights reserved.</p>
          <p>Powered by Node.js, Turso (SQLite) &amp; Vercel</p>
        </div>
      </div>
    `;
  }

  function renderWhatsAppFab() {
    if (document.getElementById('whatsapp-fab')) return;
    if (window.location.pathname.startsWith('/admin')) return;
    const link = document.createElement('a');
    link.id = 'whatsapp-fab';
    link.href = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent('Hello DriveEase! I would like to inquire about renting a car.')}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', 'Chat with DriveEase on WhatsApp');
    link.className = 'whatsapp-fab w-14 h-14 rounded-full bg-emerald-500 text-white flex items-center justify-center';
    link.innerHTML = `
      <svg class="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
        <path d="M20.52 3.48A11.86 11.86 0 0012.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.59 5.96L0 24l6.3-1.65a11.88 11.88 0 005.76 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42zM12.06 21.8h-.01a9.87 9.87 0 01-5.03-1.38l-.36-.21-3.74.98 1-3.64-.24-.37a9.86 9.86 0 01-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 012.9 7c0 5.45-4.44 9.87-9.9 9.87zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.76-1.66-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35z"/>
      </svg>
    `;
    document.body.appendChild(link);
  }

  function initScrollReveal() {
    const els = document.querySelectorAll('.reveal');
    if (!els.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => observer.observe(el));
  }

  function renderCarCard(car, savedIds = new Set()) {
    const isSaved = savedIds.has(Number(car.id));
    const isCompared = getCompareIds().includes(Number(car.id));
    const img = carImage(car);
    const badgeColor =
      car.fuel_type === 'Electric'
        ? 'bg-emerald-500/15 text-emerald-700 border-emerald-200'
        : car.fuel_type === 'Hybrid'
        ? 'bg-teal-500/15 text-teal-700 border-teal-200'
        : 'bg-slate-100 text-slate-700 border-slate-200';

    return `
      <article class="car-card bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col">
        <div class="relative h-52 overflow-hidden bg-slate-900">
          <a href="/cars/${escapeHtml(car.slug)}" class="block h-full w-full">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(car.name)} car rental"
                 loading="lazy"
                 onerror="this.onerror=null;this.src='${FALLBACK_CAR_SVG}'"
                 class="car-thumb w-full h-full object-cover" />
          </a>
          <div class="absolute top-3 left-3 flex items-center gap-1.5">
            <span class="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-950/75 text-white backdrop-blur-sm">${escapeHtml(car.category_name || 'Car')}</span>
            ${
              car.is_available
                ? `<span class="px-2 py-1 rounded-full text-[10px] font-semibold bg-emerald-500 text-slate-950">Available</span>`
                : `<span class="px-2 py-1 rounded-full text-[10px] font-semibold bg-rose-500 text-white">Booked Out</span>`
            }
          </div>
          <div class="absolute top-3 right-3 flex flex-col gap-2">
            <button type="button" aria-label="Save to wishlist"
                    data-saved="${isSaved ? 'true' : 'false'}"
                    onclick="DriveEase.toggleWishlist(${car.id}, this)"
                    class="w-9 h-9 rounded-full backdrop-blur-sm shadow flex items-center justify-center transition ${isSaved ? 'text-rose-500 bg-rose-50' : 'text-slate-600 bg-white/90 hover:text-rose-500'}">
              <svg class="w-4 h-4" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
              </svg>
            </button>
          </div>
        </div>

        <div class="p-5 flex-1 flex flex-col">
          <div class="flex items-start justify-between gap-2 mb-1">
            <div>
              <p class="text-[11px] uppercase tracking-wider font-semibold text-emerald-600">${escapeHtml(car.brand)} · ${car.year}</p>
              <a href="/cars/${escapeHtml(car.slug)}" class="font-display text-lg font-bold text-slate-900 hover:text-emerald-600 transition">${escapeHtml(car.name)}</a>
            </div>
            ${
              Number(car.avg_rating) > 0
                ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 text-xs font-semibold">★ ${Number(car.avg_rating).toFixed(1)}</span>`
                : ''
            }
          </div>

          <div class="flex flex-wrap items-center gap-2 my-3 text-xs text-slate-600">
            <span class="px-2.5 py-1 rounded-md border ${badgeColor} font-medium">${escapeHtml(car.fuel_type)}</span>
            <span class="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 font-medium">${escapeHtml(car.transmission)}</span>
            <span class="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 font-medium">${car.seats} Seats</span>
          </div>

          <div class="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
            <div>
              <span class="font-display text-xl font-extrabold text-slate-900">${formatINR(car.price_per_day)}</span>
              <span class="text-xs text-slate-500">/day</span>
            </div>
            <div class="flex items-center gap-2">
              <button type="button"
                      onclick="DriveEase.toggleCompare(${car.id}, '${escapeHtml(car.name).replace(/'/g, "\\'")}'); this.classList.toggle('bg-emerald-50'); this.classList.toggle('text-emerald-700'); this.classList.toggle('border-emerald-300');"
                      class="px-2.5 py-2 rounded-lg border text-xs font-semibold transition ${isCompared ? 'bg-emerald-50 text-emerald-700 border-emerald-300' : 'border-slate-200 text-slate-600 hover:border-slate-400'}">
                Compare
              </button>
              <a href="/cars/${escapeHtml(car.slug)}" class="px-4 py-2 rounded-lg bg-slate-900 hover:bg-emerald-600 text-white text-xs font-semibold transition">
                Book Now
              </a>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  async function init() {
    try {
      const cfg = await fetch('/api/config').then((r) => (r.ok ? r.json() : null));
      if (cfg && cfg.whatsapp_number) whatsappNumber = cfg.whatsapp_number;
    } catch (_e) {
      // default number
    }
    await fetchCurrentUser();
    renderNavbar();
    renderFooter();
    renderWhatsAppFab();
    initScrollReveal();
    return currentUser;
  }

  return {
    init,
    api,
    getToken,
    setToken,
    getUser,
    fetchCurrentUser,
    logout,
    formatINR,
    escapeHtml,
    carImage,
    FALLBACK_CAR_SVG,
    showToast,
    getCompareIds,
    toggleCompare,
    clearCompare,
    toggleWishlist,
    renderCarCard,
    renderCompareBadge,
    initScrollReveal,
  };
})();
