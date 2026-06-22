// ═══════════════════════════════════════════════
// NAVIGATION.JS — Sistem tab & routing halaman
// ═══════════════════════════════════════════════

// Halaman yang tersedia
const PAGES = ['dashboard', 'history', 'settings', 'about'];

// Halaman aktif saat ini
let currentPage = 'dashboard';

// ─────────────────────────────────────────────
// Pindah ke halaman tertentu
// @param page  string — 'dashboard' | 'history' | 'settings' | 'about'
// ─────────────────────────────────────────────
function navigateTo(page) {
  if (!PAGES.includes(page)) return;
  if (page === currentPage) return;  // sudah di halaman ini

  // ── Sembunyikan semua page ──
  PAGES.forEach(p => {
    document.getElementById(`page-${p}`)
      .classList.remove('active');
  });

  // ── Nonaktifkan semua nav item ──
  document.querySelectorAll('.nav-item')
    .forEach(n => n.classList.remove('active'));

  // ── Tampilkan page yang dipilih ──
  document.getElementById(`page-${page}`)
    .classList.add('active');

  // ── Aktifkan nav item yang sesuai ──
  document.querySelector(`[data-page="${page}"]`)
    .classList.add('active');

  // Simpan halaman aktif
  currentPage = page;

  // ── Aksi khusus per halaman ──
  onPageEnter(page);
}

// ─────────────────────────────────────────────
// Dipanggil setiap kali masuk ke suatu halaman
// ─────────────────────────────────────────────
function onPageEnter(page) {
  switch (page) {
    case 'history':
      // Refresh data history setiap kali dibuka
      renderHistoryPage();
      break;

    case 'settings':
      // Pastikan nilai slider sesuai CFG terbaru
      syncSettingsUI();
      break;

    case 'dashboard':
      // Tidak perlu aksi khusus
      break;

    case 'about':
      // Tidak perlu aksi khusus
      break;
  }
}