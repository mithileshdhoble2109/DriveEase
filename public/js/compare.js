document.addEventListener('DOMContentLoaded', async () => {
  await DriveEase.init();

  const addSelect = document.getElementById('add-compare-select');
  const container = document.getElementById('compare-container');

  // Populate dropdown with all cars
  try {
    const { cars } = await DriveEase.api('/api/cars');
    cars.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `${c.name} (${DriveEase.formatINR(c.price_per_day)}/d)`;
      addSelect.appendChild(opt);
    });
  } catch (_e) {
    // ignore
  }

  addSelect.addEventListener('change', () => {
    const id = Number(addSelect.value);
    if (!id) return;
    const text = addSelect.options[addSelect.selectedIndex].text.split(' (')[0];
    DriveEase.toggleCompare(id, text);
    addSelect.value = '';
    renderComparison();
  });

  document.getElementById('clear-compare-btn').addEventListener('click', () => {
    DriveEase.clearCompare();
    renderComparison();
  });

  window.removeCompare = (id, name) => {
    DriveEase.toggleCompare(id, name);
    renderComparison();
  };

  async function renderComparison() {
    const ids = DriveEase.getCompareIds();
    if (!ids.length) {
      container.innerHTML = `
        <div class="p-14 text-center">
          <p class="font-display text-xl font-bold text-slate-900 mb-2">No cars selected yet</p>
          <p class="text-sm text-slate-500 mb-6">Pick up to 3 vehicles using the dropdown above or click “Compare” on any fleet card.</p>
          <a href="/cars" class="inline-block px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition">Browse Fleet</a>
        </div>`;
      return;
    }

    const { cars } = await DriveEase.api(`/api/compare?ids=${ids.join(',')}`);
    const rows = [
      { label: 'Category', render: (c) => c.category_name },
      { label: 'Price / Day', render: (c) => `<span class="font-display font-extrabold text-emerald-600 text-base">${DriveEase.formatINR(c.price_per_day)}</span>` },
      { label: 'Year', render: (c) => c.year },
      { label: 'Fuel Type', render: (c) => c.fuel_type },
      { label: 'Transmission', render: (c) => c.transmission },
      { label: 'Seats', render: (c) => `${c.seats} Adults` },
      { label: 'Luggage', render: (c) => `${c.luggage} Bags` },
      { label: 'Efficiency / Range', render: (c) => c.mileage },
      { label: 'Location Hub', render: (c) => c.location },
      { label: 'Rating', render: (c) => (c.avg_rating ? `★ ${c.avg_rating} (${c.review_count})` : 'New') },
      { label: 'Availability', render: (c) => (c.is_available ? '<span class="text-emerald-600 font-semibold">Available</span>' : '<span class="text-rose-500 font-semibold">Unavailable</span>') },
      { label: 'Top Features', render: (c) => (c.features || []).slice(0, 4).join(', ') },
    ];

    container.innerHTML = `
      <table class="w-full min-w-[680px] text-left border-collapse">
        <thead>
          <tr class="border-b border-slate-200">
            <th class="p-5 w-44 text-xs uppercase font-bold text-slate-400">Specification</th>
            ${cars
              .map(
                (c) => `
                <th class="p-5 align-top">
                  <div class="relative rounded-xl overflow-hidden h-32 mb-3 bg-slate-900">
                    <img src="${DriveEase.escapeHtml(DriveEase.carImage(c))}" alt="${DriveEase.escapeHtml(c.name)}"
                         onerror="this.src='${DriveEase.FALLBACK_CAR_SVG}'" class="w-full h-full object-cover" />
                    <button onclick="removeCompare(${c.id}, '${DriveEase.escapeHtml(c.name).replace(/'/g, "\\'")}')"
                            class="absolute top-2 right-2 w-7 h-7 rounded-full bg-slate-950/75 text-white text-xs hover:bg-rose-600 transition">✕</button>
                  </div>
                  <a href="/cars/${DriveEase.escapeHtml(c.slug)}" class="font-display text-base font-bold text-slate-900 hover:text-emerald-600">${DriveEase.escapeHtml(c.name)}</a>
                </th>`
              )
              .join('')}
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (row) => `
              <tr class="border-b border-slate-100 hover:bg-slate-50/70">
                <td class="p-4 pl-5 text-xs font-bold text-slate-500">${row.label}</td>
                ${cars.map((c) => `<td class="p-4 text-sm text-slate-800">${row.render(c)}</td>`).join('')}
              </tr>`
            )
            .join('')}
          <tr>
            <td class="p-5"></td>
            ${cars
              .map(
                (c) => `<td class="p-5"><a href="/cars/${DriveEase.escapeHtml(c.slug)}" class="inline-block w-full text-center py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold transition">Book ${DriveEase.escapeHtml(c.brand)}</a></td>`
              )
              .join('')}
          </tr>
        </tbody>
      </table>
    `;
  }

  renderComparison();
});
