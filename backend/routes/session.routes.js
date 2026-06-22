// ═══════════════════════════════════════════════
// SESSION.ROUTES.JS
// Semua route butuh token (protected)
// ═══════════════════════════════════════════════

const express           = require('express');
const router            = express.Router();
const sessionController = require('../controllers/session.controller');
const { verifyToken }   = require('../middleware/auth.middleware');

// Semua route di sini wajib pakai token
// verifyToken dipasang sebagai middleware global untuk router ini
router.use(verifyToken);

// GET  /api/sessions          → ambil semua sesi + summary
router.get('/',        sessionController.getSessions);

// GET  /api/sessions/export   → ambil semua sesi untuk CSV
// ⚠️ harus di atas /:id agar tidak bentrok
router.get('/export',  sessionController.exportSessions);

// GET  /api/sessions/:id      → ambil detail satu sesi
router.get('/:id',     sessionController.getSessionById);

// POST /api/sessions          → simpan sesi baru
router.post('/',       sessionController.saveSession);

// DELETE /api/sessions        → hapus semua sesi user
router.delete('/',     sessionController.deleteAllSessions);

// DELETE /api/sessions/:id    → hapus satu sesi
router.delete('/:id',  sessionController.deleteSession);

module.exports = router;