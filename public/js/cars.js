document.addEventListener('DOMContentLoaded', async () => {
  await DriveEase.init();

  const searchInput = document.getElementById('filter-search');
  const categorySelect = document.getElementById('filter-category');
  const fuelSelect = document.getElementById('filter-fuel');
  const transSelect = document.getElementById('filter-transmission');
  const maxPriceRange = document.getElementById('filter-max-price');
  const maxPriceLabel = document.getElementById('filter-price-label');
  const sortSelect = document.getElementById('filter-sort');
  const availableCheck = document.getElementById('filter-available');
  const grid = document.getElementById('cars-grid');
  const emptyState = document.getElementById('empty-state');
  const resultsCount = document.getElementById('results-count');

  const savedIds = new Set();
  if (DriveEase.getUser()) {
    try {
      const wl = await DriveEase.api('/api/wishlist');
      (wl.items || []).forEach((item) => savedIds.add(Number(item.id)));
    } catch (_e) {
      // ignore
    }
  }

  // Load categories first
  try {
    const { categories } = await DriveEase.api('/api/categories');
    categories.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat.slug;
      opt.textContent = cat.name;
      categorySelect.appendChild(opt);
    });
  } catch (_e) {
    // ignore
  }

  // Apply URL query parameters
  const params = new URLSearchParams(window.location.search);
  if (params.get('search')) searchInput.value = params.get('search');
  if (params.get('category')) categorySelect.value = params.get('category');
  if (params.get('fuel')) fuelSelect.value = params.get('fuel');
  if (params.get('transmission')) transSelect.value = params.get('transmission');
  if (params.get('sort')) sortSelect.value = params.get('sort');

  async function loadCars() {
    const query = new URLSearchParams();
    if (searchInput.value.trim()) query.set('search', searchInput.value.trim());
    if (categorySelect.value !== 'all') query.set('category', categorySelect.value);
    if (fuelSelect.value !== 'all') query.set('fuel', fuelSelect.value);
    if (transSelect.value !== 'all') query.set('transmission', transSelect.value);
    if (Number(maxPriceRange.value) < 15000) query.set('maxPrice', maxPriceRange.value);
    if (sortSelect.value !== 'featured') query.set('sort', sortSelect.value);
    if (availableCheck.checked) query.set('available', '1');

    grid.innerHTML = `<div class="h-80 rounded-2xl skeleton"></div><div class="h-80 rounded-2xl skeleton"></div><div class="h-80 rounded-2xl skeleton"></div>`;
    emptyState.classList.add('hidden');

    try {
      const { cars } = await DriveEase.api(`/api/cars?${query.toString()}`);
      resultsCount.textContent = `${cars.length} vehicle${cars.length === 1 ? '' : 's'} found`;
      if (!cars.length) {
        grid.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
      }
      grid.innerHTML = cars.map((car) => DriveEase.renderCarCard(car, savedIds)).join('');
    } catch (err) {
      grid.innerHTML = `<p class="col-span-full text-rose-500 text-sm">${DriveEase.escapeHtml(err.message)}</p>`;
    }
  }

  function resetAll() {
    searchInput.value = '';
    categorySelect.value = 'all';
    fuelSelect.value = 'all';
    transSelect.value = 'all';
    maxPriceRange.value = 15000;
    maxPriceLabel.textContent = '₹15,000';
    sortSelect.value = 'featured';
    availableCheck.checked = false;
    window.history.replaceState({}, '', '/cars');
    loadCars();
  }

  let debounceTimer = null;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(loadCars, 280);
  });

  maxPriceRange.addEventListener('input', () => {
    maxPriceLabel.textContent = DriveEase.formatINR(maxPriceRange.value);
  });
  maxPriceRange.addEventListener('change', loadCars);

  [categorySelect, fuelSelect, transSelect, sortSelect, availableCheck].forEach((el) =>
    el.addEventListener('change', loadCars)
  );

  document.getElementById('reset-filters-btn').addEventListener('click', resetAll);
  document.getElementById('empty-reset-btn').addEventListener('click', resetAll);

  loadCars();
});
