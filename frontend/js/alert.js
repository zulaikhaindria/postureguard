// ═══════════════════════════════════════════════
// ALERT.JS — Sistem notifikasi & peringatan postur
// ═══════════════════════════════════════════════

// ─────────────────────────────────────────────
// Tampilkan toast notification
//
// @param title   string  — judul alert
// @param msg     string  — pesan detail
// @param type    string  — 'danger' | 'warning' | 'success'
// @param duration number — berapa ms sebelum auto-dismiss (default 6000)
// ─────────────────────────────────────────────
function showAlert(title, msg, type = 'danger', duration = 6000) {
  const container = document.getElementById('alertContainer');

  // Batasi maksimal 3 toast sekaligus
  // (jika sudah 3, hapus yang paling lama)
  const existing = container.querySelectorAll('.alert-toast');
  if (existing.length >= 3) {
    dismissToast(existing[0]);
  }

  // Pilih icon berdasarkan type
  const icons = {
    danger:  '🚨',
    warning: '⚠️',
    success: '✅',
  };
  const icon = icons[type] || '🔔';

  // Buat elemen toast
  const toast = document.createElement('div');
  toast.className = `alert-toast ${type !== 'danger' ? type : ''}`;

  toast.innerHTML = `
    <div class="alert-icon">${icon}</div>
    <div class="alert-body">
      <div class="alert-title">${title}</div>
      <div class="alert-msg">${msg}</div>
    </div>
    <button class="alert-close"
      onclick="dismissToast(this.closest('.alert-toast'))"
      aria-label="Tutup notifikasi">✕</button>
  `;

  // Tambahkan ke container
  container.appendChild(toast);

  // Bunyikan suara jika diaktifkan di settings
  playSoundAlert(type);

  // Auto-dismiss setelah `duration` ms
  if (duration > 0) {
    setTimeout(() => dismissToast(toast), duration);
  }

  return toast;
}

// ─────────────────────────────────────────────
// Hilangkan satu toast dengan animasi slide out
// ─────────────────────────────────────────────
function dismissToast(toastEl) {
  if (!toastEl || !toastEl.parentElement) return;

  // Tambah class animasi keluar
  toastEl.classList.add('removing');

  // Hapus dari DOM setelah animasi selesai (250ms)
  setTimeout(() => {
    if (toastEl.parentElement) {
      toastEl.remove();
    }
  }, 280);
}

// ─────────────────────────────────────────────
// Hilangkan semua toast sekaligus
// ─────────────────────────────────────────────
function dismissAllAlerts() {
  const container = document.getElementById('alertContainer');
  container.querySelectorAll('.alert-toast').forEach(dismissToast);
}

// ─────────────────────────────────────────────
// Cek apakah perlu mengirim alert postur buruk
// Dipanggil setiap frame dari onPoseResults()
// ─────────────────────────────────────────────
function checkAndAlert(isGood) {
  const now = Date.now();

  if (isGood) {
    if (state.consecutiveBad > 0) {
      maybeSendRecoveryAlert();
    }
    state.consecutiveBad = 0;
    state.badStreakStart  = null;
    return;
  }

  if (!state.badStreakStart) state.badStreakStart = now;
  state.consecutiveBad++;

  const badSeconds = Math.floor((now - state.badStreakStart) / 1000);

  if (badSeconds < CFG.ALERT_MIN_BAD_SECONDS) return;
  if (now - state.lastAlertAt < CFG.ALERT_COOLDOWN_MS) return;

  state.lastAlertAt = now;
  state.alertCount++;
  document.getElementById('statAlerts').textContent = state.alertCount;

  // Susun pesan berdasarkan kondisi
  sendPostureAlert(badSeconds);
}

// ─────────────────────────────────────────────
// Buat & tampilkan alert postur buruk
// Pesan berbeda-beda agar tidak monoton
// ─────────────────────────────────────────────
function sendPostureAlert(badSeconds) {
  const total  = state.goodCount + state.badCount;
  const badPct = total
    ? Math.round((state.badCount / total) * 100)
    : 0;

  const messages = [
    {
      title: 'Perbaiki Postur Dudukmu! 🚨',
      msg:   `Sudah ${badSeconds} detik dalam Poor Posture. `
           + `${badPct}% sesi ini adalah poor posture.`,
    },
    {
      title: 'Duduk Tegak Yuk! 🪑',
      msg:   `Poor Posture terdeteksi selama ${badSeconds} detik. `
           + `Tarik bahu ke belakang dan tegakkan punggung.`,
    },
    {
      title: 'Peringatan Postur ⚠️',
      msg:   `Sudah ${badSeconds} detik postur kurang baik. `
           + `Istirahat dan regangkan leher sebentar.`,
    },
  ];

  const picked = messages[Math.floor(Math.random() * messages.length)];
  showAlert(picked.title, picked.msg, 'danger', 8000);
}

// ─────────────────────────────────────────────
// Alert pemulihan — saat postur membaik setelah
// cukup lama buruk (≥ 10 detik)
// ─────────────────────────────────────────────
function maybeSendRecoveryAlert() {
  if (!state.badStreakStart) return;

  const badDuration = Math.floor(
    (Date.now() - state.badStreakStart) / 1000
  );

  // Hanya tampilkan jika streak buruknya cukup signifikan
  if (badDuration < 10) return;

  showAlert(
    'Postur Membaik! ✅',
    `Bagus! Kamu sudah memperbaiki postur setelah ${badDuration} detik. Pertahankan!`,
    'success',
    4000
  );
}

// ─────────────────────────────────────────────
// Bunyikan suara alert menggunakan Web Audio API
// Tidak butuh file audio eksternal!
// ─────────────────────────────────────────────
function playSoundAlert(type) {
  // Cek apakah suara diaktifkan
  if (!CFG.SOUND_ENABLED) return;

  try {
    const audioCtx   = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode   = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    // Volume dari CFG (0–100 → 0–1)
    const volume = (CFG.SOUND_VOLUME ?? 60) / 100;

    if (type === 'danger') {
      playBeepSequence(audioCtx, oscillator, gainNode, volume, [
        { freq: 880, duration: 0.15 },
        { freq: 0,   duration: 0.05 },
        { freq: 880, duration: 0.15 },
      ]);
    } else if (type === 'warning') {
      playBeepSequence(audioCtx, oscillator, gainNode, volume, [
        { freq: 660, duration: 0.2 },
      ]);
    } else if (type === 'success') {
      playBeepSequence(audioCtx, oscillator, gainNode, volume, [
        { freq: 523, duration: 0.1 },
        { freq: 659, duration: 0.15 },
      ]);
    }

  } catch (err) {
    console.warn('Audio tidak tersedia:', err.message);
  }
}

// ─────────────────────────────────────────────
// Helper: mainkan sequence beep
// @param sequence  Array of { freq, duration }
// ─────────────────────────────────────────────
function playBeepSequence(audioCtx, oscillator, gainNode, volume, sequence) {
  oscillator.type = 'sine';

  let currentTime = audioCtx.currentTime;

  sequence.forEach(({ freq, duration }) => {
    if (freq > 0) {
      oscillator.frequency.setValueAtTime(freq, currentTime);
      gainNode.gain.setValueAtTime(volume * 0.5, currentTime);
      gainNode.gain.exponentialRampToValueAtTime(
        0.001, currentTime + duration
      );
    } else {
      gainNode.gain.setValueAtTime(0.001, currentTime);
    }
    currentTime += duration;
  });

  oscillator.start(audioCtx.currentTime);
  oscillator.stop(currentTime);
  oscillator.onended = () => audioCtx.close();
}

// ─────────────────────────────────────────────
// Alert milestone — dipanggil dari updateStats()
// Memberikan feedback positif saat capai target
// ─────────────────────────────────────────────
function checkMilestoneAlerts() {
  const total = state.goodCount + state.badCount;
  const score = calcScore();

  // Hanya cek setiap kelipatan 60 detik
  if (total === 0 || total % 60 !== 0) return;

  // Milestone: 5 menit pertama sesi
  if (total === 300) {
    showAlert(
      '5 Menit Berjalan! ⏱',
      `Skor postur kamu saat ini: ${score}%. ${
        score >= 70
          ? 'Luar biasa, pertahankan!'
          : 'Yuk tingkatkan postur dudukmu!'
      }`,
      score >= 70 ? 'success' : 'warning',
      5000
    );
    return;
  }

  // Milestone: setiap 10 menit setelahnya
  if (total > 300 && total % 600 === 0) {
    const minutes = Math.floor(total / 60);
    showAlert(
      `${minutes} Menit Sesi! 🎯`,
      `Rata-rata postur: ${score}%. ${
        score >= 80
          ? 'Postur kamu sangat baik hari ini!'
          : score >= 60
            ? 'Cukup baik, terus jaga posturmu.'
            : 'Cobalah lebih sering duduk tegak.'
      }`,
      score >= 70 ? 'success' : 'warning',
      5000
    );
  }
}

