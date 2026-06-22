// ═══════════════════════════════════════════════
// AUTH.CONTROLLER.JS
// Logika register, login, logout
// ═══════════════════════════════════════════════

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const db     = require('../config/db');

// ─────────────────────────────────────────────
// Helper: buat JWT token
// ─────────────────────────────────────────────
function generateToken(user) {
  return jwt.sign(
    {
      id:       user.id,
      username: user.username,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// ═══════════════════════════════════════════════
// REGISTER
// POST /api/auth/register
// Body: { username, password }
// ═══════════════════════════════════════════════
async function register(req, res) {
  const { username, password } = req.body;

  // ── Validasi input ──
  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: 'Username dan password wajib diisi.',
    });
  }

  if (username.trim().length < 3) {
    return res.status(400).json({
      success: false,
      message: 'Username minimal 3 karakter.',
    });
  }

  if (username.trim().length > 50) {
    return res.status(400).json({
      success: false,
      message: 'Username maksimal 50 karakter.',
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Password minimal 6 karakter.',
    });
  }

  // Hanya izinkan huruf, angka, underscore, titik
  const usernameRegex = /^[a-zA-Z0-9_.]+$/;
  if (!usernameRegex.test(username.trim())) {
    return res.status(400).json({
      success: false,
      message: 'Username hanya boleh huruf, angka, underscore, dan titik.',
    });
  }

  try {
    // ── Cek apakah username sudah dipakai ──
    const [existing] = await db.query(
      'SELECT id FROM users WHERE username = ?',
      [username.trim().toLowerCase()]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Username "${username}" sudah dipakai. Pilih username lain.`,
      });
    }

    // ── Hash password ──
    // angka 10 = salt rounds (makin tinggi makin aman tapi lambat)
    const hashedPassword = await bcrypt.hash(password, 10);

    // ── Simpan user baru ke database ──
    const [result] = await db.query(
      'INSERT INTO users (username, password) VALUES (?, ?)',
      [username.trim().toLowerCase(), hashedPassword]
    );

    const newUser = {
      id:       result.insertId,
      username: username.trim().toLowerCase(),
    };

    // ── Buat token ──
    const token = generateToken(newUser);

    console.log(`✅ User baru terdaftar: ${newUser.username}`);

    return res.status(201).json({
      success: true,
      message: 'Registrasi berhasil!',
      token,
      user: {
        id:       newUser.id,
        username: newUser.username,
      },
    });

  } catch (err) {
    console.error('Register error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal mendaftarkan akun. Coba lagi.',
    });
  }
}

// ═══════════════════════════════════════════════
// LOGIN
// POST /api/auth/login
// Body: { username, password }
// ═══════════════════════════════════════════════
async function login(req, res) {
  const { username, password } = req.body;

  // ── Validasi input ──
  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: 'Username dan password wajib diisi.',
    });
  }

  try {
    // ── Cari user di database ──
    const [rows] = await db.query(
      'SELECT id, username, password FROM users WHERE username = ?',
      [username.trim().toLowerCase()]
    );

    // User tidak ditemukan
    // Pesan sengaja dibuat sama agar tidak membocorkan
    // info apakah username ada atau tidak
    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Username atau password salah.',
      });
    }

    const user = rows[0];

    // ── Bandingkan password dengan hash ──
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Username atau password salah.',
      });
    }

    // ── Update last_login ──
    await db.query(
      'UPDATE users SET last_login = NOW() WHERE id = ?',
      [user.id]
    );

    // ── Ambil jumlah sesi user ──
    const [sessionCount] = await db.query(
      'SELECT COUNT(*) AS total FROM sessions WHERE user_id = ?',
      [user.id]
    );

    // ── Buat token ──
    const token = generateToken(user);

    console.log(`✅ Login: ${user.username}`);

    return res.status(200).json({
      success: true,
      message: 'Login berhasil!',
      token,
      user: {
        id:            user.id,
        username:      user.username,
        sessionCount:  sessionCount[0].total,
      },
    });

  } catch (err) {
    console.error('Login error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal login. Coba lagi.',
    });
  }
}

// ═══════════════════════════════════════════════
// GET PROFILE
// GET /api/auth/profile
// Header: Authorization: Bearer <token>
// ═══════════════════════════════════════════════
async function getProfile(req, res) {
  try {
    // req.user sudah diisi oleh middleware verifyToken
    const [rows] = await db.query(
      `SELECT
        u.id,
        u.username,
        u.created_at,
        u.last_login,
        COUNT(s.id)      AS session_count,
        COALESCE(ROUND(AVG(s.score)), 0) AS avg_score
       FROM users u
       LEFT JOIN sessions s ON s.user_id = u.id
       WHERE u.id = ?
       GROUP BY u.id`,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      user:    rows[0],
    });

  } catch (err) {
    console.error('getProfile error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil profil.',
    });
  }
}

// ═══════════════════════════════════════════════
// LOGOUT
// POST /api/auth/logout
// (Token dihapus di sisi frontend,
//  backend hanya konfirmasi)
// ═══════════════════════════════════════════════
async function logout(req, res) {
  // JWT stateless — tidak ada yang perlu dihapus di server
  // Frontend yang akan hapus token dari localStorage
  console.log(`👋 Logout: ${req.user?.username}`);

  return res.status(200).json({
    success: true,
    message: 'Logout berhasil.',
  });
}

module.exports = { register, login, getProfile, logout };