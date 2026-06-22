// ─────────────────────────────────────────────
// HYSTERESIS SMOOTHING
// Menyimpan hasil deteksi beberapa frame terakhir
// untuk menghindari flicker Normal ↔ Poor
// ─────────────────────────────────────────────
const postureHistory = [];      // simpan true/false beberapa frame terakhir
const HISTORY_SIZE    = 15;     // ~0.5 detik pada 30fps
const RATIO_GOOD       = 0.75;  // 75% frame harus "good" untuk dianggap Normal
const RATIO_BAD        = 0.25;  // 25% atau kurang baru dianggap Poor

let smoothedPosture = true;     // status yang sudah di-smoothing, default Normal

function onPoseResults(results) {
  const video  = document.getElementById('videoEl');
  const canvas = document.getElementById('canvasEl');
  const ctx    = canvas.getContext('2d');

  canvas.width  = video.videoWidth  || canvas.offsetWidth;
  canvas.height = video.videoHeight || canvas.offsetHeight;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  countFPS();

  if (!results.poseLandmarks) return;

  // Gambar skeleton
  drawPoseSkeleton(ctx, results.poseLandmarks);

  // Analisis postur (hasil mentah, masih bisa noisy)
  const analysis = analyzePosture(results.poseLandmarks);
  if (!analysis) return;

  // ── Hysteresis smoothing ──
  postureHistory.push(analysis.isGood);
  if (postureHistory.length > HISTORY_SIZE) {
    postureHistory.shift();
  }

  if (postureHistory.length < HISTORY_SIZE) return;

  const goodCount = postureHistory.filter(Boolean).length;
  const ratio     = goodCount / HISTORY_SIZE;

  if (ratio >= RATIO_GOOD) {
    smoothedPosture = true;
  } else if (ratio <= RATIO_BAD) {
    smoothedPosture = false;
  }
  // else: pertahankan status lama (zona netral)

  // ── Tampilkan overlay ──
  drawPostureOverlay(ctx, canvas, { isGood: smoothedPosture });

  // ── Catat per detik ──
  const now = Date.now();
  if (now - state.lastTimelineUpdate >= 1000) {
    state.lastTimelineUpdate = now;
    if (smoothedPosture) {
      state.goodCount++;
      state.timelineData.push(1);
    } else {
      state.badCount++;
      state.timelineData.push(0);
    }
    if (state.timelineData.length > CFG.TIMELINE_MAX) {
      state.timelineData.shift();
    }
    updateStats();
  }

  updatePostureBadge(smoothedPosture);
  checkAndAlert(smoothedPosture);

  if (state.currentPosture !== smoothedPosture) {
    state.currentPosture = smoothedPosture;
    addHistoryEntry(smoothedPosture);
  }
}

// ─────────────────────────────────────────────
// Gambar overlay teks masalah di canvas
// ─────────────────────────────────────────────
function drawPostureOverlay(ctx, canvas, analysis) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font      = 'bold 14px system-ui';

  if (analysis.isGood) {
    ctx.fillStyle = 'rgba(63, 185, 80, 0.9)';
    ctx.fillText('✓ Normal Posture', 12, 28);
  } else {
    // Background merah
    ctx.fillStyle = 'rgba(248, 81, 73, 0.2)';
    ctx.fillRect(8, 10, 160, 26);
    // Teks
    ctx.fillStyle = '#f85149';
    ctx.fillText('⚠ Poor Posture', 12, 28);
  }

  ctx.restore();
}