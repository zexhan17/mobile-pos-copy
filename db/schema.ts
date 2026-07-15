// Database schema definitions for mobile POS app
// All tables needed: Users, Products, Categories, Customers, Suppliers,
// Sales, SaleItems, Purchases, PurchaseItems, Expenses,
// LedgerTransactions, StockMovements, Settings

export const CREATE_TABLES_SQL = `
-- Users table (Owner / Cashier)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  pin TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('owner', 'cashier')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Categories for products
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Products
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sku TEXT UNIQUE,
  barcode TEXT,
  category_id TEXT,
  purchase_price REAL NOT NULL DEFAULT 0,
  selling_price REAL NOT NULL DEFAULT 0,
  quantity_in_stock REAL NOT NULL DEFAULT 0,
  min_stock_level REAL NOT NULL DEFAULT 0,
  tax_percent REAL NOT NULL DEFAULT 0,
  unit_type TEXT NOT NULL DEFAULT 'pcs' CHECK(unit_type IN ('pcs', 'kg', 'liter', 'box')),
  image_uri TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

-- Customers
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  opening_balance REAL NOT NULL DEFAULT 0,
  current_balance REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Suppliers
CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  opening_balance REAL NOT NULL DEFAULT 0,
  current_balance REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Sales (invoices)
CREATE TABLE IF NOT EXISTS sales (
  id TEXT PRIMARY KEY,
  invoice_number TEXT NOT NULL UNIQUE,
  customer_id TEXT,
  user_id TEXT NOT NULL,
  subtotal REAL NOT NULL DEFAULT 0,
  discount_amount REAL NOT NULL DEFAULT 0,
  discount_percent REAL NOT NULL DEFAULT 0,
  tax_amount REAL NOT NULL DEFAULT 0,
  grand_total REAL NOT NULL DEFAULT 0,
  paid_amount REAL NOT NULL DEFAULT 0,
  change_amount REAL NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK(payment_method IN ('cash', 'card', 'bank_transfer', 'credit')),
  status TEXT NOT NULL DEFAULT 'completed' CHECK(status IN ('completed', 'cancelled', 'refunded')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (customer_id) REFERENCES customers(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Sale line items
CREATE TABLE IF NOT EXISTS sale_items (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity REAL NOT NULL,
  unit_price REAL NOT NULL,
  discount_amount REAL NOT NULL DEFAULT 0,
  tax_percent REAL NOT NULL DEFAULT 0,
  tax_amount REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL,
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Purchases
CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  reference_number TEXT,
  supplier_id TEXT,
  user_id TEXT NOT NULL,
  subtotal REAL NOT NULL DEFAULT 0,
  tax_amount REAL NOT NULL DEFAULT 0,
  grand_total REAL NOT NULL DEFAULT 0,
  paid_amount REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed' CHECK(status IN ('completed', 'pending', 'cancelled')),
  payment_status TEXT NOT NULL DEFAULT 'paid' CHECK(payment_status IN ('paid', 'unpaid', 'partial')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Purchase line items
CREATE TABLE IF NOT EXISTS purchase_items (
  id TEXT PRIMARY KEY,
  purchase_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity REAL NOT NULL,
  unit_price REAL NOT NULL,
  tax_percent REAL NOT NULL DEFAULT 0,
  tax_amount REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL,
  FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Expenses
CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL DEFAULT 'miscellaneous' CHECK(category IN ('rent', 'electricity', 'staff_salary', 'transport', 'miscellaneous')),
  amount REAL NOT NULL,
  description TEXT,
  receipt_image_uri TEXT,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Ledger transactions (for customer & supplier ledger)
CREATE TABLE IF NOT EXISTS ledger_transactions (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK(entity_type IN ('customer', 'supplier')),
  entity_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('credit', 'debit', 'payment')),
  amount REAL NOT NULL,
  balance_after REAL NOT NULL DEFAULT 0,
  reference_id TEXT,
  reference_type TEXT CHECK(reference_type IN ('sale', 'purchase', 'payment', 'adjustment')),
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Stock movements
CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('sale', 'purchase', 'adjustment', 'return')),
  quantity REAL NOT NULL,
  quantity_before REAL NOT NULL,
  quantity_after REAL NOT NULL,
  reference_id TEXT,
  reference_type TEXT,
  notes TEXT,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Cash book entries
CREATE TABLE IF NOT EXISTS cash_book (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK(type IN ('in', 'out', 'opening')),
  amount REAL NOT NULL,
  balance_after REAL NOT NULL DEFAULT 0,
  reference_type TEXT,
  reference_id TEXT,
  description TEXT,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Held (parked) orders
CREATE TABLE IF NOT EXISTS held_orders (
  id TEXT PRIMARY KEY,
  label TEXT,
  customer_id TEXT,
  customer_name TEXT,
  items_json TEXT NOT NULL,
  taxes_json TEXT NOT NULL DEFAULT '[]',
  discounts_json TEXT NOT NULL DEFAULT '[]',
  subtotal REAL NOT NULL DEFAULT 0,
  grand_total REAL NOT NULL DEFAULT 0,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Pinned / favourite products per user
CREATE TABLE IF NOT EXISTS pinned_products (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(product_id, user_id),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- App settings (key-value store)
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Reusable tax configurations
CREATE TABLE IF NOT EXISTS tax_configs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  percent REAL NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Reusable discount presets
CREATE TABLE IF NOT EXISTS discount_configs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('percent', 'fixed')),
  value REAL NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Payment records for a sale (supports partial / multiple payments)
CREATE TABLE IF NOT EXISTS sale_payment_records (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL,
  amount REAL NOT NULL,
  method TEXT NOT NULL DEFAULT 'cash' CHECK(method IN ('cash', 'card', 'bank_transfer')),
  note TEXT,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Taxes applied to a specific sale (snapshot for audit)
CREATE TABLE IF NOT EXISTS sale_taxes (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL,
  tax_config_id TEXT,
  name TEXT NOT NULL,
  percent REAL NOT NULL,
  amount REAL NOT NULL,
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
);

-- Discounts applied to a specific sale (snapshot for audit)
CREATE TABLE IF NOT EXISTS sale_discounts (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL,
  discount_config_id TEXT,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('percent', 'fixed')),
  value REAL NOT NULL,
  amount REAL NOT NULL,
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
);
`;

export const SEED_DATA_SQL = `
-- Default admin user with PIN 1234
INSERT OR IGNORE INTO users (id, name, pin, role)
VALUES ('default-owner', 'Owner', '1234', 'owner');

-- Default categories
INSERT OR IGNORE INTO categories (id, name) VALUES ('cat-general', 'General');
INSERT OR IGNORE INTO categories (id, name) VALUES ('cat-food', 'Food & Beverages');
INSERT OR IGNORE INTO categories (id, name) VALUES ('cat-electronics', 'Electronics');
INSERT OR IGNORE INTO categories (id, name) VALUES ('cat-clothing', 'Clothing');
INSERT OR IGNORE INTO categories (id, name) VALUES ('cat-household', 'Household');
INSERT OR IGNORE INTO categories (id, name) VALUES ('cat-stationery', 'Stationery');

-- Default settings
INSERT OR IGNORE INTO settings (key, value) VALUES ('shop_name', 'My Shop');
INSERT OR IGNORE INTO settings (key, value) VALUES ('shop_address', '');
INSERT OR IGNORE INTO settings (key, value) VALUES ('shop_phone', '');
INSERT OR IGNORE INTO settings (key, value) VALUES ('currency', 'PKR');
INSERT OR IGNORE INTO settings (key, value) VALUES ('tax_enabled', 'false');
INSERT OR IGNORE INTO settings (key, value) VALUES ('default_tax_percent', '0');
INSERT OR IGNORE INTO settings (key, value) VALUES ('theme_mode', 'light');
INSERT OR IGNORE INTO settings (key, value) VALUES ('invoice_counter', '1');
`;
