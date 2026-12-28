document.addEventListener('DOMContentLoaded', async () => {
  await DriveEase.init();

  const grid = document.getElementById('featured-cars-grid');
  try {
    const { cars } = await DriveEase.api('/api/cars?featured=1');
    if (!cars.length) {
      grid.innerHTML = '<p class="text-sm text-slate-500 col-span-full">No featured cars available right now.</p>';
      return;
    }
    grid.innerHTML = cars.slice(0, 6).map((car) => DriveEase.renderCarCard(car)).join('');
  } catch (err) {
    grid.innerHTML = `<p class="text-sm text-rose-600 col-span-full">${DriveEase.escapeHtml(err.message)}</p>`;
  }
});
