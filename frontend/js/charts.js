// ═══════════════════════════════════════════════
// CHARTS.JS — Inisialisasi & update semua chart
// Menggunakan Chart.js v4
// ═══════════════════════════════════════════════

// Simpan instance chart agar bisa diupdate
let pieChart      = null;
let timelineChart = null;
let trendChart    = null;

// ─────────────────────────────────────────────
// Init semua chart saat app pertama dibuka
// ─────────────────────────────────────────────
function initCharts() {
  initPieChart();
  initTimelineChart();
  // trendChart diinit saat masuk halaman History
}

// ─────────────────────────────────────────────
// 1. PIE CHART — Distribusi Normal vs Poor
// ─────────────────────────────────────────────
function initPieChart() {
  const ctx = document.getElementById('pieChart').getContext('2d');

  pieChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Postur Normal', 'Poor Posture'],
      datasets: [{
        data: [1, 0],   // default: semua normal dulu
        backgroundColor: [
          'rgba(63, 185, 80, 0.85)',   // hijau
          'rgba(248, 81, 73, 0.85)',   // merah
        ],
        borderColor: [
          'rgba(63, 185, 80, 1)',
          'rgba(248, 81, 73, 1)',
        ],
        borderWidth: 2,
        hoverOffset: 6,
      }]
    },
    options: {
      responsive:          false,
      cutout:              '68%',     // ketebalan donut
      animation:           { duration: 400 },
      plugins: {
        legend: { display: false },   // kita buat legend sendiri di HTML
        tooltip: {
          callbacks: {
            // Format tooltip: "Normal: 72 deteksi (65%)"
            label: (ctx) => {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct   = total
                ? Math.round((ctx.raw / total) * 100)
                : 0;
              return ` ${ctx.label}: ${ctx.raw} deteksi (${pct}%)`;
            }
          }
        }
      }
    }
  });
}

// ─────────────────────────────────────────────
// 2. TIMELINE CHART — Postur per detik
//    Hijau = Normal, Merah = Poor
// ─────────────────────────────────────────────
function initTimelineChart() {
  const ctx = document.getElementById('timelineChart').getContext('2d');

  // Isi awal: semua null (belum ada data)
  const emptyData   = Array(CFG.TIMELINE_MAX).fill(null);
  const emptyLabels = Array(CFG.TIMELINE_MAX).fill('');

  timelineChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: emptyLabels,
      datasets: [{
        label: 'Postur',
        data:  emptyData,

        // Warna tiap bar tergantung nilai:
        // 1 = normal (hijau), 0 = poor (merah), null = transparan
        backgroundColor: (ctx) => {
          const val = ctx.raw;
          if (val === 1)    return 'rgba(63, 185, 80, 0.8)';
          if (val === 0)    return 'rgba(248, 81, 73, 0.8)';
          return 'transparent';
        },
        borderWidth:   0,
        barThickness: 'flex',
        borderRadius:  2,
      }]
    },
    options: {
      responsive:          true,
      maintainAspectRatio: false,
      animation:           false,    // matikan animasi agar tidak lag
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => {
              // Hitung waktu mundur dari sekarang
              const secsAgo = CFG.TIMELINE_MAX - items[0].dataIndex;
              return secsAgo === 0
                ? 'Sekarang'
                : `${secsAgo} detik lalu`;
            },
            label: (ctx) => {
              if (ctx.raw === 1) return ' ✅ Postur Normal';
              if (ctx.raw === 0) return ' ⚠️ Poor Posture';
              return ' — Belum ada data';
            }
          }
        }
      },
      scales: {
        x: {
          display: false,   // sembunyikan label sumbu X
        },
        y: {
          display: false,
          min: -0.2,
          max:  1.2,        // sedikit padding atas-bawah
        }
      }
    }
  });
}

// ─────────────────────────────────────────────
// 3. TREND CHART — Skor per sesi (di halaman History)
// ─────────────────────────────────────────────
function initTrendChart(sessions) {
  const ctx = document.getElementById('trendChart');
  if (!ctx) return;

  if (trendChart) {
    trendChart.destroy();
    trendChart = null;
  }

  if (!sessions || sessions.length === 0) {
    ctx.getContext('2d').clearRect(0, 0, ctx.width, ctx.height);
    return;
  }

  const recent = [...sessions].reverse().slice(-20);

  // ── Pakai created_at, bukan date ──
  const labels = recent.map((s) => {
    const d = new Date(s.created_at);
    return d.toLocaleDateString('id-ID', {
      day:   'numeric',
      month: 'short',
    });
  });

  const scores = recent.map(s => s.score);

  // Warna titik tergantung skor
  const pointColors = scores.map(score => {
    if (score >= 70) return 'rgba(63, 185, 80, 1)';
    if (score >= 40) return 'rgba(210, 153, 34, 1)';
    return 'rgba(248, 81, 73, 1)';
  });

  trendChart = new Chart(ctx.getContext('2d'), {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label:           'Skor Postur (%)',
        data:            scores,
        borderColor:     'rgba(88, 166, 255, 0.8)',
        backgroundColor: 'rgba(88, 166, 255, 0.08)',
        pointBackgroundColor: pointColors,
        pointBorderColor:     pointColors,
        pointRadius:     5,
        pointHoverRadius: 7,
        borderWidth:     2,
        tension:         0.3,   // kurva halus
        fill:            true,
      }]
    },
    options: {
      responsive:          true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const score = ctx.raw;
              const label = score >= 70
                ? '🟢 Baik'
                : score >= 40
                  ? '🟡 Cukup'
                  : '🔴 Buruk';
              return ` Skor: ${score}% — ${label}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid:  { color: 'rgba(255,255,255,0.05)' },
          ticks: { color: '#6e7681', font: { size: 11 } },
        },
        y: {
          min:  0,
          max:  100,
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: {
            color:    '#6e7681',
            font:     { size: 11 },
            callback: (val) => `${val}%`,
            stepSize: 25,
          }
        }
      }
    }
  });
}

// ─────────────────────────────────────────────
// Update pie & timeline saat ada data baru
// Dipanggil dari stats.js setiap detik
// ─────────────────────────────────────────────
function updateCharts() {
  updatePieChart();
  updateTimelineChart();
}

function updatePieChart() {
  if (!pieChart) return;

  const g = state.goodCount || 0;
  const b = state.badCount  || 0;

  // Jika belum ada data, tampilkan default agar pie tidak kosong
  pieChart.data.datasets[0].data = (g + b === 0) ? [1, 0] : [g, b];
  pieChart.update('none');  // 'none' = skip animasi untuk performa
}

function updateTimelineChart() {
  if (!timelineChart) return;

  const tl = state.timelineData;

  // Pad kiri dengan null jika data belum penuh
  const padCount = Math.max(0, CFG.TIMELINE_MAX - tl.length);
  const padded   = [
    ...Array(padCount).fill(null),
    ...tl,
  ];

  timelineChart.data.datasets[0].data = padded;
  timelineChart.update('none');
}