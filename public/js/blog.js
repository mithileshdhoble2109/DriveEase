document.addEventListener('DOMContentLoaded', async () => {
  await DriveEase.init();

  const listGrid = document.getElementById('blog-list-grid');
  const postContainer = document.getElementById('post-container');

  // Blog listing page
  if (listGrid) {
    try {
      const { blogs } = await DriveEase.api('/api/blogs');
      listGrid.innerHTML = blogs
        .map(
          (b) => `
          <article class="car-card bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col">
            <a href="/blog/${DriveEase.escapeHtml(b.slug)}" class="block h-52 overflow-hidden bg-slate-900">
              <img src="${DriveEase.escapeHtml(b.cover_image)}" alt="${DriveEase.escapeHtml(b.title)}"
                   class="car-thumb w-full h-full object-cover" loading="lazy" />
            </a>
            <div class="p-6 flex-1 flex flex-col">
              <div class="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-600 mb-2">
                <span>${DriveEase.escapeHtml(b.category)}</span>
                <span class="text-slate-400">${DriveEase.escapeHtml(b.read_time)}</span>
              </div>
              <a href="/blog/${DriveEase.escapeHtml(b.slug)}" class="font-display text-xl font-bold text-slate-900 hover:text-emerald-600 transition leading-snug mb-3">
                ${DriveEase.escapeHtml(b.title)}
              </a>
              <p class="text-sm text-slate-600 leading-relaxed mb-5 flex-1">${DriveEase.escapeHtml(b.excerpt)}</p>
              <div class="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                <span class="text-slate-500 font-medium">${DriveEase.escapeHtml(b.author)}</span>
                <a href="/blog/${DriveEase.escapeHtml(b.slug)}" class="font-bold text-slate-900 hover:text-emerald-600">Read →</a>
              </div>
            </div>
          </article>`
        )
        .join('');
    } catch (err) {
      listGrid.innerHTML = `<p class="col-span-full text-rose-500 text-sm">${DriveEase.escapeHtml(err.message)}</p>`;
    }
  }

  // Single blog post reader
  if (postContainer) {
    const parts = window.location.pathname.split('/').filter(Boolean);
    const slug = parts[1];
    try {
      const { blog, related } = await DriveEase.api(`/api/blogs/${encodeURIComponent(slug)}`);
      document.title = blog.meta_title || `${blog.title} | DriveEase`;
      document.getElementById('post-breadcrumb').textContent = blog.title;

      postContainer.innerHTML = `
        <img src="${DriveEase.escapeHtml(blog.cover_image)}" alt="${DriveEase.escapeHtml(blog.title)}"
             class="w-full h-64 sm:h-[400px] object-cover bg-slate-900" />
        <div class="p-6 sm:p-10">
          <div class="flex flex-wrap items-center gap-3 text-xs font-semibold text-emerald-600 uppercase tracking-wider mb-3">
            <span>${DriveEase.escapeHtml(blog.category)}</span>
            <span class="text-slate-300">•</span>
            <span class="text-slate-500">${DriveEase.escapeHtml(blog.read_time)}</span>
            <span class="text-slate-300">•</span>
            <span class="text-slate-500">${String(blog.published_at || '').slice(0, 10)}</span>
          </div>
          <h1 class="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-4">${DriveEase.escapeHtml(blog.title)}</h1>
          <p class="text-sm text-slate-500 mb-8 pb-6 border-b border-slate-100">By <strong class="text-slate-800">${DriveEase.escapeHtml(blog.author)}</strong></p>
          <div class="blog-prose">${blog.content}</div>
        </div>
      `;

      const relEl = document.getElementById('related-posts');
      if (relEl && related) {
        relEl.innerHTML = related
          .map(
            (r) => `
            <a href="/blog/${DriveEase.escapeHtml(r.slug)}" class="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col hover:border-emerald-400 transition">
              <img src="${DriveEase.escapeHtml(r.cover_image)}" alt="${DriveEase.escapeHtml(r.title)}" class="h-40 w-full object-cover bg-slate-900" />
              <div class="p-5">
                <p class="text-[11px] font-bold uppercase text-emerald-600 mb-1">${DriveEase.escapeHtml(r.category)}</p>
                <h3 class="font-display font-bold text-slate-900 group-hover:text-emerald-600 transition">${DriveEase.escapeHtml(r.title)}</h3>
              </div>
            </a>`
          )
          .join('');
      }
    } catch (err) {
      postContainer.innerHTML = `<div class="p-12 text-center text-rose-600">${DriveEase.escapeHtml(err.message)} <a href="/blog" class="block mt-3 text-emerald-600 font-semibold">Back to Blog</a></div>`;
    }
  }
});
