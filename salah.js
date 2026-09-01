/* ============================================
   ISLAMIC TASBEEH REMINDER - SALAH TIMES
   Malaysia: Official JAKIM e-solat API (100% accurate)
   Other countries: Aladhan API with coordinates
   ============================================ */

// ─── Prayer Definitions ─────────────────────
const PRAYERS = [
  { key: 'Fajr',    icon: '\u{1F305}', nameAr: '\u0627\u0644\u0641\u062C\u0631',   nameEn: 'Fajr' },
  { key: 'Sunrise', icon: '\u2600\uFE0F', nameAr: '\u0627\u0644\u0634\u0631\u0648\u0642',  nameEn: 'Sunrise' },
  { key: 'Dhuhr',   icon: '\u{1F324}\uFE0F', nameAr: '\u0627\u0644\u0638\u0647\u0631',   nameEn: 'Dhuhr' },
  { key: 'Asr',     icon: '\u{1F307}', nameAr: '\u0627\u0644\u0639\u0635\u0631',   nameEn: 'Asr' },
  { key: 'Maghrib', icon: '\u{1F306}', nameAr: '\u0627\u0644\u0645\u063A\u0631\u0628',  nameEn: 'Maghrib' },
  { key: 'Isha',    icon: '\u{1F319}', nameAr: '\u0627\u0644\u0639\u0634\u0627\u0621',  nameEn: 'Isha' }
];

// ─── Country → Best Calculation Method ──────
const COUNTRY_METHOD = {
  MY: 17, ID: 20, SG: 11, TR: 13, EG: 5, SA: 4,
  AE: 16, KW: 9, QA: 10, JO: 23, MA: 21, DZ: 19,
  TN: 18, FR: 12, RU: 14, PT: 22, IR: 7,
  BH: 8, OM: 8, YE: 8, PK: 1, BD: 1, IN: 1
};

// ─── JAKIM Zone Mapping (Malaysia) ──────────
const JAKIM_ZONE_MAP = {
  'perlis': 'PLS01', 'kangar': 'PLS01', 'arau': 'PLS01',
  'kedah': 'KDH01', 'alor setar': 'KDH01', 'sungai petani': 'KDH01', 'kulim': 'KDH01', 'langkawi': 'KDH02',
  'pulau pinang': 'PNG01', 'penang': 'PNG01', 'george town': 'PNG01', 'butterworth': 'PNG01',
  'perak': 'PRK01', 'ipoh': 'PRK01', 'taiping': 'PRK01',
  'selangor': 'SGR01', 'shah alam': 'SGR01', 'petaling jaya': 'SGR01', 'subang jaya': 'SGR01', 'klang': 'SGR01',
  'kuala lumpur': 'WLY01', 'kl': 'WLY01', 'ampang': 'WLY01', 'cheras': 'WLY01',
  'putrajaya': 'WLY02',
  'negeri sembilan': 'NGS01', 'seremban': 'NGS01',
  'melaka': 'MLK01', 'malacca': 'MLK01',
  'johor': 'JHR01', 'johor bahru': 'JHR01', 'johor baharu': 'JHR01', 'jb': 'JHR01',
  'pahang': 'PHG01', 'kuantan': 'PHG01', 'temerloh': 'PHG01',
  'terengganu': 'TRG01', 'kuala terengganu': 'TRG01',
  'kelantan': 'KTN01', 'kota bharu': 'KTN01',
  'sabah': 'SBH01', 'kota kinabalu': 'SBH01', 'sandakan': 'SBH02',
  'sarawak': 'SWK01', 'kuching': 'SWK01', 'sibu': 'SWK02', 'miri': 'SWK03',
  'labuan': 'WLY02'
};

// ─── Hijri Month Names ─────────────────────
const HIJRI_MONTHS = [
  { en: 'Muharram', ar: '\u0645\u062D\u0631\u0645' },
  { en: 'Safar', ar: '\u0635\u0641\u0631' },
  { en: "Rabi' al-Awwal", ar: '\u0631\u0628\u064A\u0639 \u0627\u0644\u0623\u0648\u0644' },
  { en: "Rabi' al-Thani", ar: '\u0631\u0628\u064A\u0639 \u0627\u0644\u0622\u062E\u0631' },
  { en: 'Jumada al-Ula', ar: '\u062C\u0645\u0627\u062F\u0649 \u0627\u0644\u0623\u0648\u0644\u0649' },
  { en: 'Jumada al-Thani', ar: '\u062C\u0645\u0627\u062F\u0649 \u0627\u0644\u0622\u062E\u0631\u0629' },
  { en: 'Rajab', ar: '\u0631\u062C\u0628' },
  { en: "Sha'ban", ar: '\u0634\u0639\u0628\u0627\u0646' },
  { en: 'Ramadan', ar: '\u0631\u0645\u0636\u0627\u0646' },
  { en: 'Shawwal', ar: '\u0634\u0648\u0627\u0644' },
  { en: "Dhu al-Qi'dah", ar: '\u0630\u0648 \u0627\u0644\u0642\u0639\u062F\u0629' },
  { en: 'Dhu al-Hijjah', ar: '\u0630\u0648 \u0627\u0644\u062D\u062C\u0629' }
];

const WEEKDAY_AR = {
  'Sunday': '\u0627\u0644\u0623\u062D\u062F',
  'Monday': '\u0627\u0644\u0625\u062B\u0646\u064A\u0646',
  'Tuesday': '\u0627\u0644\u062B\u0644\u0627\u062B\u0627\u0621',
  'Wednesday': '\u0627\u0644\u0623\u0631\u0628\u0639\u0627\u0621',
  'Thursday': '\u0627\u0644\u062E\u0645\u064A\u0633',
  'Friday': '\u0627\u0644\u062C\u0645\u0639\u0629',
  'Saturday': '\u0627\u0644\u0633\u0628\u062A'
};

// ─── DOM Elements ────────────────────────────
const salahEls = {};
function getSalahEl(id) {
  if (!salahEls[id]) salahEls[id] = document.getElementById(id);
  return salahEls[id];
}

// ─── State ───────────────────────────────────
let salahCountdownInterval = null;
let salahAdjustments = { Fajr: 0, Sunrise: 0, Dhuhr: 0, Asr: 0, Maghrib: 0, Isha: 0 };
let adjustMode = false;
let currentRawTimings = null; // store raw API timings for re-render
let currentTimezone = null;   // IANA timezone of the configured location (if known)
let ramadanModeOn = false;    // Ramadan mode (Suhoor/Iftar card) toggle
let salahTabInited = false;   // guard so repeated tab clicks don't re-fetch

// Current time expressed in the *location's* timezone (not the browser's).
// Prayer times returned by the APIs are local to the configured location, so
// travelling / VPN / IP-located-abroad users would otherwise see wrong
// countdowns. Falls back to browser-local time when the timezone is unknown.
function nowInTz() {
  const d = new Date();
  if (!currentTimezone) {
    return { minutes: d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 };
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: currentTimezone, hour12: false,
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    }).formatToParts(d);
    const get = (t) => parseInt(parts.find(p => p.type === t).value, 10);
    let hh = get('hour'); if (hh === 24) hh = 0; // some engines emit 24 for midnight
    return { minutes: hh * 60 + get('minute') + get('second') / 60 };
  } catch (e) {
    return { minutes: d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 };
  }
}

// Called by popup.js when the Ramadan toggle changes — re-render the card live.
function setRamadanMode(on) {
  ramadanModeOn = !!on;
  if (currentRawTimings) {
    updateRamadanCard(getAdjustedTimings(currentRawTimings));
  }
}

// ─── Ramadan card: Suhoor (Imsak) / Iftar (Maghrib) + live countdown ──
function updateRamadanCard(timings) {
  const card = getSalahEl('ramadanCard');
  if (!card) return;
  if (!ramadanModeOn || !timings || !timings.Imsak || !timings.Maghrib) {
    card.style.display = 'none';
    return;
  }
  card.style.display = 'block';
  getSalahEl('ramadanSuhoorTime').textContent = to12Hour(timings.Imsak);
  getSalahEl('ramadanIftarTime').textContent = to12Hour(timings.Maghrib);

  const toMin = (t) => { const p = t.split(':'); return parseInt(p[0], 10) * 60 + parseInt(p[1], 10); };
  const pad = (n) => String(n).padStart(2, '0');

  const nowMin = nowInTz().minutes;
  const imsakMin = toMin(timings.Imsak);
  const maghribMin = toMin(timings.Maghrib);

  let label, targetStr, tomorrow = false;
  if (nowMin < imsakMin) {
    label = 'Suhoor ends in'; targetStr = timings.Imsak;
  } else if (nowMin < maghribMin) {
    label = 'Iftar in'; targetStr = timings.Maghrib;
  } else {
    label = 'Suhoor ends in'; targetStr = timings.Imsak; tomorrow = true;
  }

  const parts = targetStr.split(':');
  const targetMin = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  let diffMin = targetMin - nowMin;
  if (tomorrow) diffMin = targetMin + 1440 - nowMin;
  if (diffMin < 0) diffMin += 1440;
  let diff = Math.max(0, Math.round(diffMin * 60000));
  const h = Math.floor(diff / 3600000); diff %= 3600000;
  const m = Math.floor(diff / 60000);   diff %= 60000;
  const s = Math.floor(diff / 1000);

  getSalahEl('ramadanLabel').textContent = label;
  getSalahEl('ramadanCountdown').textContent = pad(h) + ':' + pad(m) + ':' + pad(s);
}
let lastHighlightCurrent = null; // track last highlighted current prayer
let lastHighlightNext = null;    // track last highlighted next prayer

// ─── Safe Messaging & Fetch Timeout ─────────
function notifyBg(msg) {
  chrome.runtime.sendMessage(msg, () => void chrome.runtime.lastError);
}

function fetchWithTimeout(url, ms) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), ms);
  return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(id));
}

// ─── Tab Switching ───────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      tabBtns.forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
      tabContents.forEach(tc => tc.classList.remove('active'));
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      document.getElementById('tab-' + target).classList.add('active');

      if (target === 'salah') {
        initSalahTab();
      }
    });
  });

  // If opened as a tab (from file picker redirect), switch to the correct section
  const urlParams = new URLSearchParams(window.location.search);
  const section = urlParams.get('section');
  if (section) {
    const targetBtn = document.querySelector('.tab-btn[data-tab="' + section + '"]');
    if (targetBtn) targetBtn.click();
  }
  // Auto-open settings panel if redirected from settings context
  if (urlParams.get('settings') === '1') {
    const overlay = document.getElementById('settingsOverlay');
    if (overlay) overlay.classList.add('open');
  }

  // Event listeners for salah config
  getSalahEl('salahSaveBtn').addEventListener('click', saveSalahConfig);
  getSalahEl('detectLocationBtn').addEventListener('click', detectLocation);
  getSalahEl('salahLocationEdit').addEventListener('click', () => {
    getSalahEl('salahConfig').classList.toggle('hidden');
  });
  getSalahEl('salahNotifyToggle').addEventListener('change', () => {
    const val = getSalahEl('salahNotifyToggle').checked;
    chrome.storage.local.set({ salahNotifyEnabled: val });
    notifyBg({ action: 'salahConfigUpdated' });
    const s = document.getElementById('settingsSalahNotify');
    if (s) s.checked = val;
  });
  getSalahEl('azanSoundToggle').addEventListener('change', () => {
    const val = getSalahEl('azanSoundToggle').checked;
    chrome.storage.local.set({ azanSoundEnabled: val });
    const s = document.getElementById('settingsAzan');
    if (s) s.checked = val;
  });

  // Refresh button
  getSalahEl('salahRefreshBtn').addEventListener('click', refreshPrayerTimes);

  // Adjust toggle button
  getSalahEl('salahAdjustToggle').addEventListener('click', toggleAdjustMode);
  getSalahEl('salahAdjustReset').addEventListener('click', resetAdjustments);

  // Delegate +/- clicks on prayer time rows
  getSalahEl('salahTimesList').addEventListener('click', (e) => {
    const btn = e.target.closest('.adjust-btn');
    if (!btn) return;
    const prayer = btn.dataset.prayer;
    const dir = parseInt(btn.dataset.dir, 10);
    adjustPrayerTime(prayer, dir);
  });

  // Test Azan button
  getSalahEl('testAzanBtn').addEventListener('click', () => {
    const btn = getSalahEl('testAzanBtn');
    chrome.runtime.sendMessage({ action: 'testAzan' }, () => {
      if (chrome.runtime.lastError) return;
      btn.textContent = 'Azan Playing...';
      btn.disabled = true;
      setTimeout(() => {
        btn.textContent = 'Test Azan Notification';
        btn.disabled = false;
      }, 5000);
    });
  });
});

// ─── JAKIM Helpers ──────────────────────────
function getJAKIMZone(cityOrRegion) {
  if (!cityOrRegion) return null;
  const lower = cityOrRegion.toLowerCase().trim();
  if (JAKIM_ZONE_MAP[lower]) return JAKIM_ZONE_MAP[lower];
  for (const [key, zone] of Object.entries(JAKIM_ZONE_MAP)) {
    if (lower.includes(key) || key.includes(lower)) return zone;
  }
  return null;
}

function isMalaysia(country, countryCode) {
  if (countryCode && countryCode.toUpperCase() === 'MY') return true;
  if (!country) return false;
  const lower = country.toLowerCase().trim();
  return lower === 'malaysia' || lower === 'my';
}

function parseJAKIMHijri(hijriStr, dayStr) {
  // JAKIM format: "1447-09-06" (YYYY-MM-DD)
  if (!hijriStr) return null;
  const parts = hijriStr.split('-');
  if (parts.length !== 3) return null;

  const year = parts[0];
  const monthNum = parseInt(parts[1], 10);
  const day = String(parseInt(parts[2], 10));
  const monthInfo = HIJRI_MONTHS[monthNum - 1];
  if (!monthInfo) return null;

  const dayName = dayStr || ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date().getDay()];

  return {
    day: day,
    month: { en: monthInfo.en, ar: monthInfo.ar, number: monthNum },
    year: String(year),
    weekday: { en: dayName, ar: WEEKDAY_AR[dayName] || dayName }
  };
}

// ─── Detect Location (GPS → Saved → IP → Manual) ─
async function detectLocation() {
  const statusEl = getSalahEl('detectStatus');
  const detectBtn = getSalahEl('detectLocationBtn');

  detectBtn.disabled = true;
  detectBtn.textContent = 'Detecting...';
  statusEl.style.display = 'block';
  statusEl.textContent = 'Detecting your location...';
  statusEl.className = 'detect-status';

  try {
    const result = await fetchGeoLocation(statusEl);

    if (!result.ok) {
      console.error('[salah] All location methods failed:', result.debug);
      statusEl.textContent = result.message;
      statusEl.className = 'detect-status error';
      return;
    }

    const lat = Math.round(result.coords.latitude * 10000) / 10000;
    const lng = Math.round(result.coords.longitude * 10000) / 10000;
    const city = result.coords.city || '';
    const country = result.coords.country || '';
    const countryCode = result.coords.countryCode || '';
    const region = result.coords.region || '';

    // Auto-detect calculation method
    const autoMethod = COUNTRY_METHOD[countryCode] || 3;
    getSalahEl('salahMethodSelect').value = autoMethod;

    // Determine JAKIM zone for Malaysia
    let jakimZone = null;
    if (countryCode === 'MY') {
      jakimZone = getJAKIMZone(region) || getJAKIMZone(city);
    }

    const notifyOn = getSalahEl('salahNotifyToggle').checked;
    const azanOn = getSalahEl('azanSoundToggle').checked;

    // Fill inputs for reference
    if (city) getSalahEl('salahCityInput').value = city;
    if (country) getSalahEl('salahCountryInput').value = country;

    // Save as current location config
    await chrome.storage.local.set({
      salahLat: lat,
      salahLng: lng,
      salahCity: city,
      salahCountry: country,
      salahCountryCode: countryCode,
      salahRegion: region,
      salahJAKIMZone: jakimZone,
      salahUseGPS: result.source === 'gps',
      salahMethod: autoMethod,
      salahNotifyEnabled: notifyOn,
      azanSoundEnabled: azanOn,
      salahConfigured: true
    });

    // If GPS was exact, also save as last known exact GPS for future fallback
    if (result.source === 'gps') {
      await chrome.storage.local.set({
        lastExactGpsLat: lat,
        lastExactGpsLng: lng,
        lastExactGpsCity: city,
        lastExactGpsCountry: country,
        lastExactGpsCountryCode: countryCode,
        lastExactGpsRegion: region,
        lastExactGpsTime: Date.now()
      });
    }

    // Update UI with source label
    getSalahEl('salahConfig').classList.add('hidden');
    getSalahEl('salahLocationBar').style.display = 'flex';

    let locationLabel = '';
    if (city && country) {
      locationLabel = city + ', ' + country;
    } else {
      locationLabel = 'Location (' + lat + ', ' + lng + ')';
    }
    if (result.accuracy === 'approximate') {
      locationLabel += ' (approx.)';
    }
    getSalahEl('salahLocationText').textContent = locationLabel;

    // Show source info briefly
    if (result.source !== 'gps') {
      statusEl.textContent = result.source === 'saved'
        ? 'Using your last saved location.'
        : 'Approximate location detected from network.';
      statusEl.className = 'detect-status';
      setTimeout(() => { statusEl.style.display = 'none'; }, 4000);
    } else {
      statusEl.style.display = 'none';
    }

    notifyBg({ action: 'salahConfigUpdated' });

    if (jakimZone) {
      await loadPrayerTimesJAKIM(jakimZone, city, country);
    } else {
      await loadPrayerTimes(city, country, autoMethod, lat, lng);
    }
  } catch (err) {
    console.error('Location detection failed:', err);
    statusEl.textContent = 'Detection failed: ' + (err.message || 'Unknown error') + '. Please enter city/country manually.';
    statusEl.className = 'detect-status error';
  } finally {
    detectBtn.disabled = false;
    detectBtn.textContent = '\u{1F4CD} Detect My Location';
  }
}

// ─── Permission diagnostics ─────────────────
async function checkGeoPermission() {
  try {
    if (navigator.permissions) {
      const status = await navigator.permissions.query({ name: 'geolocation' });
      return status.state; // 'granted', 'prompt', or 'denied'
    }
  } catch (e) {
    console.warn('[salah] Permissions API not available:', e.message);
  }
  return 'unknown';
}

// ─── Browser Geolocation (GPS) ──────────────
function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject({ code: 0, message: 'Geolocation API not available in this context' });
      return;
    }

    const onSuccess = (position) => resolve({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy
    });

    // Attempt 1: high accuracy (real GPS). On desktops without GPS hardware
    // this often hangs, so keep the timeout short and fall back below.
    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (highErr) => {
        // On TIMEOUT (3) or POSITION_UNAVAILABLE (2), retry without high
        // accuracy — network/Wi-Fi positioning is much faster and rarely
        // times out. On PERMISSION_DENIED (1) there's no point retrying.
        if (highErr.code === 3 || highErr.code === 2) {
          navigator.geolocation.getCurrentPosition(
            onSuccess,
            (lowErr) => reject(lowErr),
            { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 }
          );
        } else {
          reject(highErr);
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 300000 }
    );
  });
}

// ─── Map geolocation errors to structured diagnostics ───
function mapGeoError(error) {
  const code = error.code || 0;
  const codeNames = { 1: 'GPS_DENIED', 2: 'GPS_UNAVAILABLE', 3: 'GPS_TIMEOUT' };
  const messages = {
    1: 'GPS permission denied. Trying saved location...',
    2: 'GPS unavailable on this device. Trying saved location...',
    3: 'GPS request timed out. Trying saved location...'
  };
  return {
    code: codeNames[code] || 'GPS_ERROR',
    message: messages[code] || 'GPS failed: ' + (error.message || 'Unknown error'),
    rawCode: code,
    rawMessage: error.message || ''
  };
}

// ─── Get last exact GPS location from storage ─
async function getSavedExactLocation() {
  const data = await new Promise(resolve => {
    chrome.storage.local.get([
      'lastExactGpsLat', 'lastExactGpsLng', 'lastExactGpsCity',
      'lastExactGpsCountry', 'lastExactGpsCountryCode', 'lastExactGpsRegion',
      'lastExactGpsTime'
    ], resolve);
  });
  if (data.lastExactGpsLat != null && data.lastExactGpsLng != null) {
    return {
      latitude: data.lastExactGpsLat,
      longitude: data.lastExactGpsLng,
      city: data.lastExactGpsCity || '',
      country: data.lastExactGpsCountry || '',
      countryCode: data.lastExactGpsCountryCode || '',
      region: data.lastExactGpsRegion || '',
      savedAt: data.lastExactGpsTime || 0
    };
  }
  return null;
}

// ─── Get any saved location (config-based) ──
async function getSavedLocation() {
  const data = await new Promise(resolve => {
    chrome.storage.local.get([
      'salahLat', 'salahLng', 'salahCity', 'salahCountry',
      'salahCountryCode', 'salahRegion', 'salahConfigured'
    ], resolve);
  });
  if (data.salahConfigured && data.salahLat != null && data.salahLng != null) {
    return {
      latitude: data.salahLat,
      longitude: data.salahLng,
      city: data.salahCity || '',
      country: data.salahCountry || '',
      countryCode: data.salahCountryCode || '',
      region: data.salahRegion || ''
    };
  }
  return null;
}

// ─── Reverse geocode via IP API ─────────────
async function reverseGeocode(lat, lng) {
  // Use Aladhan API to get timezone/location info for the coordinates
  // This also validates the coordinates work with the prayer times API
  try {
    const dateStr = getTodayStr();
    const url = 'https://api.aladhan.com/v1/timings/' + dateStr
      + '?latitude=' + lat + '&longitude=' + lng + '&method=3';
    const r = await fetchWithTimeout(url, 8000);
    if (r.ok) {
      const json = await r.json();
      if (json.code === 200 && json.data && json.data.meta) {
        const meta = json.data.meta;
        // Aladhan returns timezone but not city/country directly
        // Fall back to IP-based for city/country names
        try {
          const ipR = await fetchWithTimeout('https://ipapi.co/json/', 5000);
          if (ipR.ok) {
            const g = await ipR.json();
            return {
              city: g.city || '',
              country: g.country_name || '',
              countryCode: g.country_code || '',
              region: g.region || '',
              timezone: meta.timezone || g.timezone || ''
            };
          }
        } catch (e2) { /* IP fallback failed, continue */ }
        return {
          city: '',
          country: '',
          countryCode: '',
          region: '',
          timezone: meta.timezone || ''
        };
      }
    }
  } catch (e) {
    console.warn('[salah] Reverse geocode failed:', e.message);
  }
  // Last resort: try IP-only
  try {
    const ipR = await fetchWithTimeout('https://ipapi.co/json/', 5000);
    if (ipR.ok) {
      const g = await ipR.json();
      return {
        city: g.city || '',
        country: g.country_name || '',
        countryCode: g.country_code || '',
        region: g.region || ''
      };
    }
  } catch (e) { /* ignore */ }
  return { city: '', country: '', countryCode: '', region: '' };
}

// ─── IP-based location (approximate) ────────
async function getIPLocation() {
  // Several free providers, tried in order. Some (ipapi.co, ipwho.is) now
  // return HTTP 403 for requests carrying a chrome-extension:// origin, so we
  // lead with providers that work from extensions (geojs.io, freeipapi.com)
  // and keep the originals as last-resort fallbacks.
  const providers = [
    {
      url: 'https://get.geojs.io/v1/ip/geo.json',
      parse: (g) => (g.latitude != null && g.longitude != null) ? {
        latitude: parseFloat(g.latitude),
        longitude: parseFloat(g.longitude),
        city: g.city || '',
        country: g.country || '',
        countryCode: g.country_code || '',
        region: g.region || ''
      } : null
    },
    {
      url: 'https://freeipapi.com/api/json',
      parse: (g) => (g.latitude != null && g.longitude != null) ? {
        latitude: parseFloat(g.latitude),
        longitude: parseFloat(g.longitude),
        city: g.cityName || '',
        country: g.countryName || '',
        countryCode: g.countryCode || '',
        region: g.regionName || ''
      } : null
    },
    {
      url: 'https://ipwho.is/',
      parse: (g) => (g.success !== false && g.latitude != null && g.longitude != null) ? {
        latitude: g.latitude,
        longitude: g.longitude,
        city: g.city || '',
        country: g.country || '',
        countryCode: g.country_code || '',
        region: g.region || ''
      } : null
    },
    {
      url: 'https://ipapi.co/json/',
      parse: (g) => (g.latitude != null && g.longitude != null) ? {
        latitude: g.latitude,
        longitude: g.longitude,
        city: g.city || '',
        country: g.country_name || '',
        countryCode: g.country_code || '',
        region: g.region || ''
      } : null
    }
  ];

  for (const p of providers) {
    try {
      const r = await fetchWithTimeout(p.url, 8000);
      if (!r.ok) {
        console.warn('[salah] IP provider ' + p.url + ' returned ' + r.status);
        continue;
      }
      const loc = p.parse(await r.json());
      if (loc) return loc;
    } catch (e) {
      console.warn('[salah] IP provider ' + p.url + ' failed:', e.message);
    }
  }

  return null;
}

// ─── Main Geo: GPS → Saved Exact → IP → Saved Any → Error ─
async function fetchGeoLocation(statusEl) {
  const debug = {
    permissionState: 'unknown',
    online: navigator.onLine,
    gpsAttempted: false,
    gpsResult: null,
    savedExactTried: false,
    savedExactFound: false,
    ipTried: false,
    ipResult: null,
    savedAnyTried: false,
    savedAnyFound: false
  };

  // 0. Check permission state for diagnostics
  debug.permissionState = await checkGeoPermission();
  // 1. Try browser GPS (exact location)
  debug.gpsAttempted = true;
  try {
    if (statusEl) statusEl.textContent = 'Requesting GPS location...';
    const gps = await getBrowserLocation();
    debug.gpsResult = 'success';
    // Get city/country info
    if (statusEl) statusEl.textContent = 'Got GPS coordinates, identifying city...';
    const info = await reverseGeocode(gps.latitude, gps.longitude);

    return {
      ok: true,
      source: 'gps',
      accuracy: 'exact',
      coords: {
        latitude: gps.latitude,
        longitude: gps.longitude,
        city: info.city,
        country: info.country,
        countryCode: info.countryCode,
        region: info.region
      },
      debug: debug
    };
  } catch (geoErr) {
    const mapped = mapGeoError(geoErr);
    debug.gpsResult = mapped.code;
    // Not a real error when a fallback (saved / IP) succeeds afterwards — keep
    // it as a hidden-by-default debug line. If ALL methods fail, the
    // console.error below reports the full debug (including this GPS result).
    console.debug('[salah] GPS unavailable [' + mapped.code + ']: ' + mapped.rawMessage + ' — trying fallbacks');
    if (statusEl) statusEl.textContent = 'Trying approximate location...';
  }

  // 2. Try last saved exact GPS location
  debug.savedExactTried = true;
  try {
    if (statusEl) statusEl.textContent = 'Checking saved GPS location...';
    const savedExact = await getSavedExactLocation();
    if (savedExact) {
      debug.savedExactFound = true;
      return {
        ok: true,
        source: 'saved',
        accuracy: 'exact',
        coords: {
          latitude: savedExact.latitude,
          longitude: savedExact.longitude,
          city: savedExact.city,
          country: savedExact.country,
          countryCode: savedExact.countryCode,
          region: savedExact.region
        },
        debug: debug
      };
    }
  } catch (e) {
    console.warn('[salah] Saved exact location check failed:', e.message);
  }

  // 3. Try IP-based location (approximate)
  debug.ipTried = true;
  if (!navigator.onLine) {
    debug.ipResult = 'OFFLINE';
    console.warn('[salah] Browser is offline, skipping IP location');
    if (statusEl) statusEl.textContent = 'You appear to be offline. Checking saved data...';
  } else {
    try {
      if (statusEl) statusEl.textContent = 'Using IP-based approximate location...';
      const ipLoc = await getIPLocation();
      if (ipLoc) {
        debug.ipResult = 'success';
        return {
          ok: true,
          source: 'ip',
          accuracy: 'approximate',
          coords: ipLoc,
          debug: debug
        };
      }
      debug.ipResult = 'no_data';
      console.warn('[salah] IP APIs returned no location data');
    } catch (e) {
      debug.ipResult = 'error: ' + e.message;
      console.warn('[salah] IP location failed:', e.message);
    }
  }

  // 4. Try any previously saved location (even approximate)
  debug.savedAnyTried = true;
  try {
    if (statusEl) statusEl.textContent = 'Checking any saved location...';
    const saved = await getSavedLocation();
    if (saved) {
      debug.savedAnyFound = true;
      return {
        ok: true,
        source: 'saved',
        accuracy: 'approximate',
        coords: saved,
        debug: debug
      };
    }
  } catch (e) {
    console.warn('[salah] Saved location check failed:', e.message);
  }

  // 5. All methods exhausted
  console.error('[salah] All location methods failed. Debug:', JSON.stringify(debug));

  let failMessage = 'Could not detect your location. ';
  if (!navigator.onLine) {
    failMessage += 'You are offline. Please connect to the internet and try again, or enter your city and country manually.';
  } else if (debug.gpsResult === 'GPS_DENIED') {
    failMessage += 'GPS was denied and no IP location could be found. Please enter your city and country manually.';
  } else {
    failMessage += 'Please check your internet connection and try again, or enter your city and country manually.';
  }

  return {
    ok: false,
    code: !navigator.onLine ? 'OFFLINE' : 'ALL_FAILED',
    message: failMessage,
    debug: debug
  };
}

// ─── Initialize Salah Tab ────────────────────
async function initSalahTab() {
  // Repeated tab clicks within the same popup session shouldn't re-fetch /
  // re-render — the countdown interval already keeps the view live. Config
  // changes go through saveSalahConfig / detectLocation, which render directly.
  if (salahTabInited) return;
  salahTabInited = true;

  const data = await new Promise(resolve => {
    chrome.storage.local.get(
      ['salahCity', 'salahCountry', 'salahCountryCode', 'salahRegion',
       'salahMethod', 'salahTimesCache', 'salahNotifyEnabled', 'azanSoundEnabled',
       'salahConfigured', 'salahLat', 'salahLng', 'salahUseGPS', 'salahJAKIMZone',
       'salahTimeAdjustments', 'ramadanModeEnabled'],
      resolve
    );
  });

  // Load saved adjustments
  if (data.salahTimeAdjustments) {
    salahAdjustments = { ...salahAdjustments, ...data.salahTimeAdjustments };
  }
  ramadanModeOn = data.ramadanModeEnabled === true;

  const cityInput = getSalahEl('salahCityInput');
  const countryInput = getSalahEl('salahCountryInput');
  const methodSelect = getSalahEl('salahMethodSelect');
  const configPanel = getSalahEl('salahConfig');
  const locationBar = getSalahEl('salahLocationBar');
  const locationText = getSalahEl('salahLocationText');
  const notifyToggle = getSalahEl('salahNotifyToggle');

  // Populate saved settings
  if (data.salahCity) cityInput.value = data.salahCity;
  if (data.salahCountry) countryInput.value = data.salahCountry;
  if (data.salahMethod) methodSelect.value = data.salahMethod;
  notifyToggle.checked = data.salahNotifyEnabled !== false;
  getSalahEl('azanSoundToggle').checked = data.azanSoundEnabled !== false;

  if (data.salahConfigured) {
    // Show location label
    if (data.salahCity && data.salahCountry) {
      locationText.textContent = data.salahCity + ', ' + data.salahCountry;
    } else if (data.salahLat != null && data.salahLng != null) {
      locationText.textContent = 'GPS (' + data.salahLat + ', ' + data.salahLng + ')';
    }

    configPanel.classList.add('hidden');
    locationBar.style.display = 'flex';

    // Check cache validity — fresh for today AND matching the current location
    // config (a stale cache from a previous location/method must be re-fetched).
    const todayStr = getTodayStr();
    const cache = data.salahTimesCache;
    if (cache && cache.date === todayStr && cacheMatchesConfig(cache, data)) {
      renderPrayerTimes(cache);
    } else {
      // Stale or no cache — re-fetch
      if (data.salahJAKIMZone) {
        await loadPrayerTimesJAKIM(data.salahJAKIMZone, data.salahCity, data.salahCountry);
      } else if (data.salahUseGPS && data.salahLat != null && data.salahLng != null) {
        await loadPrayerTimes(data.salahCity, data.salahCountry, data.salahMethod || 3, data.salahLat, data.salahLng);
      } else if (data.salahCity && data.salahCountry) {
        await loadPrayerTimes(data.salahCity, data.salahCountry, data.salahMethod || 3);
      }
    }
  } else {
    configPanel.classList.remove('hidden');
    locationBar.style.display = 'none';
  }
}

// ─── Save Config (manual city/country) ──────
async function saveSalahConfig() {
  const city = getSalahEl('salahCityInput').value.trim();
  const country = getSalahEl('salahCountryInput').value.trim();
  const method = parseInt(getSalahEl('salahMethodSelect').value, 10);
  const notifyOn = getSalahEl('salahNotifyToggle').checked;
  const azanOn = getSalahEl('azanSoundToggle').checked;

  if (!city || !country) {
    showSalahError('Please enter both city and country.');
    return;
  }

  // Check if Malaysia → use JAKIM
  let jakimZone = null;
  if (isMalaysia(country)) {
    jakimZone = getJAKIMZone(city);
  }

  await chrome.storage.local.set({
    salahCity: city,
    salahCountry: country,
    salahMethod: method,
    salahNotifyEnabled: notifyOn,
    azanSoundEnabled: azanOn,
    salahConfigured: true,
    salahUseGPS: false,
    salahLat: null,
    salahLng: null,
    salahJAKIMZone: jakimZone
  });

  // Update UI
  getSalahEl('salahConfig').classList.add('hidden');
  getSalahEl('salahLocationBar').style.display = 'flex';
  getSalahEl('salahLocationText').textContent = city + ', ' + country;

  notifyBg({ action: 'salahConfigUpdated' });

  if (jakimZone) {
    await loadPrayerTimesJAKIM(jakimZone, city, country);
  } else {
    await loadPrayerTimes(city, country, method);
  }
}

// ─── Refresh Prayer Times (manual button) ───
async function refreshPrayerTimes() {
  const btn = getSalahEl('salahRefreshBtn');
  btn.classList.add('spinning');
  btn.disabled = true;

  const data = await new Promise(resolve => {
    chrome.storage.local.get(
      ['salahCity', 'salahCountry', 'salahMethod', 'salahLat', 'salahLng',
       'salahUseGPS', 'salahJAKIMZone', 'salahTimesCache'],
      resolve
    );
  });

  // Force a re-fetch that bypasses the in-function cache — but keep the existing
  // cache in storage so that if the network fails we can still fall back to it.
  try {
    if (data.salahJAKIMZone) {
      await loadPrayerTimesJAKIM(data.salahJAKIMZone, data.salahCity, data.salahCountry, true);
    } else if (data.salahUseGPS && data.salahLat != null && data.salahLng != null) {
      await loadPrayerTimes(data.salahCity, data.salahCountry, data.salahMethod || 3, data.salahLat, data.salahLng, true);
    } else if (data.salahCity && data.salahCountry) {
      await loadPrayerTimes(data.salahCity, data.salahCountry, data.salahMethod || 3, null, null, true);
    }
  } finally {
    btn.classList.remove('spinning');
    btn.disabled = false;
  }
}

// ─── Load Prayer Times (Aladhan) ────────────
async function loadPrayerTimes(city, country, method, lat, lng, forceRefresh) {
  showLoadingState();

  try {
    const data = await fetchAladhanTimes(city, country, method, lat, lng, forceRefresh);
    hideOfflineWarning();
    renderPrayerTimes(data);
    notifyBg({ action: 'salahTimesLoaded', timings: data.timings });
  } catch (err) {
    // Offline fallback: show stale cache if available
    const cached = await getCachedTimes();
    if (cached && cached.timings) {
      renderPrayerTimes(cached);
      showOfflineWarning('Offline — showing cached times from ' + cached.date);
      notifyBg({ action: 'salahTimesLoaded', timings: cached.timings });
    } else {
      getSalahEl('salahLoading').style.display = 'none';
      showSalahError('No internet connection and no cached data available.');
    }
  }
}

// ─── Load Prayer Times (JAKIM) ──────────────
async function loadPrayerTimesJAKIM(zone, city, country, forceRefresh) {
  showLoadingState();

  try {
    const data = await fetchJAKIMTimes(zone, city, country, forceRefresh);
    hideOfflineWarning();
    renderPrayerTimes(data);
    notifyBg({ action: 'salahTimesLoaded', timings: data.timings });
  } catch (err) {
    // JAKIM failed → fall back to Aladhan
    console.warn('[salah] JAKIM API failed, falling back to Aladhan:', err);
    try {
      const data = await fetchAladhanTimes(city, country, 17, null, null, forceRefresh);
      hideOfflineWarning();
      renderPrayerTimes(data);
      notifyBg({ action: 'salahTimesLoaded', timings: data.timings });
    } catch (err2) {
      // Both failed → show stale cache
      const cached = await getCachedTimes();
      if (cached && cached.timings) {
        renderPrayerTimes(cached);
        showOfflineWarning('Offline — showing cached times from ' + cached.date);
        notifyBg({ action: 'salahTimesLoaded', timings: cached.timings });
      } else {
        getSalahEl('salahLoading').style.display = 'none';
        showSalahError('No internet connection and no cached data available.');
      }
    }
  }
}

// ─── Loading State (keeps existing times visible) ──
function showLoadingState() {
  getSalahEl('salahLoading').style.display = 'block';
  getSalahEl('salahError').style.display = 'none';
  hideOfflineWarning();
}

// ─── Fetch from JAKIM e-solat API ───────────
async function fetchJAKIMTimes(zone, city, country, forceRefresh) {
  const dateStr = getTodayStr();

  // Check cache (skipped on an explicit refresh)
  if (!forceRefresh) {
    const cached = await getCachedTimes();
    if (cached && cached.date === dateStr && cached.useJAKIM && cached.jakimZone === zone) {
      return cached;
    }
  }

  const url = 'https://www.e-solat.gov.my/index.php?r=esolatApi/takwimsolat&period=today&zone=' + zone;
  const response = await fetchWithTimeout(url, 8000);
  if (!response.ok) throw new Error('JAKIM API error ' + response.status);

  const json = await response.json();
  if (json.status !== 'OK!' || !Array.isArray(json.prayerTime) || json.prayerTime.length === 0) {
    throw new Error('JAKIM returned no data');
  }

  const pt = json.prayerTime[0];
  // Guard against a partial/renamed 200 response being mislabelled as "offline"
  if (!pt || !pt.fajr || !pt.dhuhr || !pt.asr || !pt.maghrib || !pt.isha || !pt.syuruk) {
    throw new Error('JAKIM response missing prayer fields (malformed)');
  }
  const timings = {
    Imsak:   pt.imsak ? pt.imsak.substring(0, 5) : pt.fajr.substring(0, 5),
    Fajr:    pt.fajr.substring(0, 5),
    Sunrise: pt.syuruk.substring(0, 5),
    Dhuhr:   pt.dhuhr.substring(0, 5),
    Asr:     pt.asr.substring(0, 5),
    Maghrib: pt.maghrib.substring(0, 5),
    Isha:    pt.isha.substring(0, 5)
  };

  // Parse hijri date from JAKIM
  let hijri = parseJAKIMHijri(pt.hijri, pt.day);
  if (!hijri) {
    // Fallback: use today's day name
    const dayName = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date().getDay()];
    hijri = {
      day: '?', month: { en: '?', ar: '?', number: 0 }, year: '?',
      weekday: { en: dayName, ar: WEEKDAY_AR[dayName] || dayName }
    };
  }

  const cacheObj = {
    date: dateStr,
    city: city || '',
    country: country || 'Malaysia',
    lat: null,
    lng: null,
    useGPS: false,
    useJAKIM: true,
    jakimZone: zone,
    method: 17,
    timezone: 'Asia/Kuala_Lumpur',
    timings: timings,
    hijri: hijri,
    fetchedAt: Date.now()
  };

  await chrome.storage.local.set({ salahTimesCache: cacheObj });
  return cacheObj;
}

// ─── Fetch from Aladhan API ──────────────────
async function fetchAladhanTimes(city, country, method, lat, lng, forceRefresh) {
  const dateStr = getTodayStr();
  const useCoords = (lat != null && lng != null);

  // Check cache (skipped on an explicit refresh)
  if (!forceRefresh) {
    const cached = await getCachedTimes();
    if (cached && cached.date === dateStr && !cached.useJAKIM && cached.method === method) {
      if (useCoords && cached.lat === lat && cached.lng === lng) return cached;
      if (!useCoords && cached.city === city && cached.country === country) return cached;
    }
  }

  // Build API URL
  let url;
  if (useCoords) {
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

  const response = await fetchWithTimeout(url, 8000);
  if (!response.ok) throw new Error('API returned ' + response.status);

  const json = await response.json();
  if (json.code !== 200) throw new Error(json.data || 'API error');
  // Guard against a partial/renamed 200 response being mislabelled as "offline"
  if (!json.data || !json.data.timings || !json.data.date || !json.data.date.hijri) {
    throw new Error('Aladhan response missing expected fields (malformed)');
  }

  const timings = {};
  for (const p of PRAYERS) {
    const raw = json.data.timings[p.key];
    if (!raw) throw new Error('Aladhan response missing timing: ' + p.key);
    timings[p.key] = raw.split(' ')[0];
  }
  // Imsak (Suhoor end) — used by Ramadan mode
  if (json.data.timings.Imsak) {
    timings.Imsak = json.data.timings.Imsak.split(' ')[0];
  }

  const hijri = json.data.date.hijri;
  const meta = json.data.meta || {};
  const cacheObj = {
    date: dateStr,
    city: city || '',
    country: country || '',
    lat: useCoords ? lat : null,
    lng: useCoords ? lng : null,
    useGPS: useCoords,
    useJAKIM: false,
    jakimZone: null,
    method: method,
    timezone: meta.timezone || null,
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
  return cacheObj;
}

function getCachedTimes() {
  return new Promise(resolve => {
    chrome.storage.local.get(['salahTimesCache'], data => {
      resolve(data.salahTimesCache || null);
    });
  });
}

// True when a cached times object still matches the user's current location
// config (so we can render it without a network round-trip).
function cacheMatchesConfig(cache, cfg) {
  if (!cache) return false;
  if (cfg.salahJAKIMZone) {
    return cache.useJAKIM === true && cache.jakimZone === cfg.salahJAKIMZone;
  }
  const method = cfg.salahMethod || 3;
  if (cfg.salahUseGPS && cfg.salahLat != null && cfg.salahLng != null) {
    return !cache.useJAKIM && cache.method === method &&
           cache.lat === cfg.salahLat && cache.lng === cfg.salahLng;
  }
  if (cfg.salahCity && cfg.salahCountry) {
    return !cache.useJAKIM && cache.method === method &&
           cache.city === cfg.salahCity && cache.country === cfg.salahCountry;
  }
  return true; // no distinguishing config — accept a same-day cache
}

// ─── Time Adjustment Helpers ────────────────
function adjustTimeStr(timeStr, offsetMin) {
  if (!offsetMin) return timeStr;
  const [h, m] = timeStr.split(':').map(Number);
  let totalMin = h * 60 + m + offsetMin;
  if (totalMin < 0) totalMin += 1440;
  if (totalMin >= 1440) totalMin -= 1440;
  return String(Math.floor(totalMin / 60)).padStart(2, '0') + ':' + String(totalMin % 60).padStart(2, '0');
}

function getAdjustedTimings(timings) {
  const adjusted = {};
  for (const key of Object.keys(timings)) {
    adjusted[key] = adjustTimeStr(timings[key], salahAdjustments[key] || 0);
  }
  return adjusted;
}

function formatOffset(val) {
  if (val === 0) return '0 min';
  return (val > 0 ? '+' : '') + val + ' min';
}

function to12Hour(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return h12 + ':' + String(m).padStart(2, '0') + ' ' + suffix;
}

function hasAnyAdjustment() {
  return Object.values(salahAdjustments).some(v => v !== 0);
}

// ─── Render Prayer Times ─────────────────────
function renderPrayerTimes(data) {
  getSalahEl('salahLoading').style.display = 'none';
  getSalahEl('salahError').style.display = 'none';

  // Store raw timings for re-renders after adjustment
  currentRawTimings = data.timings;
  currentTimezone = data.timezone || null;

  // Hijri date — prefer the authoritative date from the source API (JAKIM's
  // official date can differ from Umm al-Qura by a day). Fall back to the Intl
  // Umm al-Qura calendar when the API date is missing.
  const hijriDateEl = getSalahEl('hijriDate');
  const h = data.hijri;
  if (h && h.day && h.day !== '?' && h.month && h.month.en && h.month.en !== '?') {
    const wkEn = (h.weekday && h.weekday.en) ? h.weekday.en + ', ' : '';
    const wkAr = (h.weekday && h.weekday.ar) ? h.weekday.ar + '، ' : '';
    hijriDateEl.style.display = 'block';
    getSalahEl('hijriDateAr').textContent = wkAr + h.day + ' ' + h.month.ar + ' ' + h.year + ' هـ';
    getSalahEl('hijriDateEn').textContent = wkEn + h.day + ' ' + h.month.en + ' ' + h.year + ' AH';
  } else {
    try {
      const now = new Date();
      const arHijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      }).format(now);
      const enHijri = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      }).format(now);

      hijriDateEl.style.display = 'block';
      getSalahEl('hijriDateAr').textContent = arHijri;
      getSalahEl('hijriDateEn').textContent = enHijri;
    } catch (e) {
      hijriDateEl.style.display = 'none';
    }
  }

  // Apply adjustments
  const adjTimings = getAdjustedTimings(data.timings);

  // Build prayer rows
  const listEl = getSalahEl('salahTimesList');
  listEl.innerHTML = '';

  for (const prayer of PRAYERS) {
    const offset = salahAdjustments[prayer.key] || 0;
    const row = document.createElement('div');
    row.className = 'salah-time-row';
    row.dataset.prayer = prayer.key;
    row.innerHTML =
      '<span class="salah-prayer-icon">' + prayer.icon + '</span>' +
      '<span class="salah-prayer-name">' + prayer.nameEn + '</span>' +
      '<span class="salah-prayer-name-ar">' + prayer.nameAr + '</span>' +
      '<div class="salah-adjust-controls" style="display:' + (adjustMode ? 'flex' : 'none') + ';">' +
        '<button class="adjust-btn" data-prayer="' + prayer.key + '" data-dir="-1">\u2212</button>' +
        '<span class="adjust-value' + (offset !== 0 ? ' has-offset' : '') + '">' + formatOffset(offset) + '</span>' +
        '<button class="adjust-btn" data-prayer="' + prayer.key + '" data-dir="1">+</button>' +
      '</div>' +
      '<span class="salah-prayer-time">' + to12Hour(adjTimings[prayer.key]) + '</span>';
    listEl.appendChild(row);
  }

  listEl.style.display = 'flex';
  getSalahEl('salahNextPrayer').style.display = 'block';

  // Show adjust bar
  getSalahEl('salahAdjustBar').style.display = 'flex';
  getSalahEl('salahAdjustReset').style.display = hasAnyAdjustment() ? 'inline-block' : 'none';

  highlightRows(adjTimings, true);
  updateRamadanCard(adjTimings);
  startSalahCountdown(adjTimings);
}

// ─── Next / Current Prayer Logic ─────────────
function getNextPrayer(timings) {
  const nowMinutes = nowInTz().minutes;

  for (const prayer of PRAYERS) {
    const parts = timings[prayer.key].split(':');
    const prayerMinutes = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    if (prayerMinutes > nowMinutes) {
      return { prayer: prayer, timeStr: timings[prayer.key], isTomorrow: false };
    }
  }

  return { prayer: PRAYERS[0], timeStr: timings['Fajr'], isTomorrow: true };
}

function getCurrentPrayer(timings) {
  const nowMinutes = nowInTz().minutes;
  let current = null;

  for (const prayer of PRAYERS) {
    const parts = timings[prayer.key].split(':');
    if (parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10) <= nowMinutes) {
      current = prayer;
    }
  }
  return current;
}

// ─── Live Countdown ──────────────────────────
function startSalahCountdown(timings) {
  if (salahCountdownInterval) clearInterval(salahCountdownInterval);

  function tick() {
    const next = getNextPrayer(timings);
    if (!next) return;

    const nameEl = getSalahEl('salahNextName');
    const countdownEl = getSalahEl('salahNextCountdown');

    nameEl.textContent = next.prayer.icon + ' ' + next.prayer.nameEn + '  \u2013  ' + next.prayer.nameAr;

    // Compute the remaining time purely from minutes-in-the-location-timezone,
    // so the countdown is correct even when the browser timezone differs.
    const parts = next.timeStr.split(':');
    const prayerMin = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    const nowMin = nowInTz().minutes;
    let diffMin = prayerMin - nowMin;
    if (next.isTomorrow) diffMin = prayerMin + 1440 - nowMin;
    if (diffMin < 0) diffMin += 1440;

    let diff = Math.max(0, Math.round(diffMin * 60000));
    const h = Math.floor(diff / 3600000); diff %= 3600000;
    const m = Math.floor(diff / 60000);   diff %= 60000;
    const s = Math.floor(diff / 1000);

    countdownEl.textContent =
      String(h).padStart(2, '0') + ':' +
      String(m).padStart(2, '0') + ':' +
      String(s).padStart(2, '0');

    highlightRows(timings);
    updateRamadanCard(timings);
  }

  tick();
  salahCountdownInterval = setInterval(tick, 1000);
}

// ─── Highlight Rows ──────────────────────────
function highlightRows(timings, force) {
  const current = getCurrentPrayer(timings);
  const next = getNextPrayer(timings);
  const currentKey = current ? current.key : null;
  const nextKey = (next && !next.isTomorrow) ? next.prayer.key : null;

  // Skip DOM updates if nothing changed
  if (!force && currentKey === lastHighlightCurrent && nextKey === lastHighlightNext) return;
  lastHighlightCurrent = currentKey;
  lastHighlightNext = nextKey;

  const rows = document.querySelectorAll('.salah-time-row');
  rows.forEach(row => {
    row.classList.remove('current', 'next');
    if (currentKey && row.dataset.prayer === currentKey) {
      row.classList.add('current');
    }
    if (nextKey && row.dataset.prayer === nextKey) {
      row.classList.add('next');
    }
  });
}

// ─── Helpers ─────────────────────────────────
function getTodayStr() {
  const d = new Date();
  return String(d.getDate()).padStart(2, '0') + '-' +
         String(d.getMonth() + 1).padStart(2, '0') + '-' +
         d.getFullYear();
}

function showSalahError(msg) {
  const el = getSalahEl('salahError');
  el.textContent = msg;
  el.style.display = 'block';
}

function showOfflineWarning(msg) {
  const el = getSalahEl('salahOfflineWarning');
  if (el) {
    el.textContent = msg;
    el.style.display = 'block';
  }
}

function hideOfflineWarning() {
  const el = getSalahEl('salahOfflineWarning');
  if (el) el.style.display = 'none';
}

// ─── Flash "Saved!" Badge ───────────────────
let savedTimeout = null;
function flashSaved() {
  const badge = getSalahEl('salahSavedBadge');
  if (!badge) return;
  badge.classList.add('show');
  if (savedTimeout) clearTimeout(savedTimeout);
  savedTimeout = setTimeout(() => badge.classList.remove('show'), 1200);
}

// ─── Adjust Mode Toggle ────────────────────
function toggleAdjustMode() {
  adjustMode = !adjustMode;
  const toggleBtn = getSalahEl('salahAdjustToggle');
  toggleBtn.classList.toggle('active', adjustMode);

  // Show/hide per-prayer controls
  document.querySelectorAll('.salah-adjust-controls').forEach(el => {
    el.style.display = adjustMode ? 'flex' : 'none';
  });
}

// ─── Adjust a Single Prayer Time ────────────
async function adjustPrayerTime(prayerKey, direction) {
  salahAdjustments[prayerKey] = (salahAdjustments[prayerKey] || 0) + direction;

  // Clamp to ±60 minutes
  if (salahAdjustments[prayerKey] > 60) salahAdjustments[prayerKey] = 60;
  if (salahAdjustments[prayerKey] < -60) salahAdjustments[prayerKey] = -60;

  // Save to storage. Await the write before notifying the background: it reads
  // salahTimeAdjustments back from storage when it (re)schedules the alarms, so
  // the write must land first or the alarms use the previous offsets.
  await chrome.storage.local.set({ salahTimeAdjustments: salahAdjustments });
  flashSaved();

  // Re-render with updated adjustments
  if (currentRawTimings) {
    const adjTimings = getAdjustedTimings(currentRawTimings);

    // Update just the changed row (fast)
    const row = document.querySelector('.salah-time-row[data-prayer="' + prayerKey + '"]');
    if (row) {
      const offset = salahAdjustments[prayerKey];
      const valEl = row.querySelector('.adjust-value');
      const timeEl = row.querySelector('.salah-prayer-time');
      if (valEl) {
        valEl.textContent = formatOffset(offset);
        valEl.classList.toggle('has-offset', offset !== 0);
      }
      if (timeEl) {
        timeEl.textContent = to12Hour(adjTimings[prayerKey]);
      }
    }

    // Update reset button visibility
    getSalahEl('salahAdjustReset').style.display = hasAnyAdjustment() ? 'inline-block' : 'none';

    // Update countdown and highlights with adjusted times
    highlightRows(adjTimings);
    startSalahCountdown(adjTimings);

    // Re-schedule alarms with adjusted times
    notifyBg({ action: 'salahTimesLoaded', timings: currentRawTimings });
  }
}

// ─── Reset All Adjustments ──────────────────
async function resetAdjustments() {
  salahAdjustments = { Fajr: 0, Sunrise: 0, Dhuhr: 0, Asr: 0, Maghrib: 0, Isha: 0 };
  // Await the write before notifying the background (see adjustPrayerTime).
  await chrome.storage.local.set({ salahTimeAdjustments: salahAdjustments });
  flashSaved();

  // Re-render fully
  if (currentRawTimings) {
    // Update all rows
    document.querySelectorAll('.salah-time-row').forEach(row => {
      const key = row.dataset.prayer;
      const valEl = row.querySelector('.adjust-value');
      const timeEl = row.querySelector('.salah-prayer-time');
      if (valEl) {
        valEl.textContent = formatOffset(0);
        valEl.classList.remove('has-offset');
      }
      if (timeEl) {
        timeEl.textContent = to12Hour(currentRawTimings[key]);
      }
    });

    getSalahEl('salahAdjustReset').style.display = 'none';

    highlightRows(currentRawTimings);
    startSalahCountdown(currentRawTimings);

    // Re-schedule alarms with raw times
    notifyBg({ action: 'salahTimesLoaded', timings: currentRawTimings });
  }
}
