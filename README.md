# DriveEase — Premium Car Rental Booking Web App

A full-stack, modern, SEO-optimized **Car Rental Booking Web Application** built with **HTML, Tailwind CSS, vanilla JavaScript, Node.js (Express)**, and **Turso / SQLite (`@libsql/client`)**, architected for zero-friction **Vercel** deployment.

---

## Features

### Customer Experience
- **Authentication**: Register & sign in with name, email, 10-digit contact number, address, and **bcrypt**-hashed password (JWT stored in HTTP-only cookie + Bearer header).
- **Browse & Search Fleet**: Search by brand, model, city, or category. Filter by **category, fuel type, transmission, max price/day, availability**, and sort order.
- **Car Details & Booking**: Multi-image gallery, technical specs, features, live **booked-date indicators**, pickup/drop-off date picker, **Self-Drive vs Chauffeur-Driven** toggle, and server-verified automatic price calculation.
- **Discount Coupons**: Built-in promo engine supporting percent and flat discounts (`WELCOME10`, `WEEKEND500`, `LUXURY15`).
- **Customer Dashboard**: View booking history, cancel upcoming bookings, manage **Wishlist**, and download branded **PDF Booking Invoices** (`PDFKit`).
- **Car Comparison**: Compare up to 3 vehicles side by side.
- **Customer Reviews**: Read verified reviews and post star ratings.
- **WhatsApp Support**: Floating 24/7 WhatsApp concierge button configured via `WHATSAPP_NUMBER`.

### Admin Control Center (`/admin`)
- **Revenue & Booking Analytics**: KPI cards and interactive **Chart.js** visualizations (Revenue by Category & Booking Status Breakdown).
- **Fleet CRUD**: Add, edit, delete cars, manage images, daily prices, features, and toggle live availability.
- **Categories CRUD**: Create and remove vehicle categories.
- **Coupons & Discounts**: Create, pause/activate, and delete promo codes.
- **Bookings Management**: Approve/confirm, complete, reject, or cancel bookings.
- **Customers Directory**: View registered customer contact details, total bookings, and lifetime spend.

### Technical SEO & Content
- **Dynamic Meta Tags & Canonical URLs** on every page, with **server-side SEO injection** on `/cars/:slug` and `/blog/:slug`.
- **Schema.org JSON-LD** (`AutoRental`, `Product`, `AggregateRating`, `BlogPosting`).
- **Dynamic `/sitemap.xml`** and **`/robots.txt`** generated straight from the database.
- **3 SEO-Friendly Technical Blogs** with custom editorial cover imagery:
  1. *How Online Car Rental Systems Work: Architecture & Booking Flow*
  2. *Self-Drive vs Chauffeur-Driven Cars: Which Should You Choose?*
  3. *Technology Behind Modern Car Rental Platforms: Cloud, Edge & EVs*

---

## Default Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@gmail.com` | `Admin@123` |
| **Demo Customer** | `rahul@example.com` | `Customer@123` |

*(Automatically seeded on first startup.)*

---

## Built-in Coupon Codes

| Code | Offer | Min Booking |
| :--- | :--- | :--- |
| `WELCOME10` | 10% off (up to ₹2,000) | ₹1,500 |
| `WEEKEND500` | Flat ₹500 off | ₹4,000 |
| `LUXURY15` | 15% off (up to ₹4,500) | ₹10,000 |

---

## Local Development

> **Prerequisites**: Node.js `>= 18.0.0`

```bash
npm install
cp .env.example .env
npm run dev
```

Leave `TURSO_DATABASE_URL` empty in local `.env` to use a local SQLite database file (`./data/driveease.db`). Visit `http://localhost:3000`.

---

## Deploying to Vercel with Turso (Persistent SQLite)

1. **Create a Turso Database**:
   ```bash
   curl -sSfL https://get.tur.so/install.sh | sh
   turso auth login
   turso db create driveease
   turso db show driveease --url
   turso db tokens create driveease
   ```
2. **Import Project in Vercel**:
   Push this repository to GitHub/GitLab and import it in [Vercel](https://vercel.com). Vercel automatically detects `vercel.json` and `api/index.js`.
3. **Add Environment Variables in Vercel Project Settings**:
   - `TURSO_DATABASE_URL` — your `libsql://...turso.io` URL
   - `TURSO_AUTH_TOKEN` — your Turso auth token
   - `JWT_SECRET` — a strong random 64-character secret
   - `SITE_URL` — your deployed URL (e.g. `https://your-app.vercel.app`)
   - `WHATSAPP_NUMBER` — digits only with country code (e.g. `919876543210`)
   - `NODE_ENV` — `production`
4. **Deploy!** The database schema, default admin account, sample fleet, coupons, and 3 technical blogs initialize automatically on first request.

---

## Post-Launch SEO Indexing Checklist

1. Set `SITE_URL` to your final custom domain or Vercel URL.
2. Verify `https://<your-domain>/robots.txt` and `https://<your-domain>/sitemap.xml`.
3. Submit `/sitemap.xml` in **Google Search Console** and **Bing Webmaster Tools**.
4. Request indexing for `/`, `/cars`, `/blog`, and each blog article URL.
5. Run PageSpeed Insights / Rich Results Test to verify `AutoRental`, `Product`, and `BlogPosting` schema markup.

*(Note: While all technical SEO best practices are implemented for fast crawling and indexing, organic rankings depend on domain authority, competition, backlinks, and search engine algorithms—no ranking guarantees can be made.)*
