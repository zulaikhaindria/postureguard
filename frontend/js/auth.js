// ═══════════════════════════════════════════════
// AUTH.JS — Login & Register via API Backend
// ═══════════════════════════════════════════════

// ─────────────────────────────────────────────
// Konstanta key localStorage
// Hanya untuk simpan token & info user,
// BUKAN data sesi (itu sudah di MySQL)
// ─────────────────────────────────────────────
const TOKEN_KEY   = 'pg_token';
const USER_KEY    = 'pg_user';

// User yang sedang login
let currentUser = null;

// ─────────────────────────────────────────────
// Helper: simpan & ambil token dari localStorage
// ─────────────────────────────────────────────
function saveToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function removeToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

// ─────────────────────────────────────────────
// Helper: header Authorization untuk fetch
// ─────────────────────────────────────────────
function authHeader() {
  const token = getToken();
  return {
    'Content-Type':  'application/json',
    'Authorization': `Bearer ${token}`,
  };
}

// ─────────────────────────────────────────────
// Cek saat halaman pertama dibuka:
// ada token tersimpan tidak?
// ─────────────────────────────────────────────
async function initAuth() {
  const token = getToken();

  if (!token) {
    // Belum login → tampilkan halaman auth
    showAuthScreen();
    return;
  }

  // Ada token → verifikasi ke backend
  try {
    const res  = await fetch('/api/auth/profile', {
      headers: authHeader(),
    });
    const data = await res.json();

    if (data.success) {
      // Token masih valid → langsung masuk
      currentUser = data.user;
      loginSuccess(data.user, false);
    } else {
      // Token tidak valid / expired → hapus & tampilkan login
      removeToken();
      showAuthScreen();
    }

  } catch (err) {
    // Server tidak bisa diakses
    console.error('initAuth error:', err.message);
    removeToken();
    showAuthScreen();
  }
}

// ─────────────────────────────────────────────
// Handle: DAFTAR akun baru
// ─────────────────────────────────────────────
async function handleRegister() {
  const username    = document.getElementById('regName').value.trim();
  const password    = document.getElementById('regPass').value.trim();
  const passConfirm = document.getElementById('regPassConfirm').value.trim();
  const errEl       = document.getElementById('registerError');
  const btnReg      = document.querySelector('#formRegister .btn-full');

  errEl.textContent = '';

  // ── Validasi client-side ──
  if (!username || !password) {
    errEl.textContent = 'Username dan password wajib diisi.';
    return;
  }
  if (username.length < 3) {
    errEl.textContent = 'Username minimal 3 karakter.';
    return;
  }
  if (password.length < 6) {
    errEl.textContent = 'Password minimal 6 karakter.';
    return;
  }
  if (password !== passConfirm) {
    errEl.textContent = 'Konfirmasi password tidak cocok.';
    return;
  }

  // ── Loading state ──
  btnReg.disabled    = true;
  btnReg.textContent = 'Mendaftar...';

  // Deklarasi data di luar try agar bisa diakses di catch
  let data = null;

  try {
    const res = await fetch('/api/auth/register', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ username, password }),
    });

    data = await res.json();

    if (data.success) {
      saveToken(data.token);
      localStorage.setItem('pg_user', JSON.stringify(data.user));
      loginSuccess(data.user, true);
    } else {
      errEl.textContent = data.message || 'Registrasi gagal.';
    }

  } catch (err) {
    console.error('handleRegister error:', err.message);
    errEl.textContent = 'Gagal terhubung ke server. Coba lagi.';

  } finally {
    btnReg.disabled    = false;
    btnReg.textContent = 'Buat Profil →';
  }
}

// ─────────────────────────────────────────────
// Handle: MASUK dengan akun yang sudah ada
// ─────────────────────────────────────────────
async function handleLogin() {
  const username = document.getElementById('loginName').value.trim();
  const password = document.getElementById('loginPass').value.trim();
  const errEl    = document.getElementById('loginError');
  const btnLogin = document.querySelector('#formLogin .btn-full');

  errEl.textContent = '';

  // ── Validasi client-side ──
  if (!username || !password) {
    errEl.textContent = 'Username dan password wajib diisi.';
    return;
  }

  // ── Loading state ──
  btnLogin.disabled    = true;
  btnLogin.textContent = 'Masuk...';

  // Deklarasi data di luar try
  let data = null;

  try {
    const res = await fetch('/api/auth/login', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ username, password }),
    });

    data = await res.json();

    if (data.success) {
      saveToken(data.token);
      localStorage.setItem('pg_user', JSON.stringify(data.user));
      loginSuccess(data.user, false);
    } else {
      errEl.textContent = data.message || 'Login gagal.';
    }

  } catch (err) {
    console.error('handleLogin error:', err.message);
    errEl.textContent = 'Gagal terhubung ke server. Coba lagi.';

  } finally {
    btnLogin.disabled    = false;
    btnLogin.textContent = 'Masuk →';
  }
}

// ─────────────────────────────────────────────
// Login berhasil → update UI & tampilkan app
// @param user       object  — data user dari server
// @param isNewUser  boolean — true jika baru daftar
// ─────────────────────────────────────────────
function loginSuccess(user, isNewUser) {
  currentUser = user;

  // Simpan info user sementara untuk dipakai app.html
  localStorage.setItem('pg_user', JSON.stringify(user));

  // Redirect ke app
  window.location.href = '/app.html';
}

// ─────────────────────────────────────────────
// Handle: KELUAR
// ─────────────────────────────────────────────
async function handleLogout() {
  // ── 1. Hentikan deteksi jika sedang berjalan ──
  if (typeof state !== 'undefined' && state.running) {
    stopDetection();
  }

  // ── 2. Beritahu server ──
  try {
    await fetch('/api/auth/logout', {
      method:  'POST',
      headers: authHeader(),
    });
  } catch (err) {
    // Tidak masalah jika gagal, tetap lanjut logout
    console.warn('Logout API gagal:', err.message);
  }

  // ── 3. Hapus token ──
  removeToken();
  currentUser = null;

  // ── 4. Tampilkan auth screen DULU ──
  // Penting: showAuthScreen() sebelum resetSession()
  // agar elemen appScreen tidak diakses setelah disembunyikan
  showAuthScreen();

  // ── 5. Reset state & UI setelah layar berganti ──
  if (typeof resetSession === 'function') {
    resetSession();
  }

  // ── 6. Reset chart jika ada ──
  if (typeof pieChart !== 'undefined' && pieChart) {
    pieChart.data.datasets[0].data = [1, 0];
    pieChart.update('none');
  }
  if (typeof timelineChart !== 'undefined' && timelineChart) {
    timelineChart.data.datasets[0].data =
      Array(CFG?.TIMELINE_MAX || 120).fill(null);
    timelineChart.update('none');
  }
}

// ─────────────────────────────────────────────
// Tampilkan / sembunyikan layar
// ─────────────────────────────────────────────
// Fungsi showAuthScreen()
function showAuthScreen() {
  window.location.href = '/auth.html';
}

// Fungsi showAppScreen()
function showAppScreen() {
  window.location.href = '/app.html';
}

// ─────────────────────────────────────────────
// Switch tab Login / Daftar
// ─────────────────────────────────────────────
function switchAuthTab(tab) {
  const isLogin = tab === 'login';

  document.getElementById('tabLogin')
    .classList.toggle('active', isLogin);
  document.getElementById('tabRegister')
    .classList.toggle('active', !isLogin);
  document.getElementById('formLogin').style.display    =
    isLogin ? 'flex' : 'none';
  document.getElementById('formRegister').style.display =
    isLogin ? 'none' : 'flex';
}

// ─────────────────────────────────────────────
// Tekan Enter di form → submit
// ─────────────────────────────────────────────
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;

  // Hanya aktif saat auth screen terlihat
  const authScreen = document.getElementById('authScreen');
  if (authScreen.style.display === 'none') return;

  const loginVisible =
    document.getElementById('formLogin').style.display !== 'none';

  if (loginVisible) handleLogin();
  else handleRegister();
});