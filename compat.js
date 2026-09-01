/* ============================================
   CROSS-BROWSER COMPAT SHIM
   Load this FIRST in every context (popup, offscreen, background).

   Chrome/Chromium: the native `chrome.*` API is already dual-mode (it accepts
   a callback OR returns a promise), so this file does nothing.

   Firefox: only the promise-based `browser.*` API is available and it does NOT
   accept Chrome-style callbacks. This extension mixes both styles, so here we
   build a Chrome-compatible `chrome` object over `browser.*` that supports
   BOTH a trailing callback and a returned promise, and emulates
   `chrome.runtime.lastError`.
   ============================================ */

(function () {
  'use strict';
  const g = (typeof globalThis !== 'undefined') ? globalThis
          : (typeof self !== 'undefined') ? self : this;

  // Chrome/Chromium never defines the `browser` global natively → keep native chrome.*
  if (typeof g.browser === 'undefined' || !g.browser.runtime) return;

  const b = g.browser;
  let _lastError = null;

  // Wrap a promise-returning method so it also accepts a trailing callback and
  // populates chrome.runtime.lastError (cleared again right after the callback).
  function dual(fn, ctx) {
    if (typeof fn !== 'function') return undefined;
    return function (...args) {
      const cb = (typeof args[args.length - 1] === 'function') ? args.pop() : null;
      let p;
      try {
        p = Promise.resolve(fn.apply(ctx, args));
      } catch (e) {
        p = Promise.reject(e);
      }
      if (cb) {
        p.then(
          (res) => { _lastError = null; try { cb(res); } finally { _lastError = null; } },
          (err) => {
            _lastError = { message: (err && err.message) || String(err) };
            try { cb(); } finally { _lastError = null; }
          }
        );
        return; // Chrome callback style returns undefined
      }
      return p;
    };
  }

  // For methods Firefox lacks (e.g. action.setBadgeTextColor): a dual-mode no-op.
  function noop() {
    return dual(() => Promise.resolve(), null);
  }

  const chrome = {};

  // ── runtime ──
  chrome.runtime = {
    sendMessage: dual(b.runtime.sendMessage, b.runtime),
    getURL: b.runtime.getURL.bind(b.runtime),
    getManifest: b.runtime.getManifest.bind(b.runtime),
    onMessage: b.runtime.onMessage,
    onInstalled: b.runtime.onInstalled,
    onStartup: b.runtime.onStartup,
    // getContexts / offscreen intentionally omitted → HAS_OFFSCREEN is false on Firefox
    get lastError() { return _lastError; }
  };
  if (b.runtime.connect) chrome.runtime.connect = b.runtime.connect.bind(b.runtime);

  // ── storage ──
  chrome.storage = {
    local: {
      get: dual(b.storage.local.get, b.storage.local),
      set: dual(b.storage.local.set, b.storage.local),
      remove: dual(b.storage.local.remove, b.storage.local),
      clear: dual(b.storage.local.clear, b.storage.local)
    },
    onChanged: b.storage.onChanged
  };
  if (b.storage.sync) {
    chrome.storage.sync = {
      get: dual(b.storage.sync.get, b.storage.sync),
      set: dual(b.storage.sync.set, b.storage.sync),
      remove: dual(b.storage.sync.remove, b.storage.sync),
      clear: dual(b.storage.sync.clear, b.storage.sync)
    };
  }

  // ── alarms ──
  chrome.alarms = {
    create: dual(b.alarms.create, b.alarms),
    get: dual(b.alarms.get, b.alarms),
    getAll: dual(b.alarms.getAll, b.alarms),
    clear: dual(b.alarms.clear, b.alarms),
    clearAll: dual(b.alarms.clearAll, b.alarms),
    onAlarm: b.alarms.onAlarm
  };

  // ── notifications ──
  chrome.notifications = {
    create: dual(b.notifications.create, b.notifications),
    clear: dual(b.notifications.clear, b.notifications),
    getAll: dual(b.notifications.getAll, b.notifications),
    onClicked: b.notifications.onClicked,
    onClosed: b.notifications.onClosed,
    // Firefox has no notification buttons, so onButtonClicked may be absent —
    // provide a stub event so addListener() calls don't throw.
    onButtonClicked: b.notifications.onButtonClicked ||
      { addListener() {}, removeListener() {}, hasListener() { return false; } }
  };

  // ── action (browser action / toolbar) ──
  const act = b.action || b.browserAction;
  if (act) {
    chrome.action = {
      setBadgeText: dual(act.setBadgeText, act),
      setBadgeBackgroundColor: dual(act.setBadgeBackgroundColor, act),
      // Firefox does not support setBadgeTextColor → dual no-op
      setBadgeTextColor: act.setBadgeTextColor ? dual(act.setBadgeTextColor, act) : noop(),
      setIcon: dual(act.setIcon, act),
      setTitle: act.setTitle ? dual(act.setTitle, act) : noop()
    };
  }

  // ── tabs ──
  if (b.tabs) {
    chrome.tabs = { create: dual(b.tabs.create, b.tabs) };
  }

  // Override the native (callback-only) chrome with our dual-mode wrapper.
  try {
    g.chrome = chrome;
  } catch (e) {
    try {
      Object.defineProperty(g, 'chrome', { value: chrome, writable: true, configurable: true });
    } catch (e2) {
      console.warn('[compat] could not override chrome global:', e2 && e2.message);
    }
  }
})();
