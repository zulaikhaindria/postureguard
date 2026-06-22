// ═══════════════════════════════════════════════
// AUTH.MIDDLEWARE.JS
// Verifikasi JWT token di setiap request
// yang butuh autentikasi
// ═══════════════════════════════════════════════

const jwt = require('jsonwebtoken');

function verifyToken(req, res, next) {
  // Ambil token dari header Authorization
  // Format: "Authorization: Bearer <token>"
  const authHeader = req.headers['authorization'];
  const token      = authHeader && authHeader.split(' ')[1];

  // Tidak ada token → tolak request
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Akses ditolak. Token tidak ditemukan.',
    });
  }

  try {
    // Verifikasi token dengan secret key
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Simpan data user ke req agar bisa dipakai controller
    req.user = decoded;

    // Lanjut ke handler berikutnya
    next();

  } catch (err) {
    // Token expired atau tidak valid
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Sesi telah berakhir. Silakan login kembali.',
      });
    }

    return res.status(403).json({
      success: false,
      message: 'Token tidak valid.',
    });
  }
}

module.exports = { verifyToken };