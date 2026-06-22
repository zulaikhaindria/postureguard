// ═══════════════════════════════════════════════
// AUTH.ROUTES.JS
// Definisi endpoint autentikasi
// ═══════════════════════════════════════════════

const express        = require('express');
const router         = express.Router();
const authController = require('../controllers/auth.controller');
const { verifyToken } = require('../middleware/auth.middleware');

// ── Public routes (tidak butuh token) ──
// POST /api/auth/register
router.post('/register', authController.register);

// POST /api/auth/login
router.post('/login', authController.login);

// ── Protected routes (butuh token) ──
// GET /api/auth/profile
router.get('/profile', verifyToken, authController.getProfile);

// POST /api/auth/logout
router.post('/logout', verifyToken, authController.logout);

module.exports = router;