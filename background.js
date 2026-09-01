/* ============================================
   ISLAMIC TASBEEH REMINDER - BACKGROUND WORKER
   Reliable alarms + MP3 dhikr audio playback
   ============================================ */

// ─── All Available Dhikr (key → Arabic + meaning) ──
const DHIKR_INFO = {
  'SubhanAllah':                        { arabic: 'سبحان الله',              meaning: 'Glory be to Allah' },
  'Alhamdulillah':                      { arabic: 'الحمد لله',               meaning: 'All praise is due to Allah' },
  'Allahu Akbar':                       { arabic: 'الله أكبر',               meaning: 'Allah is the Greatest' },
  'Astaghfirullah':                     { arabic: 'أستغفر الله',             meaning: "I seek Allah's forgiveness" },
  'La ilaha illa Allah':                { arabic: 'لا إله إلا الله',          meaning: 'There is no god but Allah' },
  'La hawla wa la quwwata illa billah': { arabic: 'لا حول ولا قوة إلا بالله', meaning: 'No power except with Allah' },
  'SubhanAllah wa bihamdihi':           { arabic: 'سبحان الله وبحمده',       meaning: 'Glory and praise be to Allah' },
  "Hasbunallahu wa ni'mal wakeel":      { arabic: 'حسبنا الله ونعم الوكيل',   meaning: 'Allah is sufficient for us' },
  'Allahumma salli ala Muhammad':       { arabic: 'اللهم صل على محمد',       meaning: 'O Allah, bless Muhammad' }
};
const ALL_DHIKR = Object.keys(DHIKR_INFO);

// ─── Prayer Names (for notifications) ────────
const PRAYER_NAMES = {
  Fajr:    { arabic: '\u0627\u0644\u0641\u062C\u0631',   meaning: 'Dawn Prayer' },
  Dhuhr:   { arabic: '\u0627\u0644\u0638\u0647\u0631',   meaning: 'Noon Prayer' },
  Asr:     { arabic: '\u0627\u0644\u0639\u0635\u0631',   meaning: 'Afternoon Prayer' },
  Maghrib: { arabic: '\u0627\u0644\u0645\u063A\u0631\u0628',  meaning: 'Sunset Prayer' },
  Isha:    { arabic: '\u0627\u0644\u0639\u0634\u0627\u0621',  meaning: 'Night Prayer' }
};

// ─── Alarm Fired → Notify ───────────────────
// IMPORTANT: Use async handler so Chrome keeps the service worker alive
// until all promises resolve (callback-based APIs don't extend SW lifetime)
chrome.alarms.onAlarm.addListener((alarm) => {
  // Wrap in self-executing async to keep service worker alive during async work
  handleAlarm(alarm).catch(e => console.error('[background] alarm error:', e));
});

async function handleAlarm(alarm) {
  try {
    if (alarm.name === 'tasbeehReminder' || alarm.name === 'tasbeehSnooze') {
      await showTasbeehNotification();
    }
    if (alarm.name.startsWith('salah-')) {
      const prayerKey = alarm.name.replace('salah-', '');
      await showPrayerNotification(prayerKey);
    }
    if (alarm.name === 'mulkReminder') {
      await showMulkNotification();
    }
    if (alarm.name === 'azkarMorningReminder') {
      await showAzkarNotification('morning');
    }
    if (alarm.name === 'azkarNightReminder') {
      await showAzkarNotification('night');
    }
    if (alarm.name === 'jummahReminder') {
      await showJummahNotification();
    }
    if (alarm.name === 'badgeUpdate') {
      await refreshBadge();
    }
    if (alarm.name === 'salahDailyRefresh') {
      const data = await chrome.storage.local.get(['salahCity', 'salahCountry', 'salahMethod', 'salahConfigured',
        'salahUseGPS', 'salahLat', 'salahLng', 'salahJAKIMZone']);
      if (!data.salahConfigured) return;
      if (data.salahJAKIMZone) {
        await refreshJAKIMFromBackground(data.salahJAKIMZone, data.salahCity, data.salahCountry);
      } else if (data.salahUseGPS && data.salahLat != null && data.salahLng != null) {
        await refreshAladhanFromBackground(null, null, data.salahMethod || 3, data.salahLat, data.salahLng);
      } else if (data.salahCity && data.salahCountry) {
        await refreshAladhanFromBackground(data.salahCity, data.salahCountry, data.salahMethod || 3);
      }
    }
  } catch (err) {
    console.error('[background] alarm handler error:', err);
  }
}

// ─── Show Notification ──────────────────────
async function showTasbeehNotification() {
  const data = await chrome.storage.local.get(['selectedDhikr', 'soundEnabled', 'shuffleMode', 'customDhikrList']);

  // Merge built-in dhikr with any user-added custom dhikr
  const custom = Array.isArray(data.customDhikrList) ? data.customDhikrList : [];
  const customInfo = {};
  const customKeys = [];
  for (const c of custom) {
    if (c && c.name) {
      customInfo[c.name] = { arabic: c.arabic || c.name, meaning: c.meaning || '' };
      customKeys.push(c.name);
    }
  }
  const allKeys = ALL_DHIKR.concat(customKeys);
  const infoMap = Object.assign({}, DHIKR_INFO, customInfo);

  let dhikr;
  if (data.shuffleMode !== false) {
    dhikr = allKeys[Math.floor(Math.random() * allKeys.length)];
  } else {
    dhikr = data.selectedDhikr || 'SubhanAllah';
  }
  const sound = data.soundEnabled !== false;
  const notifId = 'tasbeeh-' + Date.now();
  const info = infoMap[dhikr] || { arabic: dhikr, meaning: '' };

  // Buttons: [Stop Sound (only if sound on), Snooze 10 min]
  const tasbeehButtons = [];
  if (sound) tasbeehButtons.push({ title: 'Stop Sound' });
  tasbeehButtons.push({ title: 'Snooze 10 min' });

  await createNotification(notifId, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: `${info.arabic}  –  ${dhikr}`,
    message: info.meaning,
    priority: 2,
    silent: !sound,
    requireInteraction: false,
    buttons: tasbeehButtons
  });

  if (sound) {
    await playDhikrAudio(dhikr);
  }

  await recordDhikrEvent();

  chrome.action.setBadgeText({ text: '!' });
  chrome.action.setBadgeBackgroundColor({ color: '#00bbff' });
  setTimeout(() => refreshBadge(), 30000);
}

// ─── Daily streak / stats ───────────────────
async function recordDhikrEvent() {
  try {
    const { stats } = await chrome.storage.local.get(['stats']);
    const s = stats || { total: 0, today: 0, todayDate: '', streak: 0, lastActiveDate: '' };

    const now = new Date();
    const todayStr = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();

    if (s.todayDate !== todayStr) { s.today = 0; s.todayDate = todayStr; }
    s.today += 1;
    s.total = (s.total || 0) + 1;

    // Streak = consecutive days with at least one dhikr
    if (s.lastActiveDate !== todayStr) {
      const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const yStr = y.getFullYear() + '-' + (y.getMonth() + 1) + '-' + y.getDate();
      s.streak = (s.lastActiveDate === yStr) ? (s.streak || 0) + 1 : 1;
      s.lastActiveDate = todayStr;
    }

    await chrome.storage.local.set({ stats: s });
  } catch (e) {
    // non-fatal
  }
}

// ─── Audio backend selection (Chrome offscreen vs Firefox direct) ──────
// Chrome/Chromium service workers cannot play audio, so they use an offscreen
// document. Firefox has no offscreen API but its background script has a DOM,
// so it plays audio directly. HAS_OFFSCREEN picks the path.
const HAS_OFFSCREEN = (typeof chrome !== 'undefined' && chrome.offscreen &&
                       typeof chrome.offscreen.createDocument === 'function');

const MULK_FILE = 'audio/surah-al-mulk.mp3';

function clampVol(v) {
  if (v == null || isNaN(v)) return 1;
  return Math.max(0, Math.min(1, v));
}

function resolveDhikrFile(dhikr) {
  const map = (typeof DHIKR_AUDIO !== 'undefined') ? DHIKR_AUDIO : null;
  const rel = (map && map[dhikr]) ? map[dhikr] : 'audio/subhanallah.mp3';
  return chrome.runtime.getURL(rel);
}

// Clear leftover azkar/mulk notifications when audio ends.
function clearAudioNotifications() {
  chrome.notifications.getAll().then(notifs => {
    for (const id of Object.keys(notifs || {})) {
      if (id.startsWith('azkar-') || id.startsWith('mulk-')) {
        chrome.notifications.clear(id);
      }
    }
  }).catch(() => {});
}

// ─── Firefox direct-audio backend (used only when HAS_OFFSCREEN is false) ──
const directAudio = (function () {
  let player = null;

  function ensurePlayer() {
    if (player) return player;
    if (typeof document === 'undefined' || typeof Audio === 'undefined') return null;
    player = new Audio();
    player.addEventListener('ended', onEnded);
    return player;
  }

  function onEnded() {
    stopKeepAlive();
    clearAudioNotifications();
    chrome.action.setBadgeText({ text: '' });
    // Relay to popup so its player bar resets.
    chrome.runtime.sendMessage({ action: 'audioStopped' }).catch(() => {});
  }

  async function play(src, speed, volume) {
    const p = ensurePlayer();
    if (!p || !src) return;
    try { p.pause(); } catch (e) {}
    p.src = src;
    p.volume = clampVol(volume);
    p.playbackRate = (speed && speed > 0) ? speed : 1;
    startKeepAlive();
    try {
      await p.play();
      chrome.runtime.sendMessage({ action: 'audioStarted' }).catch(() => {});
    } catch (e) {
      console.warn('[background] direct audio play failed:', e);
      stopKeepAlive();
    }
  }

  function stop() {
    if (!player) return;
    try { player.pause(); player.removeAttribute('src'); player.load(); } catch (e) {}
    onEnded();
  }

  function handle(msg) {
    switch (msg.action) {
      case 'speakDhikr':
        play(msg.customSound || resolveDhikrFile(msg.dhikr), null, msg.volume); break;
      case 'playAzan':
        play(msg.customSound || chrome.runtime.getURL('audio/azan.mp3'), null, msg.volume); break;
      case 'playMulk':
        play(msg.customSound || chrome.runtime.getURL(MULK_FILE), msg.speed, msg.volume); break;
      case 'playAzkar':
        if (msg.customSound) play(msg.customSound, msg.speed, msg.volume); break;
      case 'setVolume':
        if (player) player.volume = clampVol(msg.volume); break;
      case 'setSpeed':
        if (player) player.playbackRate = (msg.speed && msg.speed > 0) ? msg.speed : 1; break;
      case 'pauseSound':
        if (player) { player.pause(); chrome.runtime.sendMessage({ action: 'audioPaused' }).catch(() => {}); }
        break;
      case 'resumeSound':
        if (player) player.play()
          .then(() => chrome.runtime.sendMessage({ action: 'audioResumed' }).catch(() => {}))
          .catch(() => {});
        break;
      case 'seekSound':
        if (player && player.duration && isFinite(player.duration)) {
          player.currentTime = Math.max(0, Math.min(player.duration, player.currentTime + (msg.offset || 0)));
        }
        break;
      case 'stopSound':
        stop(); break;
    }
  }

  function status() {
    if (!player) return { ok: true, playing: false, paused: false, currentTime: 0, duration: 0 };
    return {
      ok: true,
      playing: !player.paused && !player.ended,
      paused: player.paused,
      currentTime: player.currentTime || 0,
      duration: (player.duration && isFinite(player.duration)) ? player.duration : 0
    };
  }

  return { handle, status };
})();

// Cross-browser notification create: Firefox rejects rich props (buttons,
// requireInteraction, silent, priority), so fall back to a basic notification.
let notifRichSupported = true;
async function createNotification(id, options) {
  if (notifRichSupported) {
    try {
      return await chrome.notifications.create(id, options);
    } catch (e) {
      notifRichSupported = false;
      console.debug('[background] rich notifications unsupported, using basic:', e && e.message);
    }
  }
  const basic = {
    type: options.type || 'basic',
    iconUrl: options.iconUrl,
    title: options.title,
    message: options.message
  };
  try {
    return await chrome.notifications.create(id, basic);
  } catch (e2) {
    console.warn('[background] notification failed:', e2 && e2.message);
  }
}

// ─── Ensure Offscreen Document Exists ────────
async function ensureOffscreen() {
  if (!HAS_OFFSCREEN) return; // Firefox: audio plays directly, no offscreen doc
  try {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT']
    });
    if (contexts.length === 0) {
      await chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['AUDIO_PLAYBACK'],
        justification: 'Play Arabic dhikr audio reminder'
      });
    }
  } catch (e) {
    // Already exists or creation failed
  }
}

// ─── Wait until offscreen is ready (responds to ping) ───
async function waitForOffscreen(maxAttempts = 10) {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const resp = await chrome.runtime.sendMessage({ target: 'offscreen', action: 'ping' });
      if (resp && resp.ready) return true;
    } catch (e) {
      // Not ready yet
    }
    await new Promise(r => setTimeout(r, 150));
  }
  console.warn('[background] Offscreen not ready after retries');
  return false;
}

// ─── Send Audio Command to Offscreen via runtime.sendMessage ───
// Background fetches all needed data from storage, then sends
// a complete message to offscreen (offscreen never touches storage)
async function sendToOffscreen(msg) {
  // Build complete normalized command
  const command = {
    target: 'offscreen',
    action: msg.action,
    dhikr: msg.dhikr || null,
    customSound: msg.customSound || null,
    speed: msg.speed || null,
    offset: msg.offset || null,
    volume: msg.volume != null ? msg.volume : null
  };

  // Firefox: no offscreen document — play directly in the background page.
  if (!HAS_OFFSCREEN) {
    directAudio.handle(command);
    return;
  }

  await ensureOffscreen();
  await waitForOffscreen();

  try {
    await chrome.runtime.sendMessage(command);
  } catch (e) {
    console.error('[background] sendToOffscreen failed:', e.message);
  }
}

// ─── Play Dhikr MP3 via Offscreen Document ──
function dhikrSoundStorageKey(dhikrKey) {
  return 'dhikrSound_' + dhikrKey.replace(/[^a-zA-Z]/g, '_');
}

async function playDhikrAudio(dhikr) {
  try {
    // Check per-dhikr custom sound first, then global fallback
    const perKey = dhikrSoundStorageKey(dhikr);
    const data = await chrome.storage.local.get([perKey, 'customDhikrSoundData', 'dhikrVolume']);
    const customSound = data[perKey] || data.customDhikrSoundData || null;
    // Custom (user-added) dhikr have no built-in audio file — only play if the
    // user uploaded a sound, otherwise it would wrongly play SubhanAllah.
    if (!DHIKR_INFO[dhikr] && !customSound) return;
    await sendToOffscreen({
      action: 'speakDhikr',
      dhikr: dhikr,
      customSound: customSound,
      volume: data.dhikrVolume
    });
  } catch (e) {
    console.error('[background] Dhikr audio error:', e);
  }
}

// ─── Play Azan via Offscreen Document ────────
async function playAzanAudio() {
  try {
    const data = await chrome.storage.local.get(['customSalahSoundData', 'azanVolume']);
    await sendToOffscreen({
      action: 'playAzan',
      customSound: data.customSalahSoundData || null,
      volume: data.azanVolume
    });
  } catch (e) {
    console.error('[background] Azan audio error:', e);
  }
}

// ─── Play Mulk Audio via Offscreen Document ──
async function playMulkAudio() {
  try {
    const data = await chrome.storage.local.get(['customMulkSoundData', 'mulkSpeed', 'mulkVolume']);
    await sendToOffscreen({
      action: 'playMulk',
      customSound: data.customMulkSoundData || null,
      speed: data.mulkSpeed || 1,
      volume: data.mulkVolume
    });
  } catch (e) {
    console.error('[background] Mulk audio error:', e);
  }
}

// ─── Notification Click/Close ───────────────
chrome.notifications.onClicked.addListener(async (notificationId) => {
  if (notificationId.startsWith('tasbeeh-') || notificationId.startsWith('salah-') || notificationId.startsWith('mulk-') || notificationId.startsWith('azkar-') || notificationId.startsWith('jummah-')) {
    await sendToOffscreen({ action: 'stopSound' }).catch(() => {});
    chrome.notifications.clear(notificationId);
    chrome.action.setBadgeText({ text: '' });
  }
});

chrome.notifications.onClosed.addListener(async (notificationId) => {
  // Don't stop audio on notification close — Chrome auto-dismisses after ~20s
  // which would cut off longer audio (azan, mulk, azkar).
  // Audio stops via: "Stop Sound" button, notification click, or natural end.
  chrome.action.setBadgeText({ text: '' });
});

chrome.notifications.onButtonClicked.addListener(async (notificationId, buttonIndex) => {
  // Dhikr notifications have a Snooze button. Layout depends on whether the
  // Stop Sound button is present (only when sound is enabled):
  //   sound on  → [0]=Stop Sound, [1]=Snooze 10 min
  //   sound off → [0]=Snooze 10 min
  if (notificationId.startsWith('tasbeeh-')) {
    const data = await chrome.storage.local.get(['soundEnabled']);
    const soundOn = data.soundEnabled !== false;
    const isSnooze = soundOn ? (buttonIndex === 1) : (buttonIndex === 0);
    await sendToOffscreen({ action: 'stopSound' }).catch(() => {});
    chrome.notifications.clear(notificationId);
    chrome.action.setBadgeText({ text: '' });
    if (isSnooze) {
      chrome.alarms.create('tasbeehSnooze', { delayInMinutes: 10 });
    }
    return;
  }

  // All other notifications: button 0 = Stop Sound
  if (buttonIndex === 0) {
    await sendToOffscreen({ action: 'stopSound' }).catch(() => {});
    chrome.notifications.clear(notificationId);
    chrome.action.setBadgeText({ text: '' });
  }
});

// ─── Keep Service Worker Alive While Audio Plays ────
let keepAliveInterval = null;

function startKeepAlive() {
  stopKeepAlive();
  keepAliveInterval = setInterval(() => {
    // Ping offscreen to keep both SW and offscreen alive
    chrome.runtime.sendMessage({ target: 'offscreen', action: 'ping' }).catch(() => {});
  }, 20000); // every 20 seconds (SW timeout is 30s)
}

function stopKeepAlive() {
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
    keepAliveInterval = null;
  }
}

// ─── Toolbar badge: time until the next prayer ──
async function refreshBadge() {
  try {
    const data = await chrome.storage.local.get([
      'prayerBadgeEnabled', 'salahConfigured', 'salahTimesCache', 'salahTimeAdjustments'
    ]);
    if (data.prayerBadgeEnabled === false) {
      console.log('[badge] disabled by user → clearing');
      chrome.action.setBadgeText({ text: '' });
      return;
    }
    if (!data.salahConfigured || !data.salahTimesCache || !data.salahTimesCache.timings) {
      console.log('[badge] no prayer times yet (configured=' + !!data.salahConfigured +
        ', cache=' + !!data.salahTimesCache + ') → clearing. Set your location on the Salah tab.');
      chrome.action.setBadgeText({ text: '' });
      return;
    }
    const adj = data.salahTimeAdjustments || {};
    const timings = data.salahTimesCache.timings;
    const fard = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
    const now = new Date();
    const nowMs = now.getTime();

    let nextMs = null;
    for (const p of fard) {
      if (!timings[p]) continue;
      const [h, m] = applyOffset(timings[p], adj[p] || 0).split(':').map(Number);
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
      if (d.getTime() > nowMs) { nextMs = d.getTime(); break; }
    }
    if (nextMs == null && timings['Fajr']) {
      // All of today's prayers passed → next is Fajr tomorrow
      const [h, m] = applyOffset(timings['Fajr'], adj['Fajr'] || 0).split(':').map(Number);
      nextMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, h, m, 0, 0).getTime();
    }
    if (nextMs == null) { chrome.action.setBadgeText({ text: '' }); return; }

    const diffMin = Math.max(0, Math.round((nextMs - nowMs) / 60000));
    let text;
    if (diffMin <= 0) text = 'now';
    else if (diffMin < 60) text = diffMin + 'm';
    else text = Math.floor(diffMin / 60) + 'h';

    chrome.action.setBadgeText({ text: text });
    chrome.action.setBadgeBackgroundColor({ color: '#1f9d6b' });
    chrome.action.setBadgeTextColor({ color: '#ffffff' }).catch(() => {});
    console.log('[badge] next prayer in ' + diffMin + ' min → showing "' + text + '"');
  } catch (e) {
    console.warn('[badge] error:', e);
  }
}

// ─── Update Extension Icon Based on Dark Mode ──
async function updateIconFromStorage() {
  // Use default icons — popup generates themed icons via canvas when opened
  chrome.action.setIcon({
    path: { 16: 'icons/icon16.png', 48: 'icons/icon48.png', 128: 'icons/icon128.png' }
  }).catch(() => {});
}

// ─── Browser Startup → Restore Alarm ────────
chrome.runtime.onStartup.addListener(() => {
  restoreAlarm();
  ensureOffscreen(); // pre-create so audio is ready
  updateIconFromStorage();
  refreshBadge();
  chrome.alarms.create('badgeUpdate', { periodInMinutes: 1 });
});

// Refresh the badge the moment prayer data or the toggle changes
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.salahTimesCache || changes.prayerBadgeEnabled ||
      changes.salahTimeAdjustments || changes.salahConfigured) {
    refreshBadge();
  }
});

// Run once whenever the service worker wakes, and make sure the periodic
// badge alarm exists (covers existing installs that never hit onStartup).
refreshBadge();
chrome.alarms.get('badgeUpdate').then(a => {
  if (!a) chrome.alarms.create('badgeUpdate', { periodInMinutes: 1 });
}).catch(() => {});

// ─── Extension Install/Update ───────────────
chrome.runtime.onInstalled.addListener(async () => {
  await ensureOffscreen();
  const data = await chrome.storage.local.get(['selectedDhikr']);
  if (!data.selectedDhikr) {
    await chrome.storage.local.set({
      selectedDhikr: 'SubhanAllah',
      timerMinutes: 30,
      soundEnabled: true,
      dhikrVolume: 1.0,
      azanVolume: 1.0,
      mulkVolume: 1.0,
      azkarVolume: 1.0,
      shuffleMode: true,
      darkMode: false,
      timerActive: false,
      salahCity: '',
      salahCountry: '',
      salahMethod: 3,
      salahTimesCache: null,
      salahNotifyEnabled: true,
      azanSoundEnabled: true,
      salahConfigured: false,
      salahUseGPS: false,
      salahLat: null,
      salahLng: null,
      salahJAKIMZone: null,
      salahTimeAdjustments: { Fajr: 0, Sunrise: 0, Dhuhr: 0, Asr: 0, Maghrib: 0, Isha: 0 },
      jummahReminderEnabled: false,
      jummahReminderTime: '10:00',
      prayerBadgeEnabled: true,
      ramadanModeEnabled: false
    });
  }
  await restoreAlarm();

  chrome.alarms.create('salahDailyRefresh', {
    when: getNextMidnight(),
    periodInMinutes: 1440
  });
});

// ─── Restore Alarm if it was active ─────────
async function restoreAlarm() {
  const data = await chrome.storage.local.get(['timerActive', 'timerMinutes']);
  if (data.timerActive && data.timerMinutes) {
    const existing = await chrome.alarms.get('tasbeehReminder');
    if (!existing) {
      chrome.alarms.create('tasbeehReminder', {
        delayInMinutes: data.timerMinutes,
        periodInMinutes: data.timerMinutes
      });
    }
  }

  const salahData = await chrome.storage.local.get(['salahTimesCache', 'salahNotifyEnabled', 'salahConfigured']);
  if (salahData.salahConfigured && salahData.salahNotifyEnabled !== false && salahData.salahTimesCache) {
    const today = new Date();
    const todayStr = String(today.getDate()).padStart(2, '0') + '-'
      + String(today.getMonth() + 1).padStart(2, '0') + '-' + today.getFullYear();

    if (salahData.salahTimesCache.date === todayStr) {
      schedulePrayerAlarms(salahData.salahTimesCache.timings);
    } else {
      const c = salahData.salahTimesCache;
      if (c.useJAKIM && c.jakimZone) {
        await refreshJAKIMFromBackground(c.jakimZone, c.city, c.country);
      } else if (c.useGPS && c.lat != null && c.lng != null) {
        await refreshAladhanFromBackground(null, null, c.method, c.lat, c.lng);
      } else {
        await refreshAladhanFromBackground(c.city, c.country, c.method);
      }
    }
  }

  const mulkData = await chrome.storage.local.get(['mulkReminderEnabled', 'mulkReminderTime']);
  if (mulkData.mulkReminderEnabled && mulkData.mulkReminderTime) {
    const existing = await chrome.alarms.get('mulkReminder');
    if (!existing) {
      scheduleMulkAlarm(mulkData.mulkReminderTime);
    }
  }

  // Restore Azkar Morning/Night alarms
  const azkarData = await chrome.storage.local.get([
    'azkarMorningEnabled', 'azkarMorningTime', 'azkarNightEnabled', 'azkarNightTime'
  ]);
  if (azkarData.azkarMorningEnabled && azkarData.azkarMorningTime) {
    const existing = await chrome.alarms.get('azkarMorningReminder');
    if (!existing) {
      scheduleAzkarAlarm('morning', azkarData.azkarMorningTime);
    }
  }
  if (azkarData.azkarNightEnabled && azkarData.azkarNightTime) {
    const existing = await chrome.alarms.get('azkarNightReminder');
    if (!existing) {
      scheduleAzkarAlarm('night', azkarData.azkarNightTime);
    }
  }

  // Restore Jumu'ah (Friday) reminder
  const jummahData = await chrome.storage.local.get(['jummahReminderEnabled', 'jummahReminderTime']);
  if (jummahData.jummahReminderEnabled && jummahData.jummahReminderTime) {
    const existing = await chrome.alarms.get('jummahReminder');
    if (!existing) {
      scheduleJummahAlarm(jummahData.jummahReminderTime);
    }
  }

  // Keep the toolbar prayer badge fresh
  refreshBadge();
  const badgeAlarm = await chrome.alarms.get('badgeUpdate');
  if (!badgeAlarm) {
    chrome.alarms.create('badgeUpdate', { periodInMinutes: 1 });
  }
}

// ─── Messages from Popup ────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Ignore messages targeted at offscreen document
  if (msg.target === 'offscreen') return;

  // Handle async actions — return true to keep sendResponse channel open
  if (msg.action === 'testNotification') {
    showTasbeehNotification().then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true; // keep channel open for async
  }
  if (msg.action === 'testAzan') {
    showPrayerNotification('Dhuhr').then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (msg.action === 'stopSound') {
    sendToOffscreen({ action: 'stopSound' }).then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (msg.action === 'pauseSound') {
    sendToOffscreen({ action: 'pauseSound' }).then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (msg.action === 'resumeSound') {
    sendToOffscreen({ action: 'resumeSound' }).then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (msg.action === 'seekSound') {
    sendToOffscreen({ action: 'seekSound', offset: msg.offset }).then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (msg.action === 'setVolume') {
    // Live volume change — relay to offscreen so currently-playing audio updates
    sendToOffscreen({ action: 'setVolume', volume: msg.volume }).then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (msg.action === 'setSpeed') {
    // Live playback-speed change — relay to offscreen so playing audio updates
    sendToOffscreen({ action: 'setSpeed', speed: msg.speed }).then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (msg.action === 'getAudioStatus') {
    if (!HAS_OFFSCREEN) {
      sendResponse(directAudio.status());
      return true;
    }
    (async () => {
      try {
        await ensureOffscreen();
        await waitForOffscreen();
        const resp = await chrome.runtime.sendMessage({ target: 'offscreen', action: 'getAudioStatus' });
        sendResponse(resp);
      } catch (e) {
        sendResponse({ ok: false, playing: false, paused: false, currentTime: 0, duration: 0 });
      }
    })();
    return true;
  }
  if (msg.action === 'salahConfigUpdated') {
    (async () => {
      const data = await chrome.storage.local.get(['salahTimesCache', 'salahNotifyEnabled']);
      if (data.salahNotifyEnabled !== false && data.salahTimesCache && data.salahTimesCache.timings) {
        schedulePrayerAlarms(data.salahTimesCache.timings);
      } else {
        const alarms = await chrome.alarms.getAll();
        for (const a of alarms.filter(a => a.name.startsWith('salah-'))) {
          await chrome.alarms.clear(a.name);
        }
      }
      sendResponse({ ok: true });
    })();
    return true;
  }

  // Sync actions
  if (msg.action === 'timerStarted') {
    chrome.action.setBadgeText({ text: 'ON' });
    chrome.action.setBadgeBackgroundColor({ color: '#00bbff' });
    setTimeout(() => refreshBadge(), 3000);
    sendResponse({ ok: true });
    return;
  }
  if (msg.action === 'timerStopped') {
    chrome.action.setBadgeText({ text: 'OFF' });
    chrome.action.setBadgeBackgroundColor({ color: '#ff3b5c' });
    setTimeout(() => refreshBadge(), 3000);
    sendResponse({ ok: true });
    return;
  }
  if (msg.action === 'salahTimesLoaded') {
    schedulePrayerAlarms(msg.timings);
    sendResponse({ ok: true });
    return;
  }
  if (msg.action === 'scheduleMulkReminder') {
    scheduleMulkAlarm(msg.time);
    sendResponse({ ok: true });
    return;
  }
  if (msg.action === 'testMulk') {
    showMulkNotification().then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (msg.action === 'scheduleJummahReminder') {
    scheduleJummahAlarm(msg.time);
    sendResponse({ ok: true });
    return;
  }
  if (msg.action === 'clearJummahReminder') {
    chrome.alarms.clear('jummahReminder');
    sendResponse({ ok: true });
    return;
  }
  if (msg.action === 'testJummah') {
    showJummahNotification().then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (msg.action === 'refreshBadge') {
    refreshBadge().then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false }));
    return true;
  }
  if (msg.action === 'scheduleAzkarReminder') {
    scheduleAzkarAlarm(msg.type, msg.time);
    sendResponse({ ok: true });
    return;
  }
  if (msg.action === 'testAzkarMorning') {
    showAzkarNotification('morning').then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (msg.action === 'testAzkarNight') {
    showAzkarNotification('night').then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (msg.action === 'audioStarted') {
    startKeepAlive();
    chrome.runtime.sendMessage(msg).catch(() => {});
    return true;
  }
  if (msg.action === 'audioPaused' || msg.action === 'audioResumed') {
    chrome.runtime.sendMessage(msg).catch(() => {});
    return true;
  }
  if (msg.action === 'audioStopped') {
    stopKeepAlive();
    // Auto-clear any requireInteraction notifications when audio finishes
    chrome.notifications.getAll().then(notifs => {
      for (const id of Object.keys(notifs)) {
        if (id.startsWith('azkar-') || id.startsWith('mulk-')) {
          chrome.notifications.clear(id);
        }
      }
    }).catch(() => {});
    chrome.action.setBadgeText({ text: '' });
    chrome.runtime.sendMessage(msg).catch(() => {});
    return true;
  }
});

// ─── Prayer Notification + Azan ──────────────
async function showPrayerNotification(prayerKey) {
  const data = await chrome.storage.local.get(['salahNotifyEnabled', 'azanSoundEnabled']);
  if (data.salahNotifyEnabled === false) return;

  const info = PRAYER_NAMES[prayerKey];
  if (!info) return;

  const notifId = 'salah-' + prayerKey + '-' + Date.now();
  const azanOn = data.azanSoundEnabled !== false;
  await createNotification(notifId, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: info.arabic + '  \u2013  ' + prayerKey + ' Time',
    message: 'It\'s time for ' + prayerKey + ' prayer (' + info.meaning + ')',
    priority: 2,
    silent: !azanOn,
    requireInteraction: false,
    buttons: azanOn ? [{ title: 'Stop Sound' }] : []
  });

  if (data.azanSoundEnabled !== false) {
    await playAzanAudio();
  }

  chrome.action.setBadgeText({ text: prayerKey.substring(0, 3) });
  chrome.action.setBadgeBackgroundColor({ color: '#ffe066' });
  setTimeout(() => refreshBadge(), 60000);
}

// ─── Surah Al-Mulk Notification ─────────────
async function showMulkNotification() {
  const data = await chrome.storage.local.get(['mulkReminderEnabled', 'customMulkSoundData']);
  if (!data.mulkReminderEnabled) return;

  const notifId = 'mulk-' + Date.now();
  // Mulk always plays sound if enabled (has its own default audio)
  const mulkSoundOn = true;
  await createNotification(notifId, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'سورة الملك  –  Surah Al-Mulk',
    message: 'Time to read Surah Al-Mulk. It protects from the punishment of the grave.',
    priority: 2,
    silent: !mulkSoundOn,
    requireInteraction: mulkSoundOn,
    buttons: mulkSoundOn ? [{ title: 'Stop Sound' }] : []
  });

  if (mulkSoundOn) {
    await playMulkAudio();
  }

  chrome.action.setBadgeText({ text: 'Mulk' });
  chrome.action.setBadgeBackgroundColor({ color: '#ffe066' });
  setTimeout(() => refreshBadge(), 60000);
}

// ─── Azkar Morning / Night Notification ──────
async function showAzkarNotification(type) {
  const key = type === 'morning' ? 'azkarMorningEnabled' : 'azkarNightEnabled';
  const soundDataKey = type === 'morning' ? 'customAzkarMorningSoundData' : 'customAzkarNightSoundData';
  const data = await chrome.storage.local.get([key, soundDataKey]);
  if (!data[key]) return;

  const isMorning = type === 'morning';
  const notifId = 'azkar-' + type + '-' + Date.now();

  // Azkar plays sound only if a custom sound was uploaded (no default audio)
  const azkarSoundOn = !!data[soundDataKey];
  await createNotification(notifId, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: isMorning ? 'أذكار الصباح  –  Morning Azkar' : 'أذكار المساء  –  Night Azkar',
    message: isMorning
      ? 'Time for your morning remembrance of Allah. Start your day with dhikr.'
      : 'Time for your evening remembrance of Allah. End your day with dhikr.',
    priority: 2,
    silent: !azkarSoundOn,
    requireInteraction: azkarSoundOn,
    buttons: azkarSoundOn ? [{ title: 'Stop Sound' }] : []
  });

  if (azkarSoundOn) {
    await playAzkarAudio(type);
  }

  chrome.action.setBadgeText({ text: isMorning ? 'AM' : 'PM' });
  chrome.action.setBadgeBackgroundColor({ color: '#ffe066' });
  setTimeout(() => refreshBadge(), 60000);
}

// ─── Play Azkar Audio via Offscreen Document ──
async function playAzkarAudio(type) {
  try {
    const soundKey = type === 'morning' ? 'customAzkarMorningSoundData' : 'customAzkarNightSoundData';
    const speedKey = type === 'morning' ? 'azkarMorningSpeed' : 'azkarNightSpeed';
    const data = await chrome.storage.local.get([soundKey, speedKey, 'azkarVolume']);
    await sendToOffscreen({
      action: 'playAzkar',
      dhikr: type,
      customSound: data[soundKey] || null,
      speed: data[speedKey] || 1,
      volume: data.azkarVolume
    });
  } catch (e) {
    console.error('[background] Azkar audio error:', e);
  }
}

// ─── Jumu'ah (Friday) / Surah Al-Kahf Reminder ──
async function showJummahNotification() {
  // No enabled-guard here: the weekly alarm only exists while enabled (cleared
  // on disable), and the Test button should always preview the reminder.
  const notifId = 'jummah-' + Date.now();
  await createNotification(notifId, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'الجمعة مباركة  –  Jumu\'ah Mubarak',
    message: 'Read Surah Al-Kahf and send abundant blessings upon the Prophet ﷺ today.',
    priority: 2,
    requireInteraction: true
  });

  chrome.action.setBadgeText({ text: 'Jum' });
  chrome.action.setBadgeBackgroundColor({ color: '#2ecc71' });
  setTimeout(() => refreshBadge(), 60000);
}

// Schedule the Jumu'ah reminder for the next Friday at the given HH:MM (weekly)
function scheduleJummahAlarm(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
  // Friday === day 5. Advance to the next Friday (or today if it hasn't passed).
  let daysUntilFri = (5 - target.getDay() + 7) % 7;
  if (daysUntilFri === 0 && target.getTime() <= Date.now()) {
    daysUntilFri = 7;
  }
  target.setDate(target.getDate() + daysUntilFri);
  chrome.alarms.create('jummahReminder', {
    when: target.getTime(),
    periodInMinutes: 10080 // weekly
  });
}

// ─── Schedule Azkar Alarm ─────────────────────
function scheduleAzkarAlarm(type, timeStr) {
  const alarmName = type === 'morning' ? 'azkarMorningReminder' : 'azkarNightReminder';
  const [h, m] = timeStr.split(':').map(Number);
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
  if (target.getTime() <= Date.now()) {
    target.setDate(target.getDate() + 1);
  }
  chrome.alarms.create(alarmName, {
    when: target.getTime(),
    periodInMinutes: 1440
  });
}

// ─── Schedule Mulk Reminder Alarm ────────────
function scheduleMulkAlarm(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
  if (target.getTime() <= Date.now()) {
    target.setDate(target.getDate() + 1);
  }
  chrome.alarms.create('mulkReminder', {
    when: target.getTime(),
    periodInMinutes: 1440
  });
}

// ─── Apply time adjustment (±minutes) to a time string ──
function applyOffset(timeStr, offsetMin) {
  if (!offsetMin) return timeStr;
  const [h, m] = timeStr.split(':').map(Number);
  let totalMin = h * 60 + m + offsetMin;
  if (totalMin < 0) totalMin += 1440;
  if (totalMin >= 1440) totalMin -= 1440;
  return String(Math.floor(totalMin / 60)).padStart(2, '0') + ':' + String(totalMin % 60).padStart(2, '0');
}

// ─── Schedule Prayer Alarms ──────────────────
async function schedulePrayerAlarms(timings) {
  const adjData = await chrome.storage.local.get(['salahTimeAdjustments']);
  const adj = adjData.salahTimeAdjustments || {};

  const alarms = await chrome.alarms.getAll();
  const salahAlarms = alarms.filter(a => a.name.startsWith('salah-'));
  for (const a of salahAlarms) {
    await chrome.alarms.clear(a.name);
  }

  const now = Date.now();
  const today = new Date();
  const fardPrayers = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

  for (const prayer of fardPrayers) {
    if (!timings[prayer]) continue;
    const adjusted = applyOffset(timings[prayer], adj[prayer] || 0);
    const parts = adjusted.split(':');
    const prayerDate = new Date(
      today.getFullYear(), today.getMonth(), today.getDate(),
      parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0
    );
    const prayerTime = prayerDate.getTime();

    if (prayerTime > now) {
      chrome.alarms.create('salah-' + prayer, { when: prayerTime });
    }
  }

  // Update the toolbar countdown badge to reflect the new schedule
  refreshBadge();
}

// ─── Background Fetch: JAKIM (Malaysia) ─────
async function refreshJAKIMFromBackground(zone, city, country) {
  try {
    const today = new Date();
    const dateStr = String(today.getDate()).padStart(2, '0') + '-'
      + String(today.getMonth() + 1).padStart(2, '0') + '-' + today.getFullYear();

    const url = 'https://www.e-solat.gov.my/index.php?r=esolatApi/takwimsolat&period=today&zone=' + zone;
    const response = await fetch(url);
    const json = await response.json();

    if (json.status === 'OK!' && json.prayerTime && json.prayerTime.length > 0) {
      const pt = json.prayerTime[0];
      const timings = {
        Imsak:   pt.imsak ? pt.imsak.substring(0, 5) : pt.fajr.substring(0, 5),
        Fajr:    pt.fajr.substring(0, 5),
        Sunrise: pt.syuruk.substring(0, 5),
        Dhuhr:   pt.dhuhr.substring(0, 5),
        Asr:     pt.asr.substring(0, 5),
        Maghrib: pt.maghrib.substring(0, 5),
        Isha:    pt.isha.substring(0, 5)
      };

      const cacheObj = {
        date: dateStr,
        city: city || '',
        country: country || 'Malaysia',
        useJAKIM: true,
        jakimZone: zone,
        method: 17,
        timings: timings,
        hijri: { day: '?', month: { en: '?', ar: '?', number: 0 }, year: '?',
                 weekday: { en: '', ar: '' } },
        fetchedAt: Date.now()
      };

      await chrome.storage.local.set({ salahTimesCache: cacheObj });
      schedulePrayerAlarms(timings);
    }
  } catch (err) {
    console.warn('[background] JAKIM refresh failed, trying Aladhan:', err);
    await refreshAladhanFromBackground(city, country, 17);
  }
}

// ─── Background Fetch: Aladhan (worldwide) ──
async function refreshAladhanFromBackground(city, country, method, lat, lng) {
  try {
    const today = new Date();
    const dateStr = String(today.getDate()).padStart(2, '0') + '-'
      + String(today.getMonth() + 1).padStart(2, '0') + '-' + today.getFullYear();
    const useGPS = (lat != null && lng != null);

    let url;
    if (useGPS) {
      url = 'https://api.aladhan.com/v1/timings/' + dateStr
        + '?latitude=' + lat
        + '&longitude=' + lng
        + '&method=' + method;
    } else {
      url = 'https://api.aladhan.com/v1/timingsByCity/' + dateStr
        + '?city=' + encodeURIComponent(city)
        + '&country=' + encodeURIComponent(country)
        + '&method=' + method;
    }

    const response = await fetch(url);
    const json = await response.json();

    if (json.code === 200) {
      const prayerKeys = ['Imsak', 'Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
      const timings = {};
      for (const key of prayerKeys) {
        if (json.data.timings[key]) {
          timings[key] = json.data.timings[key].split(' ')[0];
        }
      }

      const hijri = json.data.date.hijri;
      const cacheObj = {
        date: dateStr,
        city: city || '',
        country: country || '',
        lat: useGPS ? lat : null,
        lng: useGPS ? lng : null,
        useGPS: useGPS,
        useJAKIM: false,
        jakimZone: null,
        method: method,
        timings: timings,
        hijri: {
          day: hijri.day,
          month: { en: hijri.month.en, ar: hijri.month.ar, number: hijri.month.number },
          year: hijri.year,
          weekday: { en: hijri.weekday.en, ar: hijri.weekday.ar }
        },
        fetchedAt: Date.now()
      };

      await chrome.storage.local.set({ salahTimesCache: cacheObj });
      schedulePrayerAlarms(timings);
    }
  } catch (err) {
    console.warn('[background] Aladhan refresh failed:', err);
  }
}

// ─── Helper: Next midnight timestamp ─────────
function getNextMidnight() {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 5, 0);
  return midnight.getTime();
}
