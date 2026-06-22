// ═══════════════════════════════════════════════
// SESSION.CONTROLLER.JS
// Logika simpan, ambil, dan hapus sesi postur
// ═══════════════════════════════════════════════

const db = require('../config/db');

// ═══════════════════════════════════════════════
// SIMPAN SESI BARU
// POST /api/sessions
// Header: Authorization: Bearer <token>
// Body: { duration, good_count, bad_count, score, alert_count }
// ═══════════════════════════════════════════════
async function saveSession(req, res) {
  const userId = req.user.id;
  const {
    duration,
    good_count,
    bad_count,
    score,
    alert_count,
  } = req.body;

  // ── Validasi input ──
  if (
    duration    === undefined ||
    good_count  === undefined ||
    bad_count   === undefined ||
    score       === undefined ||
    alert_count === undefined
  ) {
    return res.status(400).json({
      success: false,
      message: 'Semua field wajib diisi.',
    });
  }

  // Durasi minimal 10 detik agar sesi dianggap valid
  if (duration < 10) {
    return res.status(400).json({
      success: false,
      message: 'Durasi sesi terlalu singkat (minimal 10 detik).',
    });
  }

  // Validasi range nilai
  if (score < 0 || score > 100) {
    return res.status(400).json({
      success: false,
      message: 'Nilai score harus antara 0 dan 100.',
    });
  }

  try {
    // ── Simpan sesi ke database ──
    const [result] = await db.query(
      `INSERT INTO sessions
        (user_id, duration, good_count, bad_count, score, alert_count)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        userId,
        parseInt(duration),
        parseInt(good_count),
        parseInt(bad_count),
        parseInt(score),
        parseInt(alert_count),
      ]
    );

    // ── Ambil data sesi yang baru disimpan ──
    const [newSession] = await db.query(
      'SELECT * FROM sessions WHERE id = ?',
      [result.insertId]
    );

    console.log(
      `💾 Sesi disimpan — user: ${req.user.username}`,
      `| durasi: ${duration}s | skor: ${score}%`
    );

    return res.status(201).json({
      success:  true,
      message:  'Sesi berhasil disimpan.',
      session:  newSession[0],
    });

  } catch (err) {
    console.error('saveSession error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal menyimpan sesi.',
    });
  }
}

// ═══════════════════════════════════════════════
// AMBIL SEMUA SESI MILIK USER
// GET /api/sessions
// GET /api/sessions?limit=20&page=1
// Header: Authorization: Bearer <token>
// ═══════════════════════════════════════════════
async function getSessions(req, res) {
  const userId = req.user.id;

  // Pagination — default: 50 sesi, halaman 1
  const limit  = Math.min(parseInt(req.query.limit)  || 50, 100);
  const page   = Math.max(parseInt(req.query.page)   || 1,  1);
  const offset = (page - 1) * limit;

  try {
    // ── Ambil sesi dengan pagination ──
    const [sessions] = await db.query(
      `SELECT
        id,
        duration,
        good_count,
        bad_count,
        score,
        alert_count,
        created_at
       FROM sessions
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [userId, limit, offset]
    );

    // ── Hitung total sesi untuk info pagination ──
    const [countResult] = await db.query(
      'SELECT COUNT(*) AS total FROM sessions WHERE user_id = ?',
      [userId]
    );
    const total = countResult[0].total;

    // ── Hitung statistik ringkasan ──
    const [summary] = await db.query(
      `SELECT
        COUNT(*)                          AS total_sessions,
        COALESCE(SUM(duration), 0)        AS total_duration,
        COALESCE(MAX(score), 0)           AS best_score,
        COALESCE(MIN(score), 0)           AS worst_score,
        COALESCE(ROUND(AVG(score)), 0)    AS avg_score,
        COALESCE(SUM(alert_count), 0)     AS total_alerts
       FROM sessions
       WHERE user_id = ?`,
      [userId]
    );

    return res.status(200).json({
      success:  true,
      sessions,
      summary:  summary[0],
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });

  } catch (err) {
    console.error('getSessions error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data sesi.',
    });
  }
}

// ═══════════════════════════════════════════════
// AMBIL DETAIL SATU SESI
// GET /api/sessions/:id
// Header: Authorization: Bearer <token>
// ═══════════════════════════════════════════════
async function getSessionById(req, res) {
  const userId    = req.user.id;
  const sessionId = parseInt(req.params.id);

  if (!sessionId || isNaN(sessionId)) {
    return res.status(400).json({
      success: false,
      message: 'ID sesi tidak valid.',
    });
  }

  try {
    const [rows] = await db.query(
      `SELECT * FROM sessions
       WHERE id = ? AND user_id = ?`,
      [sessionId, userId]
    );

    // Sesi tidak ditemukan atau bukan milik user ini
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Sesi tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      session: rows[0],
    });

  } catch (err) {
    console.error('getSessionById error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data sesi.',
    });
  }
}

// ═══════════════════════════════════════════════
// HAPUS SEMUA SESI USER
// DELETE /api/sessions
// Header: Authorization: Bearer <token>
// ═══════════════════════════════════════════════
async function deleteAllSessions(req, res) {
  const userId = req.user.id;

  try {
    const [result] = await db.query(
      'DELETE FROM sessions WHERE user_id = ?',
      [userId]
    );

    console.log(
      `🗑 Sesi dihapus — user: ${req.user.username}`,
      `| jumlah: ${result.affectedRows}`
    );

    return res.status(200).json({
      success:      true,
      message:      `${result.affectedRows} sesi berhasil dihapus.`,
      deletedCount: result.affectedRows,
    });

  } catch (err) {
    console.error('deleteAllSessions error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus sesi.',
    });
  }
}

// ═══════════════════════════════════════════════
// HAPUS SATU SESI
// DELETE /api/sessions/:id
// Header: Authorization: Bearer <token>
// ═══════════════════════════════════════════════
async function deleteSession(req, res) {
  const userId    = req.user.id;
  const sessionId = parseInt(req.params.id);

  if (!sessionId || isNaN(sessionId)) {
    return res.status(400).json({
      success: false,
      message: 'ID sesi tidak valid.',
    });
  }

  try {
    // Pastikan sesi milik user yang request
    const [rows] = await db.query(
      'SELECT id FROM sessions WHERE id = ? AND user_id = ?',
      [sessionId, userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Sesi tidak ditemukan.',
      });
    }

    await db.query(
      'DELETE FROM sessions WHERE id = ?',
      [sessionId]
    );

    return res.status(200).json({
      success: true,
      message: 'Sesi berhasil dihapus.',
    });

  } catch (err) {
    console.error('deleteSession error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus sesi.',
    });
  }
}

// ═══════════════════════════════════════════════
// EXPORT DATA SESI (untuk CSV di frontend)
// GET /api/sessions/export
// Header: Authorization: Bearer <token>
// ═══════════════════════════════════════════════
async function exportSessions(req, res) {
  const userId = req.user.id;

  try {
    // Ambil semua sesi tanpa pagination untuk export
    const [sessions] = await db.query(
      `SELECT
        id,
        duration,
        good_count,
        bad_count,
        score,
        alert_count,
        created_at
       FROM sessions
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId]
    );

    return res.status(200).json({
      success:  true,
      sessions,
      username: req.user.username,
    });

  } catch (err) {
    console.error('exportSessions error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data untuk export.',
    });
  }
}

module.exports = {
  saveSession,
  getSessions,
  getSessionById,
  deleteAllSessions,
  deleteSession,
  exportSessions,
};