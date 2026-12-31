'use strict';
/* Mobile sign-in boot guard. This is a classic script at the end of index.html, so it runs before the deferred app.js even though its tag sits after the deferred tags. It must never throw: every step is guarded, and app.js still works if this file fails to load.
   Why it exists:
   1. In-app browsers (mail/social webviews) and some private modes throw on localStorage/sessionStorage access. app.js reads storage at the top level, so one throw left a dead sign-in form. We probe storage first and fall back to memory.
   2. No request had a timeout, so a hung connection left "doesn't load" forever with the login form hidden. We time out fetches and say so.
   3. A password-recovery link carries a PKCE code just like a magic link. app.js treated every ?code= as a magic link and tried to exchange a recovery code with the magic-link verifier (or none), consuming/failing it before Supabase could exchange it with the recovery verifier stored by resetPasswordForEmail. We stash a recovery code and remove it from the URL before app.js sees it; app.js then exchanges it via exchangeCodeForSession in this same browser tab. */
(() => {
  const memoryStorage = () => {
    const map = new Map();
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(String(k), String(v)),
      removeItem: (k) => map.delete(k),
      clear: () => map.clear(),
      key: (i) => [...map.keys()][i] ?? null,
      get length() { return map.size; },
    };
  };
  for (const name of ['localStorage', 'sessionStorage']) {
    try {
      const probe = '__careerpilot_probe__';
      window[name].setItem(probe, '1');
      window[name].removeItem(probe);
    } catch {
      try { Object.defineProperty(window, name, { value: memoryStorage(), configurable: true }); } catch { /* app.js guards its own reads where it can */ }
    }
  }

  // Time out hung requests instead of spinning forever. Callers that pass
  // their own signal keep full control.
  if (window.fetch && !window.__careerpilotFetchTimeout) {
    window.__careerpilotFetchTimeout = true;
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input, init = {}) => {
      if (init && init.signal) return originalFetch(input, init);
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      const timeoutMs = url.includes('/auth/v1/') ? 15000 : 20000;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      return originalFetch(input, { ...init, signal: controller.signal })
        .catch((error) => {
          if (error && error.name === 'AbortError') {
            const timedOut = new Error('The request timed out. Check your connection and try again.');
            timedOut.name = 'TimeoutError';
            throw timedOut;
          }
          throw error;
        })
        .finally(() => clearTimeout(timer));
    };
  }

  // Keep a recovery code out of the magic-link exchange (see header). The
  // recovery intent stays in the URL as recovery=1 so app.js shows the
  // recovery form in this tab, and the code is handed over via sessionStorage.
  // recoveryPendingKey in app.js is 'cp-password-recovery-pending' and only
  // counts for one hour, so a stale flag cannot hijack a magic link.
  try {
    const query = new URLSearchParams(location.search);
    const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
    let recoveryPending = false;
    try { recoveryPending = Date.now() - Number(localStorage.getItem('cp-password-recovery-pending') || 0) < 3600000; } catch { /* storage shim above */ }
    const isRecovery = query.get('recovery') === '1' || query.get('type') === 'recovery' || hash.get('type') === 'recovery' || (recoveryPending && query.has('code'));
    if (isRecovery && query.has('code')) {
      try { sessionStorage.setItem('careerpilot.recoveryCode', query.get('code')); } catch { /* app.js will show same-browser guidance */ }
      query.delete('code');
      query.set('recovery', '1');
      history.replaceState(null, '', `${location.pathname}?${query}${location.hash}`);
    } else if (isRecovery && hash.get('access_token')) {
      try {
        sessionStorage.setItem('careerpilot.recoveryTokens', JSON.stringify({
          access_token: hash.get('access_token'),
          refresh_token: hash.get('refresh_token') || '',
        }));
      } catch { /* app.js will show same-browser guidance */ }
      history.replaceState(null, '', `${location.pathname}?recovery=1`);
    }
  } catch { /* never block sign-in on the guard */ }

  // Password is the primary route on mobile; email links only work in the
  // browser that requested them (PKCE verifier lives in that browser's
  // storage), so say that before the user taps a link inside a mail app.
  try {
    const login = document.getElementById('login');
    const msg = document.getElementById('msg');
    if (login && !document.getElementById('auth-help')) {
      const help = document.createElement('p');
      help.id = 'auth-help';
      help.textContent = 'On mobile, signing in with your password above is the most reliable option. Email links must be opened in this same browser on this device: if your mail app opens links inside itself, copy the newest link and paste it into this browser instead. Links opened in a different browser or app cannot finish signing you in.';
      login.appendChild(help);
    }
    const buttons = ['password-sign-in', 'magic-link', 'forgot-password'].map((id) => document.getElementById(id)).filter(Boolean);
    if (msg && login && !login.hidden) {
      msg.textContent = 'Loading sign-in\u2026';
      buttons.forEach((button) => { button.disabled = true; });
      // If app.js loaded (it sets login.onsubmit) but is an older cached copy
      // that does not re-enable the buttons, do it here. If it never loaded,
      // say so instead of leaving a dead form.
      setTimeout(() => {
        if (login.onsubmit) {
          buttons.forEach((button) => { button.disabled = false; });
          if (msg.textContent.startsWith('Loading sign-in')) msg.textContent = '';
        }
      }, 4000);
      setTimeout(() => {
        if (!login.onsubmit && msg.textContent.startsWith('Loading sign-in')) {
          msg.textContent = 'Sign-in did not load. Check your connection, then reload this page in Safari or Chrome rather than inside a mail or social app.';
        }
      }, 12000);
    }
  } catch { /* guidance is best-effort */ }
})();
