document.addEventListener('DOMContentLoaded', async () => {
  await DriveEase.init();

  const categorySelect = document.getElementById('hero-category-select');
  const categoryGrid = document.getElementById('category-grid');
  const featuredGrid = document.getElementById('featured-cars-grid');
  const blogGrid = document.getElementById('home-blog-grid');
  const heroForm = document.getElementById('hero-search-form');

  // Quick hero search
  if (heroForm) {
    heroForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const params = new URLSearchParams();
      const q = document.getElementById('hero-search-input').value.trim();
      const cat = categorySelect.value;
      const trans = document.getElementById('hero-transmission-select').value;
      if (q) params.set('search', q);
      if (cat && cat !== 'all') params.set('category', cat);
      if (trans && trans !== 'all') params.set('transmission', trans);
      window.location.href = `/cars${params.toString() ? '?' + params.toString() : ''}`;
    });
  }

  // Load wishlist IDs if signed in
  const savedIds = new Set();
  if (DriveEase.getUser()) {
    try {
      const wl = await DriveEase.api('/api/wishlist');
      (wl.items || []).forEach((item) => savedIds.add(Number(item.id)));
    } catch (_e) {
      // ignore
    }
  }

  // Load categories
  try {
    const { categories } = await DriveEase.api('/api/categories');
    categories.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat.slug;
      opt.textContent = cat.name;
      categorySelect.appendChild(opt);
    });

    const icons = {
      suv: '🚙',
      sedan: '🚘',
      luxury: '✨',
      electric: '⚡',
      hatchback: '🚗',
    };

    categoryGrid.innerHTML = categories
      .map(
        (cat) => `
        <a href="/cars?category=${DriveEase.escapeHtml(cat.slug)}"
           class="group bg-white rounded-2xl border border-slate-200/80 p-5 hover:border-emerald-400 hover:shadow-lg transition">
          <div class="text-2xl mb-3">${icons[cat.slug] || '🚘'}</div>
          <h3 class="font-display font-bold text-slate-900 group-hover:text-emerald-600 transition">${DriveEase.escapeHtml(cat.name)}</h3>
          <p class="text-xs text-slate-500 mt-1">${cat.car_count || 0} vehicle(s)</p>
        </a>`
      )
      .join('');
  } catch (err) {
    categoryGrid.innerHTML = '<p class="text-sm text-slate-500 col-span-full">Unable to load categories right now.</p>';
  }

  // Load featured cars
  try {
    const { cars } = await DriveEase.api('/api/cars?featured=1');
    const displayCars = cars.slice(0, 6);
    featuredGrid.innerHTML = displayCars.length
      ? displayCars.map((car) => DriveEase.renderCarCard(car, savedIds)).join('')
      : '<p class="text-slate-500 col-span-full">No featured cars found.</p>';
  } catch (err) {
    featuredGrid.innerHTML = '<p class="text-rose-500 col-span-full">Could not load featured cars.</p>';
  }

  // Load blog posts
  try {
    const { blogs } = await DriveEase.api('/api/blogs');
    blogGrid.innerHTML = blogs
      .slice(0, 3)
      .map(
        (b) => `
        <article class="car-card bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col">
          <a href="/blog/${DriveEase.escapeHtml(b.slug)}" class="block h-44 overflow-hidden bg-slate-900">
            <img src="${DriveEase.escapeHtml(b.cover_image)}" alt="${DriveEase.escapeHtml(b.title)}"
                 class="car-thumb w-full h-full object-cover" loading="lazy" />
          </a>
          <div class="p-5 flex-1 flex flex-col">
            <div class="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-600 mb-2">
              <span>${DriveEase.escapeHtml(b.category)}</span>
              <span class="text-slate-400">${DriveEase.escapeHtml(b.read_time)}</span>
            </div>
            <a href="/blog/${DriveEase.escapeHtml(b.slug)}" class="font-display text-lg font-bold text-slate-900 hover:text-emerald-600 transition leading-snug mb-2">
              ${DriveEase.escapeHtml(b.title)}
            </a>
            <p class="text-sm text-slate-600 leading-relaxed line-clamp-3 mb-4">${DriveEase.escapeHtml(b.excerpt)}</p>
            <a href="/blog/${DriveEase.escapeHtml(b.slug)}" class="mt-auto text-xs font-bold text-slate-900 hover:text-emerald-600 transition">Read article →</a>
          </div>
        </article>`
      )
      .join('');
  } catch (err) {
    blogGrid.innerHTML = '';
  }

  DriveEase.initScrollReveal();
});
