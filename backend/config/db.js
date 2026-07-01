// ═══════════════════════════════════════════════
// DB.JS — Koneksi ke MySQL menggunakan mysql2
// Memakai connection pool agar efisien:
// tidak buat koneksi baru setiap ada request
// ═══════════════════════════════════════════════

const mysql = require('mysql2/promise');
require('dotenv').config();

// Buat pool koneksi
const pool = mysql.createPool({
  host:     process.env.DB_HOST,
  port:     process.env.DB_PORT || 3306,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,

  // Maksimal 10 koneksi berjalan bersamaan
  connectionLimit:    10,

  // Otomatis reconnect jika koneksi putus
  waitForConnections: true,
  queueLimit:         0,

  // SSL diperlukan untuk koneksi ke database cloud
  ssl: process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: false }
    : undefined,
});

// ─────────────────────────────────────────────
// Test koneksi saat server pertama kali jalan
// ─────────────────────────────────────────────
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ MySQL terhubung:', process.env.DB_NAME);
    connection.release();
  } catch (err) {
    // ✅ Ganti process.exit dengan warning saja
    // Server tetap jalan, error akan muncul saat ada request
    console.error('⚠️  Peringatan koneksi MySQL:', err.message);
    console.error('    Server tetap jalan, cek env variables di Render.');
  }
}

testConnection();

module.exports = pool;