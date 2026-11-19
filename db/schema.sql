-- Sanskruti Attendance – D1 (SQLite) schema. Run: npm run db:init
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  pass_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, note TEXT);
CREATE TABLE IF NOT EXISTS staff (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL, designation TEXT, wing TEXT DEFAULT 'Scholars',
  doj TEXT, phone TEXT, active INTEGER DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS months (key TEXT PRIMARY KEY, school_days INTEGER, locked INTEGER DEFAULT 0, note TEXT);
CREATE TABLE IF NOT EXISTS holidays (date TEXT PRIMARY KEY, occasion TEXT);
-- Daily marks: P L HD BL AA
CREATE TABLE IF NOT EXISTS attendance (
  staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE, date TEXT NOT NULL, code TEXT NOT NULL,
  marked_by TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (staff_id, date));
CREATE INDEX IF NOT EXISTS idx_att_date ON attendance(date);
-- Month totals for history months (Apr-Oct) where only counts exist
CREATE TABLE IF NOT EXISTS monthly_manual (
  staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE, month TEXT NOT NULL,
  leaves REAL DEFAULT 0, bl INTEGER DEFAULT 0, hd INTEGER DEFAULT 0, aa INTEGER DEFAULT 0,
  remarks TEXT, submitted_actual REAL, PRIMARY KEY (staff_id, month));
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT DEFAULT CURRENT_TIMESTAMP, user TEXT, action TEXT, detail TEXT);
