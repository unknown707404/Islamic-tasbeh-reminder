/* ============================================
   ISLAMIC TASBEEH REMINDER - POPUP LOGIC
   Reminder buttons control notification dhikr.
   ============================================ */

// ─── DOM Elements ───────────────────────────
const carouselTrack    = document.getElementById('carouselTrack');
const carouselPrev     = document.getElementById('carouselPrev');
const carouselNext     = document.getElementById('carouselNext');
const carouselDots     = document.getElementById('carouselDots');
let dhikrCards         = document.querySelectorAll('.dhikr-card');
const minutesInput     = document.getElementById('minutesInput');
const quickBtns        = document.querySelectorAll('.quick-btn');
const soundToggle      = document.getElementById('soundToggle');
const startBtn         = document.getElementById('startBtn');
const stopBtn          = document.getElementById('stopBtn');
const countdownBox     = document.getElementById('countdownBox');
const countdownStatus  = document.getElementById('countdownStatus');
const countdownTimer   = document.getElementById('countdownTimer');
const countdownLabel   = document.getElementById('countdownLabel');
const countdownProgress = document.getElementById('countdownProgress');
const testBtn          = document.getElementById('testBtn');
const darkModeToggle   = document.getElementById('darkModeToggle');
const shuffleToggle    = document.getElementById('shuffleToggle');

// SVG circle constants
const CIRCLE_R = 52;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_R; // ~326.73

// DHIKR_AUDIO map is loaded from dhikr-audio.js (shared with offscreen.js)
let previewAudio = null;

// ─── Per-type notification volumes (0.0–1.0) ───
// One volume per sound category, kept in sync with the Settings sliders,
// the live player-bar slider, and chrome.storage.local.
const VOLUME_KEYS = {
  dhikr: 'dhikrVolume',
  azan:  'azanVolume',
  mulk:  'mulkVolume',
  azkar: 'azkarVolume'
};
let volumes = { dhikr: 1, azan: 1, mulk: 1, azkar: 1 };
// Which category is currently playing — drives the live player-bar slider.
let currentPlayingType = 'dhikr';

function getVol(type) {
  const v = volumes[type];
  return (typeof v === 'number' && !isNaN(v)) ? Math.max(0, Math.min(1, v)) : 1;
}

function playPreview(dhikrName) {
  // Stop any notification audio playing via the background/offscreen player.
  chrome.runtime.sendMessage({ action: 'stopSound' }, () => void chrome.runtime.lastError);
  if (previewAudio) {
    previewAudio.pause();
    previewAudio = null;
  }
  // Check: per-dhikr custom → global custom → built-in default (matches notification playback)
  const perKey = 'dhikrSound_' + dhikrName.replace(/[^a-zA-Z]/g, '_');
  chrome.storage.local.get([perKey, 'customDhikrSoundData'], (data) => {
    const src = data[perKey] || data.customDhikrSoundData || (DHIKR_AUDIO[dhikrName] ? chrome.runtime.getURL(DHIKR_AUDIO[dhikrName]) : null);
    if (!src) return;
    previewAudio = new Audio(src);
    setPlayingType('dhikr');
    previewAudio.volume = getVol('dhikr');
    previewAudio.play().then(() => {
      showStopBtn();
    }).catch((err) => {
      console.warn('Audio preview failed:', err);
      showAudioError();
    });
    previewAudio.addEventListener('ended', hideStopBtn);
  });
}

function showAudioError() {
  const badge = document.getElementById('audioErrorBadge');
  if (badge) {
    badge.style.display = 'block';
    setTimeout(() => { badge.style.display = 'none'; }, 3000);
  }
}

// ─── Audio Player Bar ─────────────────────
const audioPlayerBar     = document.getElementById('audioPlayerBar');
const playerProgressWrap = document.getElementById('playerProgressWrap');
const playerProgressFill = document.getElementById('playerProgressFill');
const playerPauseResume  = document.getElementById('playerPauseResume');
const playerRewind       = document.getElementById('playerRewind');
const playerForward      = document.getElementById('playerForward');
const playerStop         = document.getElementById('playerStop');
const playerTimeCurrent  = document.getElementById('playerTimeCurrent');
const playerTimeDuration = document.getElementById('playerTimeDuration');
const iconPause = playerPauseResume.querySelector('.icon-pause');
const iconPlay  = playerPauseResume.querySelector('.icon-play');

let playerPollInterval = null;
let isPlayerPaused = false;

function formatTime(seconds) {
  if (!seconds || !isFinite(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function showPlayerBar() {
  audioPlayerBar.style.display = 'flex';
  isPlayerPaused = false;
  iconPause.style.display = '';
  iconPlay.style.display = 'none';
  startPlayerPoll();
}

function hidePlayerBar() {
  audioPlayerBar.style.display = 'none';
  stopPlayerPoll();
  playerProgressFill.style.width = '0%';
  playerTimeCurrent.textContent = '0:00';
  playerTimeDuration.textContent = '0:00';
}

// Backwards compat aliases used elsewhere
function showStopBtn() { showPlayerBar(); }
function hideStopBtn() { hidePlayerBar(); }

function startPlayerPoll() {
  stopPlayerPoll();
  pollAudioStatus(); // immediate first poll
  playerPollInterval = setInterval(pollAudioStatus, 500);
}

function stopPlayerPoll() {
  if (playerPollInterval) {
    clearInterval(playerPollInterval);
    playerPollInterval = null;
  }
}

function pollAudioStatus() {
  // Local preview audio (played directly in the popup) takes precedence —
  // the offscreen player isn't the one making sound during a preview.
  if (previewAudio) {
    const cur = previewAudio.currentTime || 0;
    const dur = (previewAudio.duration && isFinite(previewAudio.duration)) ? previewAudio.duration : 0;
    playerProgressFill.style.width = (dur > 0 ? (cur / dur) * 100 : 0) + '%';
    playerTimeCurrent.textContent = formatTime(cur);
    playerTimeDuration.textContent = formatTime(dur);
    return;
  }
  chrome.runtime.sendMessage({ action: 'getAudioStatus' }, (resp) => {
    if (chrome.runtime.lastError || !resp) return;
    const pct = resp.duration > 0 ? (resp.currentTime / resp.duration) * 100 : 0;
    playerProgressFill.style.width = pct + '%';
    playerTimeCurrent.textContent = formatTime(resp.currentTime);
    playerTimeDuration.textContent = formatTime(resp.duration);
    // When offscreen audio (not a local preview) is playing, follow its type
    // so the player-bar slider controls the right per-type volume.
    if (resp.playing && resp.type && VOLUME_KEYS[resp.type] && !previewAudio) {
      if (resp.type !== currentPlayingType) {
        currentPlayingType = resp.type;
        syncPlayerVolumeUI();
      }
    }
  });
}

// Pause / Resume
playerPauseResume.addEventListener('click', () => {
  if (isPlayerPaused) {
    // Resume — local preview takes precedence over offscreen audio
    if (previewAudio) {
      previewAudio.play().catch(() => {});
    } else {
      chrome.runtime.sendMessage({ action: 'resumeSound' }, () => void chrome.runtime.lastError);
    }
    isPlayerPaused = false;
    iconPause.style.display = '';
    iconPlay.style.display = 'none';
    startPlayerPoll();
  } else {
    // Pause
    if (previewAudio) {
      previewAudio.pause();
    } else {
      chrome.runtime.sendMessage({ action: 'pauseSound' }, () => void chrome.runtime.lastError);
    }
    isPlayerPaused = true;
    iconPause.style.display = 'none';
    iconPlay.style.display = '';
    stopPlayerPoll();
  }
});

// Rewind 10s
playerRewind.addEventListener('click', () => {
  if (previewAudio) {
    if (previewAudio.duration && isFinite(previewAudio.duration)) {
      previewAudio.currentTime = Math.max(0, previewAudio.currentTime - 10);
    }
  } else {
    chrome.runtime.sendMessage({ action: 'seekSound', offset: -10 }, () => void chrome.runtime.lastError);
  }
  pollAudioStatus();
});

// Forward 10s
playerForward.addEventListener('click', () => {
  if (previewAudio) {
    if (previewAudio.duration && isFinite(previewAudio.duration)) {
      previewAudio.currentTime = Math.min(previewAudio.duration, previewAudio.currentTime + 10);
    }
  } else {
    chrome.runtime.sendMessage({ action: 'seekSound', offset: 10 }, () => void chrome.runtime.lastError);
  }
  pollAudioStatus();
});

// Stop
playerStop.addEventListener('click', () => {
  // Stop local preview audio
  if (previewAudio) {
    previewAudio.pause();
    previewAudio.currentTime = 0;
    previewAudio = null;
  }
  // Stop offscreen document audio
  chrome.runtime.sendMessage({ action: 'stopSound' }, () => void chrome.runtime.lastError);
  hidePlayerBar();
});

// Seek by clicking on progress bar
playerProgressWrap.addEventListener('click', (e) => {
  const rect = playerProgressWrap.getBoundingClientRect();
  const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  // Local preview: seek directly
  if (previewAudio) {
    if (previewAudio.duration && isFinite(previewAudio.duration)) {
      previewAudio.currentTime = pct * previewAudio.duration;
      pollAudioStatus();
    }
    return;
  }
  // Offscreen audio: get duration, then seek to absolute position
  chrome.runtime.sendMessage({ action: 'getAudioStatus' }, (resp) => {
    if (chrome.runtime.lastError || !resp || !resp.duration) return;
    const seekTo = pct * resp.duration - resp.currentTime;
    chrome.runtime.sendMessage({ action: 'seekSound', offset: seekTo }, () => void chrome.runtime.lastError);
    setTimeout(pollAudioStatus, 100);
  });
});

// Listen for audio state changes from background
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'audioStarted') showPlayerBar();
  if (msg.action === 'audioStopped') hidePlayerBar();
  if (msg.action === 'audioPaused') {
    isPlayerPaused = true;
    iconPause.style.display = 'none';
    iconPlay.style.display = '';
    stopPlayerPoll();
  }
  if (msg.action === 'audioResumed') {
    isPlayerPaused = false;
    iconPause.style.display = '';
    iconPlay.style.display = 'none';
    startPlayerPoll();
  }
});

// Check if audio is already playing when popup opens
chrome.runtime.sendMessage({ action: 'getAudioStatus' }, (resp) => {
  if (chrome.runtime.lastError || !resp) return;
  if (resp.type && VOLUME_KEYS[resp.type]) {
    currentPlayingType = resp.type;
    syncPlayerVolumeUI();
  }
  if (resp.playing) {
    showPlayerBar();
  } else if (resp.paused && resp.currentTime > 0) {
    showPlayerBar();
    isPlayerPaused = true;
    iconPause.style.display = 'none';
    iconPlay.style.display = '';
    stopPlayerPoll();
    // Show last known position
    const pct = resp.duration > 0 ? (resp.currentTime / resp.duration) * 100 : 0;
    playerProgressFill.style.width = pct + '%';
    playerTimeCurrent.textContent = formatTime(resp.currentTime);
    playerTimeDuration.textContent = formatTime(resp.duration);
  }
});

// ─── State ──────────────────────────────────
let selectedDhikr = 'SubhanAllah';
let isRunning  = false;
let countdownInterval = null;
let carouselIndex = 0;
let userInteracted = false; // don't auto-play on load
let shuffleInterval = null; // auto-rotate carousel when running
let popupJustFired = false; // prevent double-fire when popup detects timer=0

// Carousel card size constant (matches CSS .dhikr-card width)
const CARD_W = 150;

// ─── Hijri Date (Umm al-Qura calendar via Intl API) ──
function displayHijriDate() {
  try {
    const now = new Date();
    const arDate = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }).format(now);
    const enDate = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }).format(now);

    document.getElementById('hijriBannerAr').textContent = arDate;
    document.getElementById('hijriBannerEn').textContent = enDate;
  } catch (e) {
    // Hide banner if Intl Islamic calendar not supported
    document.getElementById('hijriBanner').style.display = 'none';
  }
}

// ─── Initialize ─────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  displayHijriDate();
  loadStats();
  goToSlide(0);          // position carousel before settings load
  // Set version from manifest (avoid hardcoded mismatch)
  const versionEl = document.getElementById('settingsVersion');
  if (versionEl) versionEl.textContent = chrome.runtime.getManifest().version;
  loadSettings(() => {
    checkAlarmState();

    // Handle URL params when opened as tab (for file picker)
    const params = new URLSearchParams(window.location.search);
    if (params.get('settings') === '1') {
      settingsOverlay.classList.add('open');
      settingsToggleBtn.classList.add('active');
    }
    if (params.get('section')) {
      const section = params.get('section');
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
      const tabBtn = document.querySelector('.tab-btn[data-tab="' + section + '"]');
      const tabContent = document.getElementById('tab-' + section);
      if (tabBtn) tabBtn.classList.add('active');
      if (tabContent) tabContent.classList.add('active');
    }
  });
});

/* =============================================
   DHIKR CAROUSEL
   Swipe through circular cards to pick dhikr
   ============================================= */

// Build dot indicators (rebuilt whenever the card set changes)
let dots = [];
function buildDots() {
  carouselDots.innerHTML = '';
  dhikrCards.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.className = 'carousel-dot' + (i === carouselIndex ? ' active' : '');
    dot.addEventListener('click', () => { userInteracted = true; goToSlide(i); });
    carouselDots.appendChild(dot);
  });
  dots = carouselDots.querySelectorAll('.carousel-dot');
}
buildDots();

// Escape user text before injecting into card markup
function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

// Render user-added custom dhikr as extra carousel cards
function renderCustomDhikrCards(list) {
  carouselTrack.querySelectorAll('.dhikr-card.custom').forEach(c => c.remove());
  (list || []).forEach(c => {
    if (!c || !c.name) return;
    const card = document.createElement('div');
    card.className = 'dhikr-card custom';
    card.dataset.value = c.name;
    card.innerHTML =
      '<span class="dhikr-arabic">' + escapeHtml(c.arabic || c.name) + '</span>' +
      '<span class="dhikr-english">' + escapeHtml(c.name) + '</span>' +
      '<span class="dhikr-meaning">' + escapeHtml(c.meaning || '') + '</span>';
    carouselTrack.appendChild(card);
  });
  dhikrCards = carouselTrack.querySelectorAll('.dhikr-card');
  dhikrCards.forEach((card, i) => {
    if (card.classList.contains('custom') && !card.dataset.bound) {
      card.dataset.bound = '1';
      card.addEventListener('click', () => { userInteracted = true; goToSlide(i); });
    }
  });
  buildDots();
  // The card count may have shrunk (a custom dhikr was removed) — keep the
  // carousel index in range and re-center so nothing points at a gone card.
  if (carouselIndex >= dhikrCards.length) carouselIndex = Math.max(0, dhikrCards.length - 1);
  goToSlide(carouselIndex, true);
}

function goToSlide(index, silent) {
  // Clamp to a valid card (the list shrinks when custom dhikr are removed)
  if (!dhikrCards.length) return;
  if (index < 0) index = 0;
  if (index >= dhikrCards.length) index = dhikrCards.length - 1;
  carouselIndex = index;

  // Center the chosen card in the viewport
  const viewportW = carouselTrack.parentElement.offsetWidth || 260;
  const offset = index * CARD_W - (viewportW / 2 - CARD_W / 2);
  carouselTrack.style.transform = `translateX(${-offset}px)`;

  // Update active states
  dhikrCards.forEach((c, i) => c.classList.toggle('active', i === index));
  dots.forEach((d, i) => d.classList.toggle('active', i === index));

  // In silent mode (auto-shuffle rotation) just move the carousel — don't
  // persist selectedDhikr or flash a toast. In shuffle mode the background
  // picks the dhikr independently, so persisting here is pointless churn.
  if (silent) return;

  // Select the dhikr and play audio preview
  const value = dhikrCards[index].dataset.value;
  selectDhikr(value);
  if (userInteracted) playPreview(value);
}

carouselPrev.addEventListener('click', () => {
  userInteracted = true;
  goToSlide(carouselIndex <= 0 ? dhikrCards.length - 1 : carouselIndex - 1);
});
carouselNext.addEventListener('click', () => {
  userInteracted = true;
  goToSlide(carouselIndex >= dhikrCards.length - 1 ? 0 : carouselIndex + 1);
});

// Click on any card to select it
dhikrCards.forEach((card, i) => {
  card.addEventListener('click', () => { userInteracted = true; goToSlide(i); });
});

// Touch swipe support
let touchStartX = 0;
carouselTrack.addEventListener('touchstart', (e) => {
  touchStartX = e.touches[0].clientX;
}, { passive: true });
carouselTrack.addEventListener('touchend', (e) => {
  const diff = touchStartX - e.changedTouches[0].clientX;
  if (Math.abs(diff) > 40) {
    userInteracted = true;
    if (diff > 0) carouselNext.click();
    else carouselPrev.click();
  }
}, { passive: true });

function selectDhikr(value) {
  selectedDhikr = value;

  // Save immediately so background.js uses this dhikr
  chrome.storage.local.set({ selectedDhikr: value });

  // If timer is running, update the label and show confirmation
  if (isRunning) {
    chrome.storage.local.get(['timerMinutes'], (data) => {
      const mins = data.timerMinutes || 30;
      const label = shuffleToggle.checked ? 'Shuffle' : value;
      countdownLabel.textContent = `Every ${mins} min  –  ${label}`;
    });
    countdownStatus.textContent = 'DHIKR UPDATED!';
    setTimeout(() => {
      countdownStatus.textContent = 'REMINDER ON';
    }, 1500);
  }
}

/* =============================================
   TIMER / REMINDER CONTROLS
   ============================================= */

// Quick select buttons
quickBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    minutesInput.value = parseInt(btn.dataset.min, 10);
    quickBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

minutesInput.addEventListener('input', () => {
  quickBtns.forEach(b => b.classList.remove('active'));
  quickBtns.forEach(b => {
    if (parseInt(b.dataset.min, 10) === parseInt(minutesInput.value, 10)) {
      b.classList.add('active');
    }
  });
});

// ─── START REMINDER ─────────────────────────
startBtn.addEventListener('click', () => {
  const minutes = parseInt(minutesInput.value, 10);
  if (!minutes || minutes < 1) {
    countdownStatus.textContent = 'Enter at least 1 minute!';
    return;
  }
  if (minutes > 1440) {
    countdownStatus.textContent = 'Max is 1440 minutes (24h)!';
    return;
  }

  const soundOn = soundToggle.checked;

  chrome.storage.local.set({
    timerMinutes: minutes,
    selectedDhikr: selectedDhikr,
    soundEnabled: soundOn,
    shuffleMode: shuffleToggle.checked,
    timerActive: true
  }, () => {
    chrome.alarms.clear('tasbeehReminder', () => {
      chrome.alarms.create('tasbeehReminder', {
        delayInMinutes: minutes,
        periodInMinutes: minutes
      });
      chrome.runtime.sendMessage({ action: 'timerStarted' }, () => void chrome.runtime.lastError);
      const label = shuffleToggle.checked ? 'Shuffle' : selectedDhikr;
      setRunningUI(minutes, label);
    });
  });
});

// ─── STOP REMINDER ──────────────────────────
stopBtn.addEventListener('click', () => {
  chrome.alarms.clear('tasbeehReminder', () => {
    chrome.storage.local.set({ timerActive: false });
    chrome.runtime.sendMessage({ action: 'timerStopped' }, () => void chrome.runtime.lastError);
    setStoppedUI();
  });
});

// ─── TEST NOTIFICATION ──────────────────────
testBtn.addEventListener('click', () => {
  chrome.storage.local.set({
    selectedDhikr: selectedDhikr,
    soundEnabled: soundToggle.checked
  }, () => {
    // Send notification to background (background handles audio via offscreen)
    chrome.runtime.sendMessage({ action: 'testNotification' }, () => {
      void chrome.runtime.lastError;
    });

    testBtn.textContent = `Sent: ${selectedDhikr}`;
    testBtn.disabled = true;
    setTimeout(() => {
      testBtn.textContent = 'Test Notification Now';
      testBtn.disabled = false;
    }, 3000);
  });
});

// ─── Sound Toggle ───────────────────────────
soundToggle.addEventListener('change', () => {
  chrome.storage.local.set({ soundEnabled: soundToggle.checked });
});

// ─── Shuffle Toggle ─────────────────────────
shuffleToggle.addEventListener('change', () => {
  chrome.storage.local.set({ shuffleMode: shuffleToggle.checked });
  // Update label and carousel shuffle when running
  if (isRunning) {
    chrome.storage.local.get(['timerMinutes'], (data) => {
      const mins = data.timerMinutes || 30;
      countdownLabel.textContent = shuffleToggle.checked
        ? `Every ${mins} min  –  Shuffle`
        : `Every ${mins} min  –  ${selectedDhikr}`;
    });
    if (shuffleToggle.checked) startCarouselShuffle();
    else stopCarouselShuffle();
  }
});

/* =============================================
   TIMER UI STATE
   ============================================= */

function setRunningUI(minutes, dhikr) {
  isRunning = true;
  countdownBox.classList.add('active');
  countdownBox.classList.remove('off');
  countdownStatus.textContent = 'REMINDER ON';
  countdownLabel.textContent = `Every ${minutes} min  –  ${dhikr || selectedDhikr}`;

  startBtn.disabled = true;
  startBtn.textContent = 'Running...';
  stopBtn.disabled = false;
  minutesInput.disabled = true;
  quickBtns.forEach(b => b.disabled = true);

  countdownProgress.style.strokeDasharray = CIRCLE_CIRCUMFERENCE;
  startLiveCountdown();

  // Auto-shuffle carousel while running (if shuffle is on)
  startCarouselShuffle();
}

function setStoppedUI() {
  isRunning = false;
  countdownBox.classList.remove('active');
  countdownBox.classList.add('off');
  countdownStatus.textContent = 'Reminder is OFF';
  countdownTimer.textContent = '--:--';
  countdownLabel.textContent = '';
  countdownProgress.style.strokeDashoffset = CIRCLE_CIRCUMFERENCE;

  startBtn.disabled = false;
  startBtn.textContent = 'Start Reminder';
  stopBtn.disabled = true;
  minutesInput.disabled = false;
  quickBtns.forEach(b => b.disabled = false);

  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  stopCarouselShuffle();
}

// ─── Carousel Auto-Shuffle ──────────────────
function startCarouselShuffle() {
  stopCarouselShuffle();
  if (!shuffleToggle.checked) return;

  shuffleInterval = setInterval(() => {
    // Pick a random card different from current
    let next;
    do {
      next = Math.floor(Math.random() * dhikrCards.length);
    } while (next === carouselIndex && dhikrCards.length > 1);

    // Slide to it silently — no audio, no storage write, no toast
    goToSlide(next, true);
  }, 40000);
}

function stopCarouselShuffle() {
  if (shuffleInterval) {
    clearInterval(shuffleInterval);
    shuffleInterval = null;
  }
}

function startLiveCountdown() {
  if (countdownInterval) clearInterval(countdownInterval);

  // Cache timerMinutes once to avoid reading storage every second
  const cachedMinutes = parseInt(minutesInput.value, 10) || 30;

  function tick() {
    chrome.alarms.get('tasbeehReminder', (alarm) => {
      if (!alarm) { setStoppedUI(); return; }
      let diff = alarm.scheduledTime - Date.now();
      if (diff <= 0) {
        countdownTimer.textContent = '00:00';
        countdownProgress.style.strokeDashoffset = 0;
        countdownTimer.classList.add('firing');
        setTimeout(() => countdownTimer.classList.remove('firing'), 1500);

        // Popup detected timer fired — background handles notification + audio via offscreen
        // Just reset popupJustFired flag so UI stays in sync
        if (!popupJustFired) {
          popupJustFired = true;
          setTimeout(() => { popupJustFired = false; }, (cachedMinutes * 60000) - 5000);
        }
        return;
      }

      const totalMs = cachedMinutes * 60000;
      const elapsed = totalMs - diff;
      const progress = Math.min(elapsed / totalMs, 1);
      const offset = CIRCLE_CIRCUMFERENCE * (1 - progress);
      countdownProgress.style.strokeDashoffset = offset;

      const h = Math.floor(diff / 3600000); diff %= 3600000;
      const m = Math.floor(diff / 60000);   diff %= 60000;
      const s = Math.floor(diff / 1000);
      countdownTimer.textContent = h > 0
        ? `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
        : `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    });
  }

  tick();
  countdownInterval = setInterval(tick, 1000);
}

function checkAlarmState() {
  chrome.alarms.get('tasbeehReminder', (alarm) => {
    if (alarm) {
      chrome.storage.local.get(['timerMinutes', 'selectedDhikr', 'shuffleMode'], (data) => {
        const mins = data.timerMinutes || 30;
        const dhikr = data.selectedDhikr || 'SubhanAllah';
        selectedDhikr = dhikr;
        const label = data.shuffleMode !== false ? 'Shuffle' : dhikr;
        setRunningUI(mins, label);
      });
    } else {
      setStoppedUI();
    }
  });
}

/* =============================================
   DARK MODE (Auto: Maghrib→Fajr = dark, Fajr→Maghrib = light)
   ============================================= */

function applyAutoDarkMode() {
  chrome.storage.local.get(['salahTimesCache'], (result) => {
    const cache = result.salahTimesCache;
    if (!cache || !cache.timings || !cache.timings.Fajr || !cache.timings.Maghrib) {
      // No prayer times cached — fallback to 6pm-6am
      const hour = new Date().getHours();
      const isDark = hour >= 18 || hour < 6;
      setDarkMode(isDark);
      return;
    }
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const fajrMins = timeToMinutes(cache.timings.Fajr);
    const maghribMins = timeToMinutes(cache.timings.Maghrib);
    // Dark = after Maghrib OR before Fajr
    const isDark = nowMins >= maghribMins || nowMins < fajrMins;
    setDarkMode(isDark);
  });
}

function timeToMinutes(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function setDarkMode(isDark) {
  document.body.classList.toggle('dark', isDark);
  darkModeToggle.textContent = isDark ? '🌙' : '☀️';
  chrome.storage.local.set({ darkMode: isDark });
  updateExtensionIcon(isDark);
}

function updateExtensionIcon(isDark) {
  const sizes = [16, 48, 128];
  const imageData = {};

  let loaded = 0;
  sizes.forEach(size => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      if (!isDark) {
        // Light mode: white/light background with blue tint
        ctx.fillStyle = '#e8f4fd';
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.fill();

        // Draw icon slightly smaller and centered
        const pad = Math.round(size * 0.1);
        ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);

        // Apply light blue overlay for blending
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = '#4997d0';
        ctx.fillRect(0, 0, size, size);
        ctx.globalCompositeOperation = 'source-over';
      } else {
        // Dark mode: use original icon as-is
        ctx.drawImage(img, 0, 0, size, size);
      }

      imageData[size] = ctx.getImageData(0, 0, size, size);
      loaded++;
      if (loaded === sizes.length) {
        chrome.action.setIcon({ imageData }).catch(() => {});
      }
    };
    img.src = chrome.runtime.getURL('icons/icon' + size + '.png');
  });
}

darkModeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  darkModeToggle.textContent = isDark ? '🌙' : '☀️';
  chrome.storage.local.set({ darkMode: isDark, darkModeManual: true });
  updateExtensionIcon(isDark);
  // Disable auto mode when user manually toggles
  if (settingsAutoTheme) {
    settingsAutoTheme.checked = false;
    autoThemeHint.textContent = 'Auto disabled — use 🌙/☀️ button in header to switch theme.';
  }
});

/* =============================================
   SETTINGS OVERLAY PANEL
   ============================================= */

const settingsOverlay     = document.getElementById('settingsOverlay');
const settingsToggleBtn   = document.getElementById('settingsToggleBtn');
const settingsCloseBtn    = document.getElementById('settingsCloseBtn');
const settingsSound       = document.getElementById('settingsSound');
const settingsShuffle     = document.getElementById('settingsShuffle');
const settingsSalahNotify = document.getElementById('settingsSalahNotify');
const settingsAzan        = document.getElementById('settingsAzan');
const settingsAutoTheme   = document.getElementById('settingsAutoTheme');
const autoThemeHint       = document.getElementById('autoThemeHint');
const resetAllBtn         = document.getElementById('resetAllBtn');
const settingsResetMsg    = document.getElementById('settingsResetMsg');

// Open/Close settings panel
settingsToggleBtn.addEventListener('click', () => {
  settingsOverlay.classList.toggle('open');
  settingsToggleBtn.classList.toggle('active', settingsOverlay.classList.contains('open'));
});
settingsCloseBtn.addEventListener('click', () => {
  settingsOverlay.classList.remove('open');
  settingsToggleBtn.classList.remove('active');
});
// Close on overlay backdrop click
settingsOverlay.addEventListener('click', (e) => {
  if (e.target === settingsOverlay) {
    settingsOverlay.classList.remove('open');
    settingsToggleBtn.classList.remove('active');
  }
});

settingsAutoTheme.addEventListener('change', () => {
  const isAuto = settingsAutoTheme.checked;
  if (isAuto) {
    chrome.storage.local.remove('darkModeManual');
    autoThemeHint.textContent = 'Theme switches automatically at Fajr and Maghrib. Turn off to keep your current theme.';
    applyAutoDarkMode();
  } else {
    chrome.storage.local.set({ darkModeManual: true });
    autoThemeHint.textContent = 'Auto disabled — use 🌙/☀️ button in header to switch theme.';
  }
});

// Sound from settings (syncs with dhikr tab)
settingsSound.addEventListener('change', () => {
  soundToggle.checked = settingsSound.checked;
  chrome.storage.local.set({ soundEnabled: settingsSound.checked });
});

// Shuffle from settings (syncs with dhikr tab)
settingsShuffle.addEventListener('change', () => {
  shuffleToggle.checked = settingsShuffle.checked;
  chrome.storage.local.set({ shuffleMode: settingsShuffle.checked });
  shuffleToggle.dispatchEvent(new Event('change'));
});

// Prayer notifications from settings (syncs with salah tab)
settingsSalahNotify.addEventListener('change', () => {
  chrome.storage.local.set({ salahNotifyEnabled: settingsSalahNotify.checked });
  const salahToggle = document.getElementById('salahNotifyToggle');
  if (salahToggle) salahToggle.checked = settingsSalahNotify.checked;
  chrome.runtime.sendMessage({ action: 'salahConfigUpdated' }, () => void chrome.runtime.lastError);
});

// Azan sound from settings (syncs with salah tab)
settingsAzan.addEventListener('change', () => {
  chrome.storage.local.set({ azanSoundEnabled: settingsAzan.checked });
  const azanToggle = document.getElementById('azanSoundToggle');
  if (azanToggle) azanToggle.checked = settingsAzan.checked;
});

// ─── Custom Sound Upload Helper ─────────────
// Detect if running as popup (not a tab)
const isPopupView = !window.location.search.includes('tab=1');

function setupCustomSound(prefix, dataKey, nameKey, defaultLabel, volType) {
  volType = volType || 'dhikr';
  const btn     = document.getElementById(prefix + 'Btn');
  const fileEl  = document.getElementById(prefix + 'File');
  const nameEl  = document.getElementById(prefix + 'Name');
  const actions = document.getElementById(prefix + 'Actions');
  const preview = document.getElementById(prefix + 'Preview');
  const remove  = document.getElementById(prefix + 'Remove');

  btn.addEventListener('click', () => {
    if (isPopupView) {
      // Popup closes when file picker opens — reopen as a tab instead
      const activeTab = document.querySelector('.tab-btn.active');
      const section = activeTab ? activeTab.dataset.tab : 'dhikr';
      const settingsOpen = settingsOverlay.classList.contains('open') ? '&settings=1' : '';
      chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?tab=1&section=' + section + settingsOpen) });
      return;
    }
    fileEl.click();
  });

  fileEl.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      nameEl.textContent = 'File too large (max 5MB)';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const obj = {};
      obj[dataKey] = reader.result;
      obj[nameKey] = file.name;
      chrome.storage.local.set(obj, () => {
        if (chrome.runtime.lastError) {
          console.error('Storage save failed:', chrome.runtime.lastError);
          nameEl.textContent = 'Save failed – try a smaller file';
          nameEl.style.color = '#e74c3c';
          setTimeout(() => { nameEl.style.color = ''; }, 3000);
          return;
        }
        nameEl.textContent = file.name;
        nameEl.classList.add('has-file');
        actions.style.display = 'flex';
      });
    };
    reader.onerror = () => {
      nameEl.textContent = 'Could not read that file';
      nameEl.style.color = '#e74c3c';
      setTimeout(() => { nameEl.style.color = ''; }, 3000);
    };
    reader.readAsDataURL(file);
  });

  if (preview) {
    preview.addEventListener('click', () => {
      chrome.storage.local.get([dataKey], (data) => {
        if (data[dataKey]) {
          if (previewAudio) { previewAudio.pause(); previewAudio = null; }
          previewAudio = new Audio(data[dataKey]);
          setPlayingType(volType);
          previewAudio.volume = getVol(volType);
          previewAudio.addEventListener('ended', hideStopBtn);
          previewAudio.play().then(() => showStopBtn()).catch(() => showAudioError());
        }
      });
    });
  }

  remove.addEventListener('click', () => {
    chrome.storage.local.remove([dataKey, nameKey], () => {
      nameEl.textContent = defaultLabel;
      nameEl.classList.remove('has-file');
      actions.style.display = 'none';
      fileEl.value = '';
    });
  });

  return { nameEl, actions };
}

// ─── Per-Dhikr Custom Sound Setup ────────────
const DHIKR_LIST = [
  { key: 'SubhanAllah', label: 'SubhanAllah' },
  { key: 'Alhamdulillah', label: 'Alhamdulillah' },
  { key: 'Allahu Akbar', label: 'Allahu Akbar' },
  { key: 'Astaghfirullah', label: 'Astaghfirullah' },
  { key: 'La ilaha illa Allah', label: 'La ilaha illa Allah' },
  { key: 'La hawla wa la quwwata illa billah', label: 'La hawla wa la quwwata...' },
  { key: 'SubhanAllah wa bihamdihi', label: 'SubhanAllah wa bihamdihi' },
  { key: "Hasbunallahu wa ni'mal wakeel", label: "Hasbunallahu wa ni'mal wakeel" },
  { key: 'Allahumma salli ala Muhammad', label: 'Allahumma salli ala Muhammad' }
];

function dhikrSoundStorageKey(dhikrKey) {
  // Create a safe storage key from dhikr name
  return 'dhikrSound_' + dhikrKey.replace(/[^a-zA-Z]/g, '_');
}
function dhikrSoundNameKey(dhikrKey) {
  return 'dhikrSoundName_' + dhikrKey.replace(/[^a-zA-Z]/g, '_');
}

// Stop a per-dhikr / custom-dhikr preview and reset its button.
function stopPreviewAudio(btn) {
  if (previewAudio) { previewAudio.pause(); previewAudio = null; }
  if (btn) { btn.textContent = '\u25B6'; btn.classList.remove('playing'); }
  hideStopBtn();
}

function playPreviewAudio(src, btn) {
  // Stop any notification audio currently playing via the background/offscreen
  // player, so the preview doesn't overlap with an in-progress azan/mulk/dhikr.
  chrome.runtime.sendMessage({ action: 'stopSound' }, () => void chrome.runtime.lastError);

  // Stop any existing preview
  if (previewAudio) { previewAudio.pause(); previewAudio = null; }
  // Reset any other playing buttons
  document.querySelectorAll('.per-dhikr-play.playing, .custom-dhikr-btn.playing').forEach(b => {
    b.textContent = '\u25B6';
    b.classList.remove('playing');
  });

  previewAudio = new Audio(src);
  setPlayingType('dhikr');
  previewAudio.volume = getVol('dhikr');
  btn.textContent = '\u25A0'; // square = stop
  btn.classList.add('playing');

  previewAudio.play().then(() => {
    showStopBtn();
  }).catch(() => {
    btn.textContent = '\u25B6';
    btn.classList.remove('playing');
  });

  previewAudio.addEventListener('ended', () => stopPreviewAudio(btn));
}

function buildPerDhikrSoundList() {
  const container = document.getElementById('perDhikrSoundList');
  if (!container) return;
  container.innerHTML = '';

  DHIKR_LIST.forEach(({ key, label }) => {
    const dataKey = dhikrSoundStorageKey(key);
    const nameKey = dhikrSoundNameKey(key);

    const row = document.createElement('div');
    row.className = 'per-dhikr-row';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'per-dhikr-name';
    nameSpan.textContent = label;

    const fileLabel = document.createElement('span');
    fileLabel.className = 'per-dhikr-file';
    fileLabel.textContent = 'Default';
    fileLabel.id = 'pds-label-' + dataKey;

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'audio/*';
    fileInput.style.display = 'none';

    const chooseBtn = document.createElement('button');
    chooseBtn.className = 'btn btn-outline btn-sm';
    chooseBtn.textContent = 'Choose';
    chooseBtn.addEventListener('click', () => {
      if (isPopupView) {
        const settingsOpen = settingsOverlay.classList.contains('open') ? '&settings=1' : '';
        chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?tab=1&section=dhikr' + settingsOpen) });
        return;
      }
      fileInput.click();
    });

    const playBtn = document.createElement('button');
    playBtn.className = 'per-dhikr-play';
    playBtn.textContent = '\u25B6';
    playBtn.title = 'Test sound';
    playBtn.addEventListener('click', () => {
      // Toggle: if this button is already playing, stop instead of restarting.
      if (playBtn.classList.contains('playing')) { stopPreviewAudio(playBtn); return; }
      chrome.storage.local.get([dataKey], (data) => {
        const src = data[dataKey] || null;
        if (!src) {
          // Play the default built-in audio
          const defaultSrc = chrome.runtime.getURL(
            window.DHIKR_AUDIO && window.DHIKR_AUDIO[key] ? window.DHIKR_AUDIO[key]
            : 'audio/subhanallah.mp3'
          );
          playPreviewAudio(defaultSrc, playBtn);
        } else {
          playPreviewAudio(src, playBtn);
        }
      });
    });

    const removeBtn = document.createElement('button');
    removeBtn.className = 'per-dhikr-remove';
    removeBtn.textContent = '\u00D7';
    removeBtn.title = 'Remove custom sound';
    removeBtn.addEventListener('click', () => {
      chrome.storage.local.remove([dataKey, nameKey], () => {
        fileLabel.textContent = 'Default';
        fileLabel.classList.remove('has-file');
        removeBtn.classList.remove('visible');
        playBtn.classList.remove('visible');
        fileInput.value = '';
      });
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        fileLabel.textContent = 'Too large!';
        setTimeout(() => { fileLabel.textContent = 'Default'; }, 2000);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const obj = {};
        obj[dataKey] = reader.result;
        obj[nameKey] = file.name;
        chrome.storage.local.set(obj, () => {
          if (chrome.runtime.lastError) {
            fileLabel.textContent = 'Save failed';
            setTimeout(() => { fileLabel.textContent = 'Default'; }, 2000);
            return;
          }
          fileLabel.textContent = file.name;
          fileLabel.classList.add('has-file');
          removeBtn.classList.add('visible');
          playBtn.classList.add('visible');
          // Flash saved confirmation
          chooseBtn.textContent = 'Saved!';
          chooseBtn.style.borderColor = 'var(--accent)';
          chooseBtn.style.color = 'var(--accent)';
          setTimeout(() => {
            chooseBtn.textContent = 'Choose';
            chooseBtn.style.borderColor = '';
            chooseBtn.style.color = '';
          }, 2000);
        });
      };
      reader.onerror = () => {
        fileLabel.textContent = 'Read failed';
        setTimeout(() => { fileLabel.textContent = 'Default'; }, 2000);
      };
      reader.readAsDataURL(file);
    });

    row.appendChild(nameSpan);
    row.appendChild(fileLabel);
    row.appendChild(playBtn);
    row.appendChild(chooseBtn);
    row.appendChild(fileInput);
    row.appendChild(removeBtn);
    container.appendChild(row);
  });
}

buildPerDhikrSoundList();

// Salah custom sound
const salahSoundUI = setupCustomSound(
  'customSalahSound', 'customSalahSoundData', 'customSalahSoundFileName', 'Default (Azan)', 'azan'
);

// Mulk custom sound
const mulkSoundUI = setupCustomSound(
  'customMulkSound', 'customMulkSoundData', 'customMulkSoundFileName', 'Default (Surah Al-Mulk)', 'mulk'
);

// ─── Surah Al-Mulk Reminder ─────────────────
const mulkReminderToggle = document.getElementById('mulkReminderToggle');
const mulkTimeRow        = document.getElementById('mulkTimeRow');
const mulkTimeInput      = document.getElementById('mulkTimeInput');
const mulkSaveBtn        = document.getElementById('mulkSaveBtn');
const mulkStatus         = document.getElementById('mulkStatus');

mulkReminderToggle.addEventListener('change', () => {
  const enabled = mulkReminderToggle.checked;
  mulkTimeRow.style.display = enabled ? 'flex' : 'none';
  if (!enabled) {
    // Disable reminder
    chrome.storage.local.set({ mulkReminderEnabled: false });
    chrome.alarms.clear('mulkReminder');
    mulkStatus.style.display = 'none';
  }
});

mulkSaveBtn.addEventListener('click', () => {
  const time = mulkTimeInput.value; // "HH:MM"
  if (!time) return;
  chrome.storage.local.set({
    mulkReminderEnabled: true,
    mulkReminderTime: time
  }, () => {
    // Schedule via background
    chrome.runtime.sendMessage({ action: 'scheduleMulkReminder', time: time }, () => void chrome.runtime.lastError);
    mulkStatus.textContent = 'Reminder set for ' + time + ' daily';
    mulkStatus.className = 'mulk-status saved';
    mulkStatus.style.display = 'block';
    setTimeout(() => {
      mulkStatus.className = 'mulk-status active';
      mulkStatus.textContent = 'Active — daily at ' + time;
    }, 2000);
  });
});

// ─── Test Mulk Notification ─────────────────
const testMulkBtn = document.getElementById('testMulkBtn');
if (testMulkBtn) testMulkBtn.addEventListener('click', () => {
  // Play mulk audio directly from popup
  chrome.storage.local.get(['customMulkSoundData', 'mulkSpeed'], (snd) => {
    let audioUrl;
    if (snd && snd.customMulkSoundData) {
      audioUrl = snd.customMulkSoundData;
    } else {
      audioUrl = chrome.runtime.getURL('audio/surah-al-mulk.mp3');
    }
    if (previewAudio) { previewAudio.pause(); previewAudio = null; }
    previewAudio = new Audio(audioUrl);
    setPlayingType('mulk');
    previewAudio.volume = getVol('mulk');
    previewAudio.playbackRate = (snd.mulkSpeed && snd.mulkSpeed > 0) ? snd.mulkSpeed : 1;
    previewAudio.play().then(() => {
      showStopBtn();
      testMulkBtn.textContent = 'Playing...';
      setTimeout(() => { testMulkBtn.textContent = 'Test Mulk Notification'; }, 3000);
    }).catch((err) => {
      console.error('[popup] Mulk test audio failed:', err);
      testMulkBtn.textContent = 'Audio failed!';
      setTimeout(() => { testMulkBtn.textContent = 'Test Mulk Notification'; }, 3000);
    });
    previewAudio.addEventListener('ended', () => {
      hideStopBtn();
      testMulkBtn.textContent = 'Test Mulk Notification';
    });
  });
});

// ─── Azkar Morning / Night ────────────────────

// Morning Azkar custom sound
const azkarMorningSoundUI = setupCustomSound(
  'customAzkarMorningSound', 'customAzkarMorningSoundData', 'customAzkarMorningSoundFileName', 'Default (notification only)', 'azkar'
);
// Night Azkar custom sound
const azkarNightSoundUI = setupCustomSound(
  'customAzkarNightSound', 'customAzkarNightSoundData', 'customAzkarNightSoundFileName', 'Default (notification only)', 'azkar'
);

// Morning Azkar toggle + save
const azkarMorningToggle = document.getElementById('azkarMorningToggle');
const azkarMorningBody = document.getElementById('azkarMorningBody');
const azkarMorningTimeInput = document.getElementById('azkarMorningTimeInput');
const azkarMorningSaveBtn = document.getElementById('azkarMorningSaveBtn');
const azkarMorningStatus = document.getElementById('azkarMorningStatus');

azkarMorningToggle.addEventListener('change', () => {
  const enabled = azkarMorningToggle.checked;
  azkarMorningBody.style.display = enabled ? 'block' : 'none';
  if (!enabled) {
    chrome.storage.local.set({ azkarMorningEnabled: false });
    chrome.alarms.clear('azkarMorningReminder');
    azkarMorningStatus.style.display = 'none';
  }
});

azkarMorningSaveBtn.addEventListener('click', () => {
  const time = azkarMorningTimeInput.value;
  if (!time) return;
  chrome.storage.local.set({
    azkarMorningEnabled: true,
    azkarMorningTime: time
  }, () => {
    chrome.runtime.sendMessage({ action: 'scheduleAzkarReminder', type: 'morning', time: time }, () => void chrome.runtime.lastError);
    azkarMorningStatus.textContent = 'Reminder set for ' + time + ' daily';
    azkarMorningStatus.className = 'azkar-status saved';
    azkarMorningStatus.style.display = 'block';
    setTimeout(() => {
      azkarMorningStatus.className = 'azkar-status active';
      azkarMorningStatus.textContent = 'Active — daily at ' + time;
    }, 2000);
  });
});

// Night Azkar toggle + save
const azkarNightToggle = document.getElementById('azkarNightToggle');
const azkarNightBody = document.getElementById('azkarNightBody');
const azkarNightTimeInput = document.getElementById('azkarNightTimeInput');
const azkarNightSaveBtn = document.getElementById('azkarNightSaveBtn');
const azkarNightStatus = document.getElementById('azkarNightStatus');

azkarNightToggle.addEventListener('change', () => {
  const enabled = azkarNightToggle.checked;
  azkarNightBody.style.display = enabled ? 'block' : 'none';
  if (!enabled) {
    chrome.storage.local.set({ azkarNightEnabled: false });
    chrome.alarms.clear('azkarNightReminder');
    azkarNightStatus.style.display = 'none';
  }
});

azkarNightSaveBtn.addEventListener('click', () => {
  const time = azkarNightTimeInput.value;
  if (!time) return;
  chrome.storage.local.set({
    azkarNightEnabled: true,
    azkarNightTime: time
  }, () => {
    chrome.runtime.sendMessage({ action: 'scheduleAzkarReminder', type: 'night', time: time }, () => void chrome.runtime.lastError);
    azkarNightStatus.textContent = 'Reminder set for ' + time + ' daily';
    azkarNightStatus.className = 'azkar-status saved';
    azkarNightStatus.style.display = 'block';
    setTimeout(() => {
      azkarNightStatus.className = 'azkar-status active';
      azkarNightStatus.textContent = 'Active — daily at ' + time;
    }, 2000);
  });
});

// Test Morning Azkar
const testAzkarMorningBtn = document.getElementById('testAzkarMorningBtn');
if (testAzkarMorningBtn) testAzkarMorningBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ action: 'testAzkarMorning' }, () => void chrome.runtime.lastError);
  testAzkarMorningBtn.textContent = 'Sent!';
  testAzkarMorningBtn.disabled = true;
  setTimeout(() => { testAzkarMorningBtn.textContent = 'Test Morning Azkar'; testAzkarMorningBtn.disabled = false; }, 3000);
});

// Test Night Azkar
const testAzkarNightBtn = document.getElementById('testAzkarNightBtn');
if (testAzkarNightBtn) testAzkarNightBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ action: 'testAzkarNight' }, () => void chrome.runtime.lastError);
  testAzkarNightBtn.textContent = 'Sent!';
  testAzkarNightBtn.disabled = true;
  setTimeout(() => { testAzkarNightBtn.textContent = 'Test Night Azkar'; testAzkarNightBtn.disabled = false; }, 3000);
});

// ─── Playback Speed Controls ─────────────────
const SPEED_STORAGE_KEYS = {
  azkarMorning: 'azkarMorningSpeed',
  azkarNight: 'azkarNightSpeed',
  mulk: 'mulkSpeed'
};
// Map a speed-control target to its playing-sound category.
const SPEED_TYPE = {
  azkarMorning: 'azkar',
  azkarNight: 'azkar',
  mulk: 'mulk'
};

document.querySelectorAll('.speed-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.target;
    const speed = parseFloat(btn.dataset.speed);
    const storageKey = SPEED_STORAGE_KEYS[target];
    if (!storageKey) return;

    // Update active state in same row
    btn.parentElement.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    // Save to storage (used when audio next starts)
    chrome.storage.local.set({ [storageKey]: speed });

    // Live update — if this category's audio is playing right now, apply immediately
    if (SPEED_TYPE[target] === currentPlayingType) {
      if (previewAudio) previewAudio.playbackRate = speed;
      chrome.runtime.sendMessage({ action: 'setSpeed', speed: speed }, () => void chrome.runtime.lastError);
    }
  });
});

// ─── Volume Control (per type + live player bar) ─────
const playerVolume      = document.getElementById('playerVolume');
const playerVolumeValue = document.getElementById('playerVolumeValue');

// Reflect a type's volume into its Settings slider + label.
function applyVolumeUI(type, vol) {
  vol = Math.max(0, Math.min(1, (typeof vol === 'number' && !isNaN(vol)) ? vol : 1));
  volumes[type] = vol;
  const pct = Math.round(vol * 100);
  const slider = document.querySelector('.volume-range[data-voltype="' + type + '"]');
  const label  = document.querySelector('.volume-value[data-volval="' + type + '"]');
  if (slider) slider.value = pct;
  if (label) label.textContent = pct + '%';
}

// Sync the live player-bar slider to the currently-playing type.
function syncPlayerVolumeUI() {
  const pct = Math.round(getVol(currentPlayingType) * 100);
  if (playerVolume) playerVolume.value = pct;
  if (playerVolumeValue) playerVolumeValue.textContent = pct + '%';
}

// Mark which category is playing so the player-bar slider controls the right volume.
function setPlayingType(type) {
  if (VOLUME_KEYS[type]) currentPlayingType = type;
  syncPlayerVolumeUI();
}

// Apply a new volume for a type: state + persist + live update of playing audio.
function setVolumeForType(type, vol) {
  vol = Math.max(0, Math.min(1, vol));
  volumes[type] = vol;
  chrome.storage.local.set({ [VOLUME_KEYS[type]]: vol });
  // If this type is the one currently playing, update live audio + preview.
  if (type === currentPlayingType) {
    if (previewAudio) previewAudio.volume = vol;
    chrome.runtime.sendMessage({ action: 'setVolume', volume: vol }, () => void chrome.runtime.lastError);
  }
}

// Settings sliders (one per type)
document.querySelectorAll('.volume-range[data-voltype]').forEach(slider => {
  const type = slider.dataset.voltype;
  slider.addEventListener('input', () => {
    const vol = parseInt(slider.value, 10) / 100;
    const label = document.querySelector('.volume-value[data-volval="' + type + '"]');
    if (label) label.textContent = Math.round(vol * 100) + '%';
    setVolumeForType(type, vol);
    if (type === currentPlayingType) syncPlayerVolumeUI();
  });
});

// Live player-bar slider — controls whatever is currently playing
if (playerVolume) {
  playerVolume.addEventListener('input', () => {
    const vol = parseInt(playerVolume.value, 10) / 100;
    if (playerVolumeValue) playerVolumeValue.textContent = Math.round(vol * 100) + '%';
    setVolumeForType(currentPlayingType, vol);
    applyVolumeUI(currentPlayingType, vol); // keep the Settings slider in sync too
  });
}

// Reset all — requires double-click confirmation
resetAllBtn.addEventListener('click', () => {
  if (!resetAllBtn.dataset.confirmed) {
    resetAllBtn.textContent = 'Are you sure? Click again to confirm';
    resetAllBtn.dataset.confirmed = 'true';
    setTimeout(() => {
      resetAllBtn.textContent = 'Reset All Settings';
      delete resetAllBtn.dataset.confirmed;
    }, 3000);
    return;
  }
  chrome.alarms.clearAll(() => {
    chrome.storage.local.clear(() => {
      settingsResetMsg.style.display = 'block';
      resetAllBtn.textContent = 'Reset All Settings';
      delete resetAllBtn.dataset.confirmed;
      setTimeout(() => {
        settingsResetMsg.style.display = 'none';
        location.reload();
      }, 1500);
    });
  });
});

// Keep settings toggles in sync when dhikr tab toggles change
soundToggle.addEventListener('change', () => {
  settingsSound.checked = soundToggle.checked;
});
shuffleToggle.addEventListener('change', () => {
  settingsShuffle.checked = shuffleToggle.checked;
});

/* =============================================
   LOAD SETTINGS FROM STORAGE
   ============================================= */

// ─── Jumu'ah (Friday) Reminder ───────────────
const jummahReminderToggle = document.getElementById('jummahReminderToggle');
const jummahTimeRow        = document.getElementById('jummahTimeRow');
const jummahTimeInput      = document.getElementById('jummahTimeInput');
const jummahSaveBtn        = document.getElementById('jummahSaveBtn');
const jummahStatus         = document.getElementById('jummahStatus');
const testJummahBtn        = document.getElementById('testJummahBtn');

jummahReminderToggle.addEventListener('change', () => {
  const enabled = jummahReminderToggle.checked;
  jummahTimeRow.style.display = enabled ? 'flex' : 'none';
  if (!enabled) {
    chrome.storage.local.set({ jummahReminderEnabled: false });
    chrome.runtime.sendMessage({ action: 'clearJummahReminder' }, () => void chrome.runtime.lastError);
    jummahStatus.style.display = 'none';
  }
});

jummahSaveBtn.addEventListener('click', () => {
  const time = jummahTimeInput.value;
  if (!time) return;
  chrome.storage.local.set({ jummahReminderEnabled: true, jummahReminderTime: time }, () => {
    chrome.runtime.sendMessage({ action: 'scheduleJummahReminder', time: time }, () => void chrome.runtime.lastError);
    jummahStatus.textContent = 'Active — Fridays at ' + time;
    jummahStatus.className = 'mulk-status active';
    jummahStatus.style.display = 'block';
  });
});

if (testJummahBtn) testJummahBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ action: 'testJummah' }, () => void chrome.runtime.lastError);
  testJummahBtn.textContent = 'Sent!';
  testJummahBtn.disabled = true;
  setTimeout(() => { testJummahBtn.textContent = "Test Jumu'ah Reminder"; testJummahBtn.disabled = false; }, 3000);
});

// ─── Next-Prayer Badge + Ramadan toggles ─────
const settingsPrayerBadge = document.getElementById('settingsPrayerBadge');
const settingsRamadanMode = document.getElementById('settingsRamadanMode');

settingsPrayerBadge.addEventListener('change', () => {
  chrome.storage.local.set({ prayerBadgeEnabled: settingsPrayerBadge.checked }, () => {
    chrome.runtime.sendMessage({ action: 'refreshBadge' }, () => void chrome.runtime.lastError);
  });
});

settingsRamadanMode.addEventListener('change', () => {
  chrome.storage.local.set({ ramadanModeEnabled: settingsRamadanMode.checked });
  if (typeof setRamadanMode === 'function') setRamadanMode(settingsRamadanMode.checked);
});

// ─── Custom Dhikr management ─────────────────
const customDhikrArabic  = document.getElementById('customDhikrArabic');
const customDhikrName     = document.getElementById('customDhikrName');
const customDhikrMeaning  = document.getElementById('customDhikrMeaning');
const customDhikrAddBtn   = document.getElementById('customDhikrAddBtn');
const customDhikrMsg      = document.getElementById('customDhikrMsg');
const customDhikrListEl   = document.getElementById('customDhikrList');

function showCustomDhikrMsg(text, isError) {
  customDhikrMsg.textContent = text;
  customDhikrMsg.style.display = 'block';
  customDhikrMsg.style.color = isError ? '#e74c3c' : '';
  setTimeout(() => { customDhikrMsg.style.display = 'none'; }, 2500);
}

function renderCustomDhikrSettings(list) {
  customDhikrListEl.innerHTML = '';
  const arr = Array.isArray(list) ? list : [];
  const nameKeys = arr.map(c => dhikrSoundNameKey(c.name));
  chrome.storage.local.get(nameKeys, (snd) => {
    arr.forEach((c, idx) => {
      customDhikrListEl.appendChild(
        buildCustomDhikrRow(c, idx, snd[dhikrSoundNameKey(c.name)] || '')
      );
    });
  });
}

// Build one custom-dhikr row with sound controls (mirrors per-dhikr sounds)
function buildCustomDhikrRow(c, idx, soundName) {
  const dataKey = dhikrSoundStorageKey(c.name);
  const nameKey = dhikrSoundNameKey(c.name);

  const row = document.createElement('div');
  row.className = 'custom-dhikr-item';

  const info = document.createElement('div');
  info.className = 'custom-dhikr-info';
  const ar = document.createElement('span');
  ar.className = 'custom-dhikr-ar';
  ar.textContent = c.arabic || c.name;
  const en = document.createElement('span');
  en.className = 'custom-dhikr-en';
  en.textContent = soundName ? (c.name + '  ·  ♪ ' + soundName) : c.name;
  info.appendChild(ar);
  info.appendChild(en);

  const actions = document.createElement('div');
  actions.className = 'custom-dhikr-actions';

  // Hidden file input
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'audio/*';
  fileInput.style.display = 'none';

  // Preview (only when a sound exists)
  const playBtn = document.createElement('button');
  playBtn.className = 'custom-dhikr-btn';
  playBtn.textContent = '▶';
  playBtn.title = 'Preview sound';
  playBtn.style.display = soundName ? '' : 'none';
  playBtn.addEventListener('click', () => {
    // Toggle: if this button is already playing, stop instead of restarting.
    if (playBtn.classList.contains('playing')) { stopPreviewAudio(playBtn); return; }
    chrome.storage.local.get([dataKey], (d) => {
      if (d[dataKey]) playPreviewAudio(d[dataKey], playBtn);
    });
  });

  // Choose sound
  const chooseBtn = document.createElement('button');
  chooseBtn.className = 'custom-dhikr-btn';
  chooseBtn.textContent = soundName ? '♪✓' : '♪';
  chooseBtn.title = 'Choose sound';
  chooseBtn.addEventListener('click', () => {
    if (isPopupView) {
      // File pickers close the small popup — open settings in a full tab instead
      chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?tab=1&section=dhikr&settings=1') });
      return;
    }
    fileInput.click();
  });

  // Remove sound (only when one exists)
  const removeSoundBtn = document.createElement('button');
  removeSoundBtn.className = 'custom-dhikr-btn';
  removeSoundBtn.textContent = '🔇';
  removeSoundBtn.title = 'Remove sound';
  removeSoundBtn.style.display = soundName ? '' : 'none';
  removeSoundBtn.addEventListener('click', () => {
    chrome.storage.local.remove([dataKey, nameKey], loadCustomDhikr);
  });

  // Delete dhikr
  const delBtn = document.createElement('button');
  delBtn.className = 'custom-dhikr-del';
  delBtn.textContent = '✕';
  delBtn.title = 'Remove dhikr';
  delBtn.addEventListener('click', () => removeCustomDhikr(idx));

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showCustomDhikrMsg('Sound too large (max 5MB).', true); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const obj = {};
      obj[dataKey] = reader.result;
      obj[nameKey] = file.name;
      chrome.storage.local.set(obj, () => {
        if (chrome.runtime.lastError) { showCustomDhikrMsg('Save failed — try a smaller file.', true); return; }
        showCustomDhikrMsg('Sound added!', false);
        loadCustomDhikr();
      });
    };
    reader.onerror = () => showCustomDhikrMsg('Could not read that file.', true);
    reader.readAsDataURL(file);
  });

  actions.appendChild(playBtn);
  actions.appendChild(chooseBtn);
  actions.appendChild(removeSoundBtn);
  actions.appendChild(delBtn);
  row.appendChild(info);
  row.appendChild(actions);
  row.appendChild(fileInput);
  return row;
}

function loadCustomDhikr() {
  chrome.storage.local.get(['customDhikrList'], (data) => {
    const list = Array.isArray(data.customDhikrList) ? data.customDhikrList : [];
    renderCustomDhikrSettings(list);
    renderCustomDhikrCards(list);
  });
}

function removeCustomDhikr(idx) {
  chrome.storage.local.get(['customDhikrList'], (data) => {
    const list = Array.isArray(data.customDhikrList) ? data.customDhikrList : [];
    const removed = list[idx];
    list.splice(idx, 1);
    chrome.storage.local.set({ customDhikrList: list }, () => {
      // Clean up the removed dhikr's uploaded sound, if any
      if (removed && removed.name) {
        chrome.storage.local.remove(
          [dhikrSoundStorageKey(removed.name), dhikrSoundNameKey(removed.name)],
          loadCustomDhikr
        );
      } else {
        loadCustomDhikr();
      }
    });
  });
}

customDhikrAddBtn.addEventListener('click', () => {
  const arabic = customDhikrArabic.value.trim();
  const name = customDhikrName.value.trim();
  const meaning = customDhikrMeaning.value.trim();
  if (!arabic && !name) { showCustomDhikrMsg('Enter Arabic text or a name.', true); return; }
  const key = name || arabic;
  chrome.storage.local.get(['customDhikrList'], (data) => {
    const list = Array.isArray(data.customDhikrList) ? data.customDhikrList : [];
    if (list.some(c => c.name === key)) { showCustomDhikrMsg('That dhikr already exists.', true); return; }
    // Sound storage is keyed by a sanitized name — reject names that would
    // collide with a built-in or existing custom dhikr's sound key.
    const newSoundKey = dhikrSoundStorageKey(key);
    const builtinKeys = DHIKR_LIST.map(d => dhikrSoundStorageKey(d.key));
    const customSoundKeys = list.map(c => dhikrSoundStorageKey(c.name));
    if (builtinKeys.includes(newSoundKey) || customSoundKeys.includes(newSoundKey)) {
      showCustomDhikrMsg('Name too similar to an existing dhikr — make it more distinct.', true);
      return;
    }
    list.push({ name: key, arabic: arabic || key, meaning: meaning });
    chrome.storage.local.set({ customDhikrList: list }, () => {
      customDhikrArabic.value = '';
      customDhikrName.value = '';
      customDhikrMeaning.value = '';
      showCustomDhikrMsg('Added!', false);
      loadCustomDhikr();
    });
  });
});

// ─── Dhikr Stats ─────────────────────────────
function loadStats() {
  chrome.storage.local.get(['stats'], (data) => {
    const s = data.stats || {};
    const now = new Date();
    const todayStr = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
    const today = (s.todayDate === todayStr) ? (s.today || 0) : 0;
    const elStreak = document.getElementById('statStreak');
    const elToday = document.getElementById('statToday');
    const elTotal = document.getElementById('statTotal');
    if (elStreak) elStreak.textContent = s.streak || 0;
    if (elToday) elToday.textContent = today;
    if (elTotal) elTotal.textContent = s.total || 0;
  });
}

// Live-refresh stats if a reminder fires while the popup is open
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.stats) loadStats();
});

function loadSettings(onDone) {
  const perDhikrNameKeys = DHIKR_LIST.map(d => dhikrSoundNameKey(d.key));
  chrome.storage.local.get(
    ['selectedDhikr', 'darkMode', 'darkModeManual', 'darkModeAuto', 'timerMinutes', 'soundEnabled',
     'dhikrVolume', 'azanVolume', 'mulkVolume', 'azkarVolume', 'shuffleMode',
     'salahNotifyEnabled', 'azanSoundEnabled',
     'customSalahSoundFileName', 'customMulkSoundFileName',
     'mulkReminderEnabled', 'mulkReminderTime',
     'azkarMorningEnabled', 'azkarMorningTime', 'azkarNightEnabled', 'azkarNightTime',
     'customAzkarMorningSoundFileName', 'customAzkarNightSoundFileName',
     'azkarMorningSpeed', 'azkarNightSpeed', 'mulkSpeed',
     'salahTimesCache', 'customDhikrList',
     'jummahReminderEnabled', 'jummahReminderTime', 'prayerBadgeEnabled', 'ramadanModeEnabled',
     ...perDhikrNameKeys],
    (data) => {
      // 0. Render custom dhikr (carousel cards + settings list) before navigation
      renderCustomDhikrCards(data.customDhikrList);
      renderCustomDhikrSettings(data.customDhikrList);

      // Jumu'ah (Friday) reminder
      jummahReminderToggle.checked = data.jummahReminderEnabled === true;
      jummahTimeRow.style.display = data.jummahReminderEnabled ? 'flex' : 'none';
      if (data.jummahReminderTime) jummahTimeInput.value = data.jummahReminderTime;
      if (data.jummahReminderEnabled && data.jummahReminderTime) {
        jummahStatus.textContent = 'Active — Fridays at ' + data.jummahReminderTime;
        jummahStatus.className = 'mulk-status active';
        jummahStatus.style.display = 'block';
      }

      // Next-prayer badge + Ramadan toggles
      settingsPrayerBadge.checked = data.prayerBadgeEnabled !== false;
      settingsRamadanMode.checked = data.ramadanModeEnabled === true;

      // 1. Navigate carousel to saved dhikr
      if (data.selectedDhikr) {
        const idx = [...dhikrCards].findIndex(c => c.dataset.value === data.selectedDhikr);
        if (idx >= 0) goToSlide(idx);
        else selectDhikr(data.selectedDhikr);
      }

      // 2. Dark mode — apply synchronously to prevent flash
      const isManual = data.darkModeManual === true;
      if (!isManual) {
        // Auto mode: use prayer times if available (sync — data already fetched)
        settingsAutoTheme.checked = true;
        autoThemeHint.textContent = 'Theme switches automatically at Fajr and Maghrib';
        const cache = data.salahTimesCache;
        if (cache && cache.timings && cache.timings.Fajr && cache.timings.Maghrib) {
          const now = new Date();
          const nowMins = now.getHours() * 60 + now.getMinutes();
          const fajrMins = timeToMinutes(cache.timings.Fajr);
          const maghribMins = timeToMinutes(cache.timings.Maghrib);
          setDarkMode(nowMins >= maghribMins || nowMins < fajrMins);
        } else {
          const hour = new Date().getHours();
          setDarkMode(hour >= 18 || hour < 6);
        }
      } else {
        // Manual override
        settingsAutoTheme.checked = false;
        autoThemeHint.textContent = 'Manual mode — toggle above to switch';
        if (data.darkMode) {
          document.body.classList.add('dark');
          darkModeToggle.textContent = '🌙';
        } else {
          document.body.classList.remove('dark');
          darkModeToggle.textContent = '☀️';
        }
      }
      // 3. Sound
      if (typeof data.soundEnabled === 'boolean') {
        soundToggle.checked = data.soundEnabled;
      }
      settingsSound.checked = data.soundEnabled !== false;

      // 3b. Per-type volumes (default 100%)
      applyVolumeUI('dhikr', data.dhikrVolume);
      applyVolumeUI('azan',  data.azanVolume);
      applyVolumeUI('mulk',  data.mulkVolume);
      applyVolumeUI('azkar', data.azkarVolume);
      syncPlayerVolumeUI();

      // 4. Shuffle (default ON)
      shuffleToggle.checked = data.shuffleMode !== false;
      settingsShuffle.checked = data.shuffleMode !== false;

      // 5. Salah toggles for settings panel
      settingsSalahNotify.checked = data.salahNotifyEnabled !== false;
      settingsAzan.checked = data.azanSoundEnabled !== false;

      // 6. Timer minutes
      if (data.timerMinutes) {
        minutesInput.value = data.timerMinutes;
        quickBtns.forEach(b => {
          b.classList.toggle('active', parseInt(b.dataset.min, 10) === data.timerMinutes);
        });
      }

      // 7. Custom notification sounds — per-dhikr
      DHIKR_LIST.forEach(({ key }) => {
        const nameKey = dhikrSoundNameKey(key);
        if (data[nameKey]) {
          const dataKey = dhikrSoundStorageKey(key);
          const label = document.getElementById('pds-label-' + dataKey);
          if (label) {
            label.textContent = data[nameKey];
            label.classList.add('has-file');
            const row = label.parentElement;
            const removeBtn = row.querySelector('.per-dhikr-remove');
            const playBtn = row.querySelector('.per-dhikr-play');
            if (removeBtn) removeBtn.classList.add('visible');
            if (playBtn) playBtn.classList.add('visible');
          }
        }
      });
      if (data.customSalahSoundFileName) {
        salahSoundUI.nameEl.textContent = data.customSalahSoundFileName;
        salahSoundUI.nameEl.classList.add('has-file');
        salahSoundUI.actions.style.display = 'flex';
      }

      // 8. Mulk custom sound
      if (data.customMulkSoundFileName) {
        mulkSoundUI.nameEl.textContent = data.customMulkSoundFileName;
        mulkSoundUI.nameEl.classList.add('has-file');
        mulkSoundUI.actions.style.display = 'flex';
      }

      // 9. Surah Al-Mulk reminder
      if (data.mulkReminderEnabled) {
        mulkReminderToggle.checked = true;
        mulkTimeRow.style.display = 'flex';
        if (data.mulkReminderTime) {
          mulkTimeInput.value = data.mulkReminderTime;
          mulkStatus.textContent = 'Active — daily at ' + data.mulkReminderTime;
          mulkStatus.className = 'mulk-status active';
          mulkStatus.style.display = 'block';
        }
      }

      // 10. Azkar Morning
      if (data.azkarMorningEnabled) {
        azkarMorningToggle.checked = true;
        azkarMorningBody.style.display = 'block';
        if (data.azkarMorningTime) {
          azkarMorningTimeInput.value = data.azkarMorningTime;
          azkarMorningStatus.textContent = 'Active — daily at ' + data.azkarMorningTime;
          azkarMorningStatus.className = 'azkar-status active';
          azkarMorningStatus.style.display = 'block';
        }
      }
      if (data.customAzkarMorningSoundFileName) {
        azkarMorningSoundUI.nameEl.textContent = data.customAzkarMorningSoundFileName;
        azkarMorningSoundUI.nameEl.classList.add('has-file');
        azkarMorningSoundUI.actions.style.display = 'flex';
      }

      // 11. Azkar Night
      if (data.azkarNightEnabled) {
        azkarNightToggle.checked = true;
        azkarNightBody.style.display = 'block';
        if (data.azkarNightTime) {
          azkarNightTimeInput.value = data.azkarNightTime;
          azkarNightStatus.textContent = 'Active — daily at ' + data.azkarNightTime;
          azkarNightStatus.className = 'azkar-status active';
          azkarNightStatus.style.display = 'block';
        }
      }
      if (data.customAzkarNightSoundFileName) {
        azkarNightSoundUI.nameEl.textContent = data.customAzkarNightSoundFileName;
        azkarNightSoundUI.nameEl.classList.add('has-file');
        azkarNightSoundUI.actions.style.display = 'flex';
      }

      // 12. Restore playback speed buttons
      for (const [target, key] of Object.entries(SPEED_STORAGE_KEYS)) {
        const speed = data[key];
        if (speed && speed !== 1) {
          const row = document.querySelector('.speed-btn[data-target="' + target + '"][data-speed="' + speed + '"]');
          if (row) {
            row.parentElement.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
            row.classList.add('active');
          }
        }
      }

      if (onDone) onDone();
    }
  );
}
