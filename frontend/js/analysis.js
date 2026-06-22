// ═══════════════════════════════════════════════
// ANALYSIS.JS — Deteksi postur: Normal atau Poor
// ═══════════════════════════════════════════════

// Index landmark MediaPipe yang digunakan
const LM = {
  NOSE:           0,
  LEFT_EAR:       7,
  RIGHT_EAR:      8,
  LEFT_SHOULDER:  11,
  RIGHT_SHOULDER: 12,
};

// Minimum visibility landmark agar dianggap valid
const MIN_VISIBILITY = 0.5;

// Threshold deteksi — hardcode, tidak bisa diubah user
const THRESHOLD = {
  SHOULDER_TILT:  0.05,  // selisih Y bahu kiri & kanan
  HEAD_FORWARD:   0.12,  // jarak X telinga vs bahu
  NECK_ANGLE:     20,    // sudut kemiringan kepala (derajat)
  SLOUCH:         0.15,  // jarak Y hidung vs bahu
};

// ─────────────────────────────────────────────
// FUNGSI UTAMA
//
// @param  landmarks  Array 33 titik dari MediaPipe
// @return { isGood: boolean }
//         isGood = true  → Normal Posture
//         isGood = false → Poor Posture
//         null           → landmark tidak terlihat jelas
// ─────────────────────────────────────────────
function analyzePosture(landmarks) {
  if (!landmarks || landmarks.length < 33) return null;

  // ── Ambil landmark ──
  const nose   = landmarks[LM.NOSE];
  const lEar   = landmarks[LM.LEFT_EAR];
  const rEar   = landmarks[LM.RIGHT_EAR];
  const lShldr = landmarks[LM.LEFT_SHOULDER];
  const rShldr = landmarks[LM.RIGHT_SHOULDER];

  // ── Validasi visibility ──
  const required = [nose, lEar, rEar, lShldr, rShldr];
  if (required.some(lm => lm.visibility < MIN_VISIBILITY)) return null;

  // ── Hitung midpoint bahu dan telinga ──
  const shoulderMidX = (lShldr.x + rShldr.x) / 2;
  const shoulderMidY = (lShldr.y + rShldr.y) / 2;
  const earMidX      = (lEar.x + rEar.x) / 2;
  const earMidY      = (lEar.y + rEar.y) / 2;

  // ── CEK 1: Bahu tidak sejajar ──
  const shoulderTilt = Math.abs(lShldr.y - rShldr.y);
  if (shoulderTilt > THRESHOLD.SHOULDER_TILT) {
    return { isGood: false };
  }

  // ── CEK 2: Kepala terlalu maju ──
  const headForward = Math.abs(earMidX - shoulderMidX);
  if (headForward > THRESHOLD.HEAD_FORWARD) {
    return { isGood: false };
  }

  // ── CEK 3: Kepala miring ──
  const neckAngle = Math.abs(
    Math.atan2(
      earMidX - shoulderMidX,
      -(earMidY - shoulderMidY)
    ) * (180 / Math.PI)
  );
  if (neckAngle > THRESHOLD.NECK_ANGLE) {
    return { isGood: false };
  }

  // ── CEK 4: Membungkuk ──
  const slouch = nose.y - shoulderMidY;
  if (slouch > THRESHOLD.SLOUCH) {
    return { isGood: false };
  }

  // Semua cek lulus → Normal Posture
  return { isGood: true };
}