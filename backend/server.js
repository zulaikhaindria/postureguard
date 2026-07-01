// ═══════════════════════════════════════════════
// SERVER.JS — Entry point Express
// ═══════════════════════════════════════════════

require('dotenv').config();

const express = require('express');
const cors    = require('cors');
const path    = require('path');

// Import routes
const authRoutes    = require('./routes/auth.routes');
const sessionRoutes = require('./routes/session.routes');

const app  = express();
const PORT = process.env.PORT || 3000;

// ═══════════════════════════════════════════════
// MIDDLEWARE GLOBAL
// ═══════════════════════════════════════════════

// Parse JSON body dari request
app.use(express.json());

// Parse URL-encoded body (form biasa)
app.use(express.urlencoded({ extended: true }));

// CORS — izinkan frontend mengakses API
app.use(cors({
  origin: function (origin, callback) {
    // Izinkan same-origin (tidak ada origin header)
    if (!origin) return callback(null, true);

    // Izinkan semua subdomain onrender.com
    if (origin.endsWith('.onrender.com')) return callback(null, true);

    // Izinkan localhost untuk development
    if (origin.startsWith('http://localhost')) return callback(null, true);

    callback(new Error('Tidak diizinkan oleh CORS'));
  },
  credentials:    true,
  methods:        ['GET', 'POST', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Serve file frontend (HTML, CSS, JS) secara statis
// Jadi tidak perlu server terpisah untuk frontend
app.use(express.static(path.join(__dirname, '../frontend')));

// ═══════════════════════════════════════════════
// ROUTES API
// semua endpoint diawali /api/
// ═══════════════════════════════════════════════
app.use('/api/auth',     authRoutes);
app.use('/api/sessions', sessionRoutes);

// ═══════════════════════════════════════════════
// CATCH-ALL ROUTE
// Apapun selain /api/* → kembalikan index.html
// Agar navigasi SPA tetap berfungsi
// ═══════════════════════════════════════════════
app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ═══════════════════════════════════════════════
// GLOBAL ERROR HANDLER
// Tangkap error yang tidak tertangani di route
// ═══════════════════════════════════════════════
app.use((err, req, res, next) => {
  console.error('❌ Server error:', err.message);
  res.status(500).json({
    success: false,
    message: 'Terjadi kesalahan di server.',
  });
});

// ═══════════════════════════════════════════════
// JALANKAN SERVER
// ═══════════════════════════════════════════════
app.listen(PORT, () => {
  console.log('');
  console.log('🚀 PostureGuard Server berjalan!');
  console.log(`📡 URL   : http://localhost:${PORT}`);
  console.log(`⚙️  Mode  : ${process.env.NODE_ENV || 'development'}`);
  console.log('');
});