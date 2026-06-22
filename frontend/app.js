document.addEventListener('DOMContentLoaded', () => {
  initAuth();
});

async function initAuth() {
  const token = localStorage.getItem('pg_token');

  // Tidak ada token → paksa ke login
  if (!token) {
    window.location.href = '/auth.html';
    return;
  }

  try {
    // Verifikasi token ke backend
    const res  = await fetch('/api/auth/profile', {
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${token}`,
      },
    });
    const data = await res.json();

    if (data.success) {
      // Token valid → set currentUser & jalankan app
      currentUser = data.user;
      initApp(data.user);
    } else {
      // Token expired/invalid
      localStorage.removeItem('pg_token');
      localStorage.removeItem('pg_user');
      window.location.href = '/auth.html';
    }

  } catch (err) {
    console.error('initAuth error:', err.message);
    // Jika server tidak bisa diakses, coba pakai data lokal
    const savedUser = JSON.parse(
      localStorage.getItem('pg_user') || 'null'
    );
    if (savedUser) {
      currentUser = savedUser;
      initApp(savedUser);
    } else {
      window.location.href = '/auth.html';
    }
  }
}

// Dipanggil oleh auth.js setelah login berhasil
function initApp(user) {
  // Update header dengan info user
  const displayName = user.username || user.displayName || '?';
  document.getElementById('userAvatar').textContent =
    displayName[0].toUpperCase();
  document.getElementById('userName').textContent =
    displayName;
  document.getElementById('userMeta').textContent =
    `${user.session_count ?? user.sessionCount ?? 0} sesi tercatat`;
  
  initCharts();
  loadSettings();
  navigateTo('dashboard');
  setupEventListeners();
}

// ─────────────────────────────────────────────
// Pasang semua event listener
// ─────────────────────────────────────────────
function setupEventListeners() {

  // Tombol kamera
  document.getElementById('btnStart')
    .addEventListener('click', startDetection);
  document.getElementById('btnStop')
    .addEventListener('click', stopDetection);

  // Tombol reset & export
  document.getElementById('btnReset')
    .addEventListener('click', resetSession);
  document.getElementById('btnExport')
    .addEventListener('click', exportData);

  // Hapus sesi di halaman History
  const btnClearHistory = document.getElementById('btnClearHistory');
  if (btnClearHistory) {
    btnClearHistory.addEventListener('click', clearAllSessions);
  }

  // Tombol simpan settings
  const btnSaveSettings = document.getElementById('btnSaveSettings');
  if (btnSaveSettings) {
    btnSaveSettings.addEventListener('click', saveSettings);
  }

}

function navigateTo(page) {
  // Sembunyikan semua page
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  // Nonaktifkan semua nav item
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  // Tampilkan page yang dipilih
  document.getElementById(`page-${page}`).classList.add('active');
  // Aktifkan nav item yang sesuai
  document.querySelector(`[data-page="${page}"]`).classList.add('active');

  // Refresh data saat masuk halaman history
  if (page === 'history') renderHistoryPage();
}

// ═══════════════════════════════════════════
// KONFIGURASI
// Semua angka yang bisa diubah dari Settings
// ═══════════════════════════════════════════
const CFG = {
  // Deteksi postur
  SHOULDER_TILT_THRESH: 0.05,  // perbedaan tinggi bahu (0–1, normalized)
  HEAD_FORWARD_THRESH:  0.08,  // kepala maju dari bahu
  NECK_ANGLE_THRESH:    20,    // sudut kemiringan leher (derajat)
  SLOUCH_THRESH:        0.15,  // batas membungkuk

  // Alert timing
  ALERT_MIN_BAD_SECONDS: 5,
  ALERT_COOLDOWN_MS:     30000,
  TIMELINE_MAX:          120,

  // Suara — dikelola oleh settings.js
  SOUND_ENABLED: true,
  SOUND_VOLUME:  60,

  // Model
  MODEL_COMPLEXITY: 1,         // 0=ringan, 1=sedang, 2=berat

  // Timeline
  TIMELINE_MAX: 120,           // max data points (1 per detik = 2 menit)
};

// ═══════════════════════════════════════════
// STATE — semua data sesi disimpan di sini
// ═══════════════════════════════════════════
const state = {
  // Status aplikasi
  running:      false,
  sessionStart: null,

  // Hitungan postur
  goodCount:  0,
  badCount:   0,
  alertCount: 0,

  // Tracking postur saat ini
  currentPosture:    null,   // true = good, false = bad
  lastPostureResult: null,
  samePostureCount:  0,      // frame counter untuk smoothing

  // Alert tracking
  consecutiveBad: 0,
  badStreakStart:  null,
  lastAlertAt:    0,

  // Data chart
  timelineData: [],   // array of 1 (good) atau 0 (bad), 1 per detik
  historyLog:   [],   // array of {isGood, issues, time}

  // Interval/timer
  timerInterval:    null,
  lastTimelineUpdate: 0,

  // FPS counter
  fpsFrames: 0,
  fpsLast:   performance.now(),
};

// Jumlah frame berturut-turut sebelum postur dianggap berubah
// (mencegah flicker jika deteksi sesaat tidak akurat)
const POSTURE_CONFIRM_FRAMES = 3;

// ═══════════════════════════════════════════
// VARIABEL MEDIAPIPE
// ═══════════════════════════════════════════
let pose   = null;   // instance MediaPipe Pose
let camera = null;   // instance Camera Utils

// ─────────────────────────────────────────
// Fungsi: buat dan konfigurasi MediaPipe Pose
// ─────────────────────────────────────────
function initPose() {
  pose = new Pose({
    // Beritahu MediaPipe di mana file WASM & model-nya
    // (diambil dari CDN agar tidak perlu download manual)
    locateFile: (file) =>
      `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`
  });

  pose.setOptions({
    modelComplexity:       CFG.MODEL_COMPLEXITY,
    smoothLandmarks:       true,   // halus, tidak goyang-goyang
    enableSegmentation:    false,  // tidak butuh background removal
    smoothSegmentation:    false,
    minDetectionConfidence: 0.5,   // confidence awal mendeteksi orang
    minTrackingConfidence:  0.5,   // confidence untuk tracking lanjutan
  });

  // Daftarkan callback — dipanggil setiap frame selesai diproses
  pose.onResults(onPoseResults);
}

// ─────────────────────────────────────────
// Fungsi: mulai sesi deteksi
// Dipanggil saat user klik "Mulai Deteksi"
// ─────────────────────────────────────────
async function startDetection() {
  const btnStart   = document.getElementById('btnStart');
  const btnStop    = document.getElementById('btnStop');
  const placeholder = document.getElementById('placeholder');
  const phIcon     = document.getElementById('placeholderIcon');
  const phText     = document.getElementById('placeholderText');
  const spinner    = document.getElementById('loadingSpinner');
  const video      = document.getElementById('videoEl');

  // Nonaktifkan tombol agar tidak diklik dua kali
  btnStart.disabled = true;

  // Tampilkan loading state
  phIcon.style.display    = 'none';
  spinner.style.display   = 'block';
  phText.textContent      = 'Memuat model MediaPipe Pose...';

  try {
    // ── STEP 1: Inisialisasi MediaPipe ──
    initPose();

    // ── STEP 2: Minta izin kamera ──
    phText.textContent = 'Meminta izin akses kamera...';

    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width:      { ideal: 1280 },
        height:     { ideal: 720  },
        facingMode: 'user',          // kamera depan (selfie)
        frameRate:  { ideal: 30 },
      },
      audio: false,
    });

    // Hubungkan stream ke elemen <video>
    video.srcObject = stream;

    // Tunggu metadata video siap (baru tahu ukuran frame-nya)
    await new Promise((resolve) => {
      video.onloadedmetadata = resolve;
    });

    // Tampilkan video
    video.classList.add('visible');
    placeholder.style.display = 'none';

    // ── STEP 3: Jalankan Camera Utils ──
    // Camera Utils otomatis ambil frame dari video
    // dan kirim ke pose.send() di setiap frame
    camera = new Camera(video, {
      onFrame: async () => {
        // Ini dipanggil ~30x per detik
        await pose.send({ image: video });
      },
      width:  1280,
      height: 720,
    });

    await camera.start();

    // ── STEP 4: Update state & UI ──
    state.running      = true;
    state.sessionStart = Date.now();
    state.lastTimelineUpdate = Date.now();

    startSessionTimer();
    updateHeaderStatus(true);

    btnStart.disabled = true;
    btnStop.disabled  = false;

    showAlert('Deteksi Dimulai ✅',
      'PostureGuard aktif. Duduklah tegak di depan kamera.', 'success');

  } catch (err) {
    // ── Error handling ──
    console.error('startDetection error:', err);

    phIcon.style.display  = 'block';
    phIcon.textContent    = '❌';
    spinner.style.display = 'none';
    btnStart.disabled     = false;

    // Pesan error yang informatif
    if (err.name === 'NotAllowedError') {
      phText.textContent =
        'Akses kamera ditolak. Izinkan akses kamera di browser lalu coba lagi.';
    } else if (err.name === 'NotFoundError') {
      phText.textContent =
        'Kamera tidak ditemukan. Pastikan perangkat memiliki webcam.';
    } else {
      phText.textContent = `Gagal memulai: ${err.message}`;
    }

    showAlert('Gagal Memulai', phText.textContent, 'danger');
  }
}

// ─────────────────────────────────────────
// Fungsi: hentikan sesi deteksi
// ─────────────────────────────────────────
function stopDetection() {
  // Hentikan Camera Utils (stop loop frame)
  if (camera) {
    camera.stop();
    camera = null;
  }

  // Tutup MediaPipe Pose (bebaskan memory)
  if (pose) {
    pose.close();
    pose = null;
  }

  // Matikan stream kamera (lampu kamera mati)
  const video = document.getElementById('videoEl');
  if (video.srcObject) {
    video.srcObject.getTracks().forEach(track => track.stop());
    video.srcObject = null;
  }
  video.classList.remove('visible');

  // Hentikan timer
  stopSessionTimer();

  // Simpan sesi ke localStorage
  saveCurrentSession();

  // Reset state
  state.running       = false;
  state.currentPosture = null;

  // Update UI
  updateHeaderStatus(false);
  document.getElementById('btnStart').disabled = false;
  document.getElementById('btnStop').disabled  = true;
  document.getElementById('postureBadge').className = 'posture-badge';
  document.getElementById('currentPostureLabel').textContent = '—';
  document.getElementById('currentPostureLabel').style.color = '';

  // Kembalikan placeholder
  const placeholder = document.getElementById('placeholder');
  const phIcon      = document.getElementById('placeholderIcon');
  const phText      = document.getElementById('placeholderText');
  const spinner     = document.getElementById('loadingSpinner');

  placeholder.style.display = 'flex';
  phIcon.style.display      = 'block';
  phIcon.textContent        = '✅';
  spinner.style.display     = 'none';
  phText.textContent        =
    `Sesi selesai! Skor postur: ${calcScore()}%. Data tersimpan.`;

  showAlert('Sesi Selesai',
    `Skor postur kamu: ${calcScore()}%. Cek halaman History untuk detail.`,
    'success');
}

// ─────────────────────────────────────────
// Callback: dipanggil MediaPipe setiap frame
// results.poseLandmarks = array 33 titik tubuh
// ─────────────────────────────────────────
function onPoseResults(results) {
  const video  = document.getElementById('videoEl');
  const canvas = document.getElementById('canvasEl');
  const ctx    = canvas.getContext('2d');

  // Samakan ukuran canvas dengan video
  // (penting! kalau beda, skeleton akan meleset)
  canvas.width  = video.videoWidth  || canvas.offsetWidth;
  canvas.height = video.videoHeight || canvas.offsetHeight;

  // Bersihkan frame sebelumnya
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Hitung FPS
  countFPS();

  // Jika tidak ada orang terdeteksi, skip
  if (!results.poseLandmarks) return;

  // ── Gambar skeleton pose di canvas ──
  drawPoseSkeleton(ctx, results.poseLandmarks, canvas);

  // ── Analisis postur ──
  // (fungsi analyzePosture() akan kita buat di bagian selanjutnya)
  const analysis = analyzePosture(results.poseLandmarks);
  if (!analysis) return;  // landmark tidak cukup terlihat

  // ── Smoothing: konfirmasi postur setelah N frame ──
  // Mencegah badge berkedip-kedip karena deteksi sesaat tidak akurat
  if (state.lastPostureResult === analysis.isGood) {
    state.samePostureCount++;
  } else {
    state.samePostureCount   = 0;
    state.lastPostureResult  = analysis.isGood;
  }

  // Baru update UI & data setelah postur terkonfirmasi
  if (state.samePostureCount < POSTURE_CONFIRM_FRAMES) return;

  const isGood = analysis.isGood;

  // ── Catat data per detik ──
  const now = Date.now();
  if (now - state.lastTimelineUpdate >= 1000) {
    state.lastTimelineUpdate = now;

    if (isGood) {
      state.goodCount++;
      state.timelineData.push(1);  // 1 = good
    } else {
      state.badCount++;
      state.timelineData.push(0);  // 0 = bad
    }

    // Jaga panjang array timeline
    if (state.timelineData.length > CFG.TIMELINE_MAX) {
      state.timelineData.shift();
    }

    updateStats();
  }

  // ── Update badge & label ──
  updatePostureBadge(isGood, analysis.issues);

  // ── Cek & kirim alert jika perlu ──
  checkAndAlert(isGood);

  // ── Catat ke history log jika postur berubah ──
  if (state.currentPosture !== isGood) {
    state.currentPosture = isGood;
    addHistoryEntry(isGood, analysis.issues);
  }
}

// ─────────────────────────────────────────
// Fungsi: gambar skeleton pose di atas video
// Menggunakan helper dari @mediapipe/drawing_utils
// ─────────────────────────────────────────
function drawPoseSkeleton(ctx, landmarks, canvas) {
  ctx.save();

  // Gambar garis koneksi antar landmark
  // POSE_CONNECTIONS adalah array pasangan index yang sudah
  // didefinisikan oleh MediaPipe (mis: [11,13] = bahu kiri ke siku kiri)
  drawConnectors(ctx, landmarks, POSE_CONNECTIONS, {
    color:     'rgba(88, 166, 255, 0.6)',  // biru semi-transparan
    lineWidth: 2,
  });

  // Gambar titik-titik landmark
  drawLandmarks(ctx, landmarks, {
    color:     'rgba(88, 166, 255, 1)',    // biru solid
    fillColor: 'rgba(13, 17, 23, 0.8)',   // fill gelap agar terlihat
    lineWidth: 1,
    radius:    4,
  });

  ctx.restore();
}

// ─────────────────────────────────────────
// Fungsi: hitung & tampilkan FPS
// ─────────────────────────────────────────
function countFPS() {
  state.fpsFrames++;
  const now = performance.now();

  // Update setiap 1 detik
  if (now - state.fpsLast >= 1000) {
    document.getElementById('fpsDisplay').textContent =
      `${state.fpsFrames} FPS`;
    state.fpsFrames = 0;
    state.fpsLast   = now;
  }
}

// ─────────────────────────────────────────
// Fungsi: jalankan timer sesi
// ─────────────────────────────────────────
function startSessionTimer() {
  const timerEl    = document.getElementById('sessionTimer');
  const durationEl = document.getElementById('statDuration');

  timerEl.classList.add('visible');

  state.timerInterval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - state.sessionStart) / 1000);

    // Format jam:menit:detik
    const h = String(Math.floor(elapsed / 3600)).padStart(2, '0');
    const m = String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0');
    const s = String(elapsed % 60).padStart(2, '0');

    timerEl.textContent    = `${h}:${m}:${s}`;
    durationEl.textContent = `${m}:${s}`;
  }, 1000);
}

function stopSessionTimer() {
  clearInterval(state.timerInterval);
  state.timerInterval = null;
  document.getElementById('sessionTimer').classList.remove('visible');
}

// ─────────────────────────────────────────
// Fungsi: update dot status di header
// ─────────────────────────────────────────
function updateHeaderStatus(isActive) {
  const dot  = document.getElementById('statusDot');
  const text = document.getElementById('statusText');

  if (isActive) {
    dot.classList.add('active');
    text.textContent = 'Mendeteksi postur...';
  } else {
    dot.classList.remove('active');
    text.textContent = 'Kamera tidak aktif';
  }
}

// ─────────────────────────────────────────
// Inisialisasi saat halaman pertama dibuka
// ─────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Pasang event listener tombol
  document.getElementById('btnStart').addEventListener('click', startDetection);
  document.getElementById('btnStop').addEventListener('click', stopDetection);
  document.getElementById('btnReset').addEventListener('click', resetSession);
  document.getElementById('btnExport').addEventListener('click', exportData);

  // Inisialisasi chart
  initCharts();

  // Load riwayat sesi dari localStorage
  renderSessionSummary();
  renderHistoryPage();

  // Load pengaturan tersimpan
  loadSettings();

  // Navigasi ke dashboard secara default
  navigateTo('dashboard');
});