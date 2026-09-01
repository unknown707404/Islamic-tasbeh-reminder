/* ============================================
   OFFSCREEN DOCUMENT - Audio Playback Only
   MV3 compliant: uses ONLY chrome.runtime API
   All storage access happens in background.js
   ============================================ */

const player = document.getElementById('player');

// Which sound category is currently loaded — reported back so the popup's
// player-bar volume slider can target the right per-type volume.
let currentAudioType = null;

// Unlock audio context immediately
try {
  const ctx = new AudioContext();
  ctx.resume();
} catch (e) {}

// ─── Audio Map ───
const DHIKR_AUDIO = {
  'SubhanAllah':                        'audio/subhanallah.mp3',
  'Alhamdulillah':                      'audio/Alhamdulillah.mp3',
  'Allahu Akbar':                       'audio/AllahuAkbar.mp3',
  'Astaghfirullah':                     'audio/Astaghfirullah.mp3',
  'La ilaha illa Allah':                'audio/LaIlahaIllaAllah.mp3',
  'La hawla wa la quwwata illa billah': 'audio/la-hawla-wa-la-quwwata-illa-billah_DtWJaj5R.mp3',
  'SubhanAllah wa bihamdihi':           'audio/SubhanAllah_wa_bihamdihi.mp3',
  "Hasbunallahu wa ni'mal wakeel":      'audio/hassbona allah wa nema.mp3',
  'Allahumma salli ala Muhammad':       'audio/alahoma sali ala mohamed.mp3'
};

// Mulk filename (actual file on disk)
const MULK_FILE = 'audio/surah-al-mulk.mp3';

// ─── ONLY listener: receive commands from background.js ───
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.target !== 'offscreen') return;

  if (msg.action === 'ping') {
    sendResponse({ ok: true, ready: true });
    return;
  }

  // Handle async commands — return true to keep channel open
  (async () => {
    try {
      if (msg.action === 'speakDhikr' && msg.dhikr) {
        const src = msg.customSound || chrome.runtime.getURL(DHIKR_AUDIO[msg.dhikr] || 'audio/subhanallah.mp3');
        currentAudioType = 'dhikr';
        await playAudioSafely(src, msg.dhikr, null, msg.volume);
      } else if (msg.action === 'playAzan') {
        const src = msg.customSound || chrome.runtime.getURL('audio/azan.mp3');
        currentAudioType = 'azan';
        await playAudioSafely(src, 'azan', null, msg.volume);
      } else if (msg.action === 'playMulk') {
        const src = msg.customSound || chrome.runtime.getURL(MULK_FILE);
        currentAudioType = 'mulk';
        await playAudioSafely(src, 'mulk', msg.speed, msg.volume);
      } else if (msg.action === 'playAzkar') {
        if (msg.customSound) {
          currentAudioType = 'azkar';
          await playAudioSafely(msg.customSound, 'azkar-' + (msg.dhikr || 'custom'), msg.speed, msg.volume);
        }
        // No default audio — if no custom sound uploaded, notification only
      } else if (msg.action === 'setVolume') {
        // Live volume change for currently-playing audio (0.0–1.0)
        player.volume = clampVolume(msg.volume);
      } else if (msg.action === 'setSpeed') {
        // Live playback-rate change for currently-playing audio
        player.playbackRate = (msg.speed && msg.speed > 0) ? msg.speed : 1;
      } else if (msg.action === 'pauseSound') {
        player.pause();
        notifyBackground('audioPaused');
      } else if (msg.action === 'resumeSound') {
        player.play().then(() => notifyBackground('audioResumed')).catch(() => {});
      } else if (msg.action === 'seekSound') {
        const offset = msg.offset || 0;
        if (player.duration && isFinite(player.duration)) {
          player.currentTime = Math.max(0, Math.min(player.duration, player.currentTime + offset));
        }
      } else if (msg.action === 'getAudioStatus') {
        sendResponse({
          ok: true,
          playing: !player.paused && !player.ended,
          paused: player.paused,
          type: currentAudioType,
          currentTime: player.currentTime || 0,
          duration: (player.duration && isFinite(player.duration)) ? player.duration : 0
        });
        return;
      } else if (msg.action === 'stopSound') {
        stopCurrentAudio();
      }
      sendResponse({ ok: true });
    } catch (err) {
      console.error('[offscreen] command failed:', serializeError(err));
      sendResponse({ ok: false, error: serializeError(err) });
    }
  })();

  return true; // keep sendResponse channel open for async
});

// ─── Error serializer (prevents [object Object] logs) ───
function serializeError(err) {
  if (!err) return { name: 'Unknown', message: 'No error object' };
  return {
    name: err.name || 'Error',
    message: err.message || String(err),
    stack: err.stack || null
  };
}

// ─── Wait for media to be loadable before playing ───
function waitForMediaReady(audio, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Media load timeout after ' + timeoutMs + 'ms, networkState=' + audio.networkState + ', readyState=' + audio.readyState + ', src=' + audio.currentSrc));
    }, timeoutMs || 10000);

    function cleanup() {
      clearTimeout(timer);
      audio.removeEventListener('canplaythrough', onReady);
      audio.removeEventListener('error', onError);
    }

    function onReady() {
      cleanup();
      resolve();
    }

    function onError() {
      cleanup();
      const e = audio.error;
      const codeMap = { 1: 'MEDIA_ERR_ABORTED', 2: 'MEDIA_ERR_NETWORK', 3: 'MEDIA_ERR_DECODE', 4: 'MEDIA_ERR_SRC_NOT_SUPPORTED' };
      reject(new Error('Media load failed: ' + (codeMap[e?.code] || 'UNKNOWN') + ' (code=' + (e?.code || '?') + '), src=' + audio.currentSrc + ', networkState=' + audio.networkState));
    }

    audio.addEventListener('canplaythrough', onReady, { once: true });
    audio.addEventListener('error', onError, { once: true });
  });
}

// ─── Clamp a volume value to the valid 0.0–1.0 range (default 1.0) ───
function clampVolume(v) {
  if (v == null || isNaN(v)) return 1.0;
  return Math.max(0, Math.min(1, v));
}

// ─── Safe audio playback: load → wait → play ───
async function playAudioSafely(src, _label, speed, volume) {
  // 1. Stop current playback cleanly
  player.pause();
  player.removeAttribute('src');
  player.load();

  // 2. Remove old event handlers
  player.onended = null;
  player.onerror = null;

  // 3. Set up ended handler
  player.onended = () => {
    notifyBackground('audioStopped');
  };

  // 4. Assign source and begin loading
  player.src = src;
  player.volume = clampVolume(volume);
  player.playbackRate = (speed && speed > 0) ? speed : 1;
  // 5. Wait for canplaythrough before calling play()
  await waitForMediaReady(player, 10000);

  // 6. Play
  await player.play();
  notifyBackground('audioStarted');
}

function notifyBackground(state) {
  chrome.runtime.sendMessage({ action: state }).catch(() => {});
}

function stopCurrentAudio() {
  player.pause();
  player.removeAttribute('src');
  player.load();
  notifyBackground('audioStopped');
}

