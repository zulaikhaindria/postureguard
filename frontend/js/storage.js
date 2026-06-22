// ═══════════════════════════════════════════════
// STORAGE.JS — Komunikasi dengan API backend
// Semua data sesi disimpan di MySQL via API
// ═══════════════════════════════════════════════

// ─────────────────────────────────────────────
// Helper: fetch dengan token otomatis
// Wrapper agar tidak perlu tulis header
// Authorization setiap kali fetch
// ─────────────────────────────────────────────
async function apiFetch(endpoint, options = {}) {
  const defaultOptions = {
    headers: authHeader(),
    ...options,
  };

  // Jika ada body, pastikan Content-Type sudah ada
  if (options.body) {
    defaultOptions.headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(endpoint, defaultOptions);

  // Jika 401 → token expired → paksa logout
  if (res.status === 401) {
    removeToken();
    currentUser = null;
    showAuthScreen();
    throw new Error('Sesi berakhir. Silakan login kembali.');
  }

  return res.json();
}

// ─────────────────────────────────────────────
// Simpan sesi yang baru selesai ke database
// Dipanggil dari stopDetection() di camera.js
// ─────────────────────────────────────────────
async function saveCurrentSession() {
  if (!currentUser || !state.sessionStart) return;

  const duration = Math.floor((Date.now() - state.sessionStart) / 1000);

  // Minimal 10 detik baru disimpan
  if (duration < 10) {
    console.log('Sesi terlalu singkat, tidak disimpan.');
    return;
  }

  try {
    const data = await apiFetch('/api/sessions', {
      method: 'POST',
      body:   JSON.stringify({
        duration,
        good_count:  state.goodCount,
        bad_count:   state.badCount,
        score:       calcScore(),
        alert_count: state.alertCount,
      }),
    });

    if (data.success) {
      console.log('💾 Sesi tersimpan ke database.');

      // Update jumlah sesi di header
      const currentCount = parseInt(
        document.getElementById('userMeta')
          .textContent
          .replace(/\D/g, '')
      ) || 0;

      document.getElementById('userMeta').textContent =
        `${currentCount + 1} sesi tercatat`;

    } else {
      console.error('Gagal simpan sesi:', data.message);
    }

  } catch (err) {
    console.error('saveCurrentSession error:', err.message);
    showAlert(
      'Gagal Menyimpan Sesi',
      'Data sesi tidak tersimpan. Periksa koneksi internet.',
      'danger'
    );
  }
}

// ─────────────────────────────────────────────
// Ambil semua sesi dari database
// Dipakai di halaman History
// ─────────────────────────────────────────────
async function getSessions() {
  try {
    const data = await apiFetch('/api/sessions');

    if (data.success) {
      return {
        sessions: data.sessions || [],
        summary:  data.summary  || {},
      };
    }

    return { sessions: [], summary: {} };

  } catch (err) {
    console.error('getSessions error:', err.message);
    return { sessions: [], summary: {} };
  }
}

// ─────────────────────────────────────────────
// Hapus semua sesi user
// ─────────────────────────────────────────────
async function clearAllSessions() {
  const confirmed = confirm(
    'Hapus semua riwayat sesi?\nTindakan ini tidak dapat dibatalkan.'
  );
  if (!confirmed) return;

  try {
    const data = await apiFetch('/api/sessions', {
      method: 'DELETE',
    });

    if (data.success) {
      showAlert(
        'Riwayat Dihapus 🗑',
        data.message,
        'warning',
        3000
      );

      // Update header
      document.getElementById('userMeta').textContent =
        '0 sesi tercatat';

      // Refresh halaman history
      renderHistoryPage();

    } else {
      showAlert('Gagal', data.message, 'danger');
    }

  } catch (err) {
    console.error('clearAllSessions error:', err.message);
    showAlert('Gagal', 'Gagal menghapus sesi.', 'danger');
  }
}

// ─────────────────────────────────────────────
// Export semua sesi ke CSV
// Ambil data dari API lalu generate file di client
// ─────────────────────────────────────────────
async function exportData() {
  try {
    const data = await apiFetch('/api/sessions/export');

    if (!data.success || !data.sessions.length) {
      showAlert(
        'Tidak Ada Data',
        'Selesaikan minimal 1 sesi deteksi terlebih dahulu.',
        'warning'
      );
      return;
    }

    const sessions = data.sessions;
    const username = data.username || currentUser?.username || 'user';

    // ── Bangun konten CSV ──
    const rows = [];

    // Header kolom
    rows.push([
      'No',
      'Tanggal',
      'Waktu',
      'Durasi (detik)',
      'Durasi (menit)',
      'Postur Normal (detik)',
      'Poor Posture (detik)',
      'Skor (%)',
      'Kategori',
      'Jumlah Alert',
    ].join(','));

    // Baris data
    sessions.forEach((s, i) => {
      const date     = new Date(s.created_at);
      const dateStr  = date.toLocaleDateString('id-ID');
      const timeStr  = date.toLocaleTimeString('id-ID');
      const durMin   = (s.duration / 60).toFixed(1);
      const category = s.score >= 70
        ? 'Baik'
        : s.score >= 40
          ? 'Cukup'
          : 'Buruk';

      rows.push([
        i + 1,
        dateStr,
        timeStr,
        s.duration,
        durMin,
        s.good_count,
        s.bad_count,
        s.score,
        category,
        s.alert_count,
      ].join(','));
    });

    // Baris ringkasan
    rows.push('');
    rows.push('RINGKASAN');
    rows.push(`Total Sesi,${sessions.length}`);
    rows.push(`Total Durasi (menit),${
      (sessions.reduce((a, s) => a + s.duration, 0) / 60).toFixed(1)
    }`);
    rows.push(`Rata-rata Skor (%),${
      Math.round(sessions.reduce((a, s) => a + s.score, 0) / sessions.length)
    }`);
    rows.push(`Skor Terbaik (%),${Math.max(...sessions.map(s => s.score))}`);
    rows.push(`Diekspor pada,${new Date().toLocaleString('id-ID')}`);
    rows.push(`Nama Pengguna,${username}`);

    // ── Download file ──
    const csvContent = rows.join('\n');
    const blob = new Blob(
      ['\uFEFF' + csvContent],
      { type: 'text/csv;charset=utf-8;' }
    );
    const url      = URL.createObjectURL(blob);
    const link     = document.createElement('a');
    const filename = `postureguard_${username}_${
      new Date().toISOString().slice(0, 10)
    }.csv`;

    link.href     = url;
    link.download = filename;
    link.click();

    URL.revokeObjectURL(url);

    showAlert(
      'Export Berhasil ⬇️',
      `File "${filename}" berhasil diunduh.`,
      'success',
      4000
    );

  } catch (err) {
    console.error('exportData error:', err.message);
    showAlert('Gagal Export', 'Gagal mengambil data dari server.', 'danger');
  }
}