const { getDb } = require('./client');

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    contact TEXT NOT NULL,
    address TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer', 'admin')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,

  `CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT DEFAULT '',
    icon TEXT DEFAULT 'car',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,

  `CREATE TABLE IF NOT EXISTS cars (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    category_id INTEGER NOT NULL,
    year INTEGER NOT NULL DEFAULT 2025,
    price_per_day REAL NOT NULL,
    fuel_type TEXT NOT NULL CHECK(fuel_type IN ('Petrol', 'Diesel', 'Electric', 'Hybrid')),
    transmission TEXT NOT NULL CHECK(transmission IN ('Automatic', 'Manual')),
    seats INTEGER NOT NULL DEFAULT 5,
    luggage INTEGER NOT NULL DEFAULT 3,
    mileage TEXT DEFAULT '18 km/l',
    location TEXT DEFAULT 'Mumbai',
    color TEXT DEFAULT 'Obsidian Black',
    description TEXT DEFAULT '',
    features TEXT DEFAULT '[]',
    images TEXT DEFAULT '[]',
    is_available INTEGER NOT NULL DEFAULT 1,
    is_featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
  )`,

  `CREATE TABLE IF NOT EXISTS coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    description TEXT DEFAULT '',
    discount_type TEXT NOT NULL CHECK(discount_type IN ('percent', 'flat')),
    discount_value REAL NOT NULL,
    min_booking_amount REAL NOT NULL DEFAULT 0,
    max_discount REAL,
    expires_at TEXT,
    usage_limit INTEGER DEFAULT 1000,
    used_count INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,

  `CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_ref TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL,
    car_id INTEGER NOT NULL,
    pickup_date TEXT NOT NULL,
    dropoff_date TEXT NOT NULL,
    pickup_location TEXT DEFAULT 'Mumbai Airport Terminal 2',
    driver_option TEXT NOT NULL DEFAULT 'self-drive' CHECK(driver_option IN ('self-drive', 'chauffeur')),
    total_days INTEGER NOT NULL,
    base_price REAL NOT NULL,
    chauffeur_fee REAL NOT NULL DEFAULT 0,
    coupon_code TEXT,
    discount_amount REAL NOT NULL DEFAULT 0,
    taxes REAL NOT NULL DEFAULT 0,
    final_price REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'confirmed', 'completed', 'cancelled', 'rejected')),
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    car_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS wishlists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    car_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, car_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS blogs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    excerpt TEXT NOT NULL,
    content TEXT NOT NULL,
    cover_image TEXT NOT NULL,
    author TEXT NOT NULL DEFAULT 'DriveEase Editorial Team',
    category TEXT NOT NULL DEFAULT 'Technology',
    read_time TEXT NOT NULL DEFAULT '6 min read',
    meta_title TEXT,
    meta_description TEXT,
    meta_keywords TEXT,
    published_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,

  `CREATE INDEX IF NOT EXISTS idx_cars_slug ON cars(slug)`,
  `CREATE INDEX IF NOT EXISTS idx_cars_category ON cars(category_id)`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_car ON bookings(car_id)`,
  `CREATE INDEX IF NOT EXISTS idx_reviews_car ON reviews(car_id)`,
  `CREATE INDEX IF NOT EXISTS idx_blogs_slug ON blogs(slug)`
];

async function initSchema() {
  const db = getDb();
  for (const statement of SCHEMA_STATEMENTS) {
    await db.execute(statement);
  }
}

module.exports = { initSchema };
