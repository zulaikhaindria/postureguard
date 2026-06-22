// ═══════════════════════════════════════════════
// SETTINGS.JS — Hanya pengaturan volume alert
// ═══════════════════════════════════════════════

const SOUND_STORAGE_KEY = 'pg_sound_settings';

// Default settings suara
const DEFAULT_SOUND_SETTINGS = {
  soundEnabled: true,
  volume:       60,    // 0–100
};

// ─────────────────────────────────────────────
// Load settings suara dari localStorage
// Dipanggil saat initApp()
// ─────────────────────────────────────────────
function loadSettings() {
  let saved = {};

  try {
    saved = JSON.parse(
      localStorage.getItem(SOUND_STORAGE_KEY) || '{}'
    );
  } catch {
    saved = {};
  }

  const settings = { ...DEFAULT_SOUND_SETTINGS, ...saved };

  // Terapkan ke CFG
  CFG.SOUND_ENABLED = settings.soundEnabled;
  CFG.SOUND_VOLUME  = settings.volume;

  // Sinkronkan ke UI
  syncSettingsUI(settings);
}

// ─────────────────────────────────────────────
// Sinkronkan nilai ke elemen UI
// Dipanggil saat masuk halaman Settings
// ─────────────────────────────────────────────
function syncSettingsUI(settings = null) {
  const s = settings || {
    soundEnabled: CFG.SOUND_ENABLED,
    volume:       CFG.SOUND_VOLUME,
  };

  const toggleSound = document.getElementById('setSoundEnabled');
  const sliderVolume = document.getElementById('setVolume');
  const volumeVal    = document.getElementById('setVolumeVal');

  if (toggleSound)  toggleSound.checked    = s.soundEnabled;
  if (sliderVolume) sliderVolume.value      = s.volume;
  if (volumeVal)    volumeVal.textContent   = `${s.volume}%`;
}

// ─────────────────────────────────────────────
// Simpan settings suara ke localStorage
// Dipanggil otomatis saat toggle/slider berubah
// ─────────────────────────────────────────────
function saveSoundSettings() {
  const soundEnabled = document.getElementById('setSoundEnabled')?.checked ?? true;
  const volume       = parseInt(document.getElementById('setVolume')?.value ?? 60);

  const settings = { soundEnabled, volume };

  // Simpan ke localStorage
  localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(settings));

  // Terapkan ke CFG langsung
  CFG.SOUND_ENABLED = soundEnabled;
  CFG.SOUND_VOLUME  = volume;

  // Feedback singkat
  showAlert(
    'Pengaturan Disimpan ✅',
    `Suara ${soundEnabled ? 'aktif' : 'nonaktif'}, volume ${volume}%.`,
    'success',
    2000
  );
}

// ─────────────────────────────────────────────
// Update label volume secara live saat digeser
// ─────────────────────────────────────────────
function onVolumeInput(value) {
  const el = document.getElementById('setVolumeVal');
  if (el) el.textContent = `${value}%`;
}

// ─────────────────────────────────────────────
// Test suara dengan volume saat ini
// ─────────────────────────────────────────────
function testSound() {
  playSoundAlert('danger');
}