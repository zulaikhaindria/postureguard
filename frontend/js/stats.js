// ═══════════════════════════════════════════════
// STATS.JS — Update UI statistik & badge postur
// ═══════════════════════════════════════════════

// ─────────────────────────────────────────────
// Hitung skor sesi (persentase postur normal)
// ─────────────────────────────────────────────
function calcScore() {
  const total = state.goodCount + state.badCount;
  if (total === 0) return 0;
  return Math.round((state.goodCount / total) * 100);
}

// ─────────────────────────────────────────────
// Update semua elemen statistik di sidebar
// Dipanggil setiap detik dari onPoseResults()
// ─────────────────────────────────────────────
function updateStats() {
  const total = state.goodCount + state.badCount;
  const score = calcScore();

  // ── Angka hitungan ──
  document.getElementById('statGood').textContent   = state.goodCount;
  document.getElementById('statBad').textContent    = state.badCount;
  document.getElementById('statAlerts').textContent = state.alertCount;

  // ── Persentase ──
  if (total > 0) {
    const goodPct = Math.round((state.goodCount / total) * 100);
    const badPct  = Math.round((state.badCount  / total) * 100);
    document.getElementById('statGoodPct').textContent = `${goodPct}% dari total`;
    document.getElementById('statBadPct').textContent  = `${badPct}% dari total`;
  } else {
    document.getElementById('statGoodPct').textContent = '—';
    document.getElementById('statBadPct').textContent  = '—';
  }

  // ── Gauge bar ──
  updateGauge(score);

  // ── Legend pie chart ──
  document.getElementById('legendGoodVal').textContent =
    `${state.goodCount} deteksi`;
  document.getElementById('legendBadVal').textContent  =
    `${state.badCount} deteksi`;

  // ── Update chart ──
  updateCharts();

  // Cek milestone setiap update
  checkMilestoneAlerts();
}

// ─────────────────────────────────────────────
// Update gauge bar (skor postur)
// ─────────────────────────────────────────────
function updateGauge(score) {
  const fill    = document.getElementById('gaugeFill');
  const pctText = document.getElementById('gaugePercent');

  const total = state.goodCount + state.badCount;

  if (total === 0) {
    pctText.textContent = '—%';
    pctText.style.color = 'var(--text3)';
    fill.style.width    = '0%';
    return;
  }

  pctText.textContent = `${score}%`;
  fill.style.width    = `${score}%`;

  // Warna berubah sesuai skor
  if (score >= 70) {
    fill.style.background = 'var(--good)';
    pctText.style.color   = 'var(--good)';
  } else if (score >= 40) {
    fill.style.background = 'var(--warn)';
    pctText.style.color   = 'var(--warn)';
  } else {
    fill.style.background = 'var(--bad)';
    pctText.style.color   = 'var(--bad)';
  }
}

// ─────────────────────────────────────────────
// Update badge postur di atas video
// dan label postur di footer kamera
// ─────────────────────────────────────────────
function updatePostureBadge(isGood, issues) {
  const badge = document.getElementById('postureBadge');
  const label = document.getElementById('currentPostureLabel');

  if (isGood) {
    badge.className   = 'posture-badge good';
    badge.textContent = '✓ Postur Normal';
    label.textContent = '✓ Postur Normal';
    label.style.color = 'var(--good)';
  } else {
    badge.className   = 'posture-badge bad';
    badge.textContent = '⚠ Poor Posture';
    label.textContent = '⚠ Poor Posture';
    label.style.color = 'var(--bad)';
  }
}

// ─────────────────────────────────────────────
// Tambahkan entri ke history log di sidebar
// Hanya dicatat saat postur BERUBAH
// ─────────────────────────────────────────────
function addHistoryEntry(isGood) {
  const time = new Date().toLocaleTimeString('id-ID', {
    hour:   '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  state.historyLog.unshift({ isGood, time });
  if (state.historyLog.length > 50) state.historyLog.pop();

  const list = document.getElementById('historyList');
  if (!list) return;

  if (list.querySelector('.empty-state')) {
    list.innerHTML = '';
  }

  const item = document.createElement('div');
  item.className = 'history-item';
  item.innerHTML = `
    <div class="history-dot ${isGood ? 'good' : 'bad'}"></div>
    <div style="flex:1;">
      <div style="font-size:12px;color:var(--${isGood ? 'good' : 'bad'});">
        ${isGood ? '✅ Normal Posture' : '⚠️ Poor Posture'}
      </div>
    </div>
    <div class="history-time">${time}</div>
  `;

  list.prepend(item);

  while (list.children.length > 30) {
    list.removeChild(list.lastChild);
  }
}

// ─────────────────────────────────────────────
// Reset semua tampilan statistik ke awal
// Dipanggil saat resetSession()
// ─────────────────────────────────────────────
function resetStatsUI() {
  // Helper: set textContent hanya jika elemen ada
  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  const setStyle = (id, prop, val) => {
    const el = document.getElementById(id);
    if (el) el.style[prop] = val;
  };

  // Angka
  setText('statGood',     '0');
  setText('statBad',      '0');
  setText('statAlerts',   '0');
  setText('statGoodPct',  '—');
  setText('statBadPct',   '—');
  setText('statDuration', '00:00');

  // Gauge
  setText('gaugePercent',  '—%');
  setStyle('gaugePercent', 'color', 'var(--text3)');
  setStyle('gaugeFill',    'width', '0%');

  // Legend pie
  setText('legendGoodVal', '0 deteksi');
  setText('legendBadVal',  '0 deteksi');

  // History log
  const historyList = document.getElementById('historyList');
  if (historyList) {
    historyList.innerHTML =
      '<div class="empty-state">Belum ada data. Mulai deteksi terlebih dahulu.</div>';
  }

  // Reset chart
  if (typeof pieChart !== 'undefined' && pieChart) {
    pieChart.data.datasets[0].data = [1, 0];
    pieChart.update('none');
  }
  if (typeof timelineChart !== 'undefined' && timelineChart) {
    timelineChart.data.datasets[0].data = Array(CFG.TIMELINE_MAX).fill(null);
    timelineChart.update('none');
  }
}

// ─────────────────────────────────────────────
// Render halaman History (dipanggil saat
// user pindah ke tab History)
// ─────────────────────────────────────────────
async function renderHistoryPage() {
  // Tampilkan loading sementara data diambil
  document.getElementById('sessionTableBody').innerHTML = `
    <tr>
      <td colspan="7" class="empty-state">Memuat data...</td>
    </tr>
  `;

  const { sessions, summary } = await getSessions();

  // ── Summary cards ──
  document.getElementById('histTotalSessions').textContent =
    summary.total_sessions || 0;

  const totalSec = summary.total_duration || 0;
  document.getElementById('histTotalTime').textContent =
    totalSec >= 3600
      ? `${Math.floor(totalSec / 3600)}j ${Math.floor((totalSec % 3600) / 60)}m`
      : `${Math.floor(totalSec / 60)}m`;

  const best = summary.best_score ?? null;
  document.getElementById('histBestScore').textContent =
    best !== null ? `${best}%` : '—%';
  document.getElementById('histBestScore').style.color =
    best >= 70 ? 'var(--good)'
    : best >= 40 ? 'var(--warn)'
    : 'var(--bad)';

  const avg = summary.avg_score ?? null;
  document.getElementById('histAvgScore').textContent =
    avg !== null ? `${avg}%` : '—%';
  document.getElementById('histAvgScore').style.color =
    avg >= 70 ? 'var(--good)'
    : avg >= 40 ? 'var(--warn)'
    : 'var(--bad)';

  // ── Chart & tabel ──
  initTrendChart(sessions);
  renderSessionTable(sessions);
}

// ─────────────────────────────────────────────
// Render tabel daftar sesi di halaman History
// ─────────────────────────────────────────────
function renderSessionTable(sessions) {
  const tbody = document.getElementById('sessionTableBody');

  if (!sessions || sessions.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">
          Belum ada sesi tersimpan. Selesaikan sesi deteksi terlebih dahulu.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = sessions.map((s, i) => {
    // ── Pakai created_at, bukan date ──
    const date    = new Date(s.created_at);
    const dateStr = date.toLocaleDateString('id-ID', {
      day: 'numeric', month: 'short', year: 'numeric'
    });
    const timeStr = date.toLocaleTimeString('id-ID', {
      hour: '2-digit', minute: '2-digit'
    });

    // Format durasi
    const durMin = Math.floor(s.duration / 60);
    const durSec = s.duration % 60;
    const durStr = durMin > 0
      ? `${durMin}m ${durSec}s`
      : `${durSec}s`;

    // Badge class berdasarkan skor
    const badgeClass = s.score >= 70
      ? 'good'
      : s.score >= 40
        ? 'mid'
        : 'bad';

    return `
      <tr>
        <td style="color:var(--text3);">${i + 1}</td>
        <td>
          <div style="font-weight:500;">${dateStr}</div>
          <div style="font-size:11px;color:var(--text3);">${timeStr}</div>
        </td>
        <td style="font-variant-numeric:tabular-nums;">${durStr}</td>
        <td style="color:var(--good);">${s.good_count}</td>
        <td style="color:var(--bad);">${s.bad_count}</td>
        <td>
          <span class="score-badge ${badgeClass}">${s.score}%</span>
        </td>
        <td style="color:var(--text2);">${s.alert_count} alert</td>
      </tr>
    `;
  }).join('');
}

// ─────────────────────────────────────────────
// Reset sesi (hapus data sesi saat ini,
// chart dan log dikembalikan ke awal)
// ─────────────────────────────────────────────
function resetSession() {
  if (state.running) stopDetection();

  // Reset state
  state.goodCount      = 0;
  state.badCount       = 0;
  state.alertCount     = 0;
  state.currentPosture = null;
  state.consecutiveBad = 0;
  state.badStreakStart = null;
  state.lastAlertAt    = 0;
  state.timelineData   = [];
  state.historyLog     = [];
  state.sessionStart   = null;

  // ── Reset UI ──
  resetStatsUI();

  // Tombol — cek null dulu sebelum set disabled
  const btnReset  = document.getElementById('btnReset');
  const btnExport = document.getElementById('btnExport');
  const btnStop   = document.getElementById('btnStop');
  const btnStart  = document.getElementById('btnStart');

  if (btnReset)  btnReset.disabled  = true;
  if (btnExport) btnExport.disabled = true;
  if (btnStop)   btnStop.disabled   = true;
  if (btnStart)  btnStart.disabled  = false;
}