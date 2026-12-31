const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('email and password sign-in sits alongside the magic link', () => {
  assert.match(app, /signInWithPassword\(\{ email:.*password \}\)/);
  assert.match(index, /id="password" type="password" autocomplete="current-password"/);
  assert.match(index, /id="password-sign-in"/);
  assert.match(index, /id="magic-link"/);
});

test('magic links cannot create users and there is no sign-up', () => {
  assert.match(app, /create_user:\s*false/);
  assert.doesNotMatch(app, /signUp/);
});

test('the Supabase session persists and auto-refreshes', () => {
  assert.match(app, /autoRefreshToken:\s*true/);
  assert.match(app, /persistSession:\s*true/);
  assert.match(app, /detectSessionInUrl:\s*true/);
  assert.match(app, /localStorage\.setItem\(SESSION_KEY/);
  assert.match(index, /cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2/);
  assert.match(index, /script-src 'self' https:\/\/cdn\.jsdelivr\.net/);
});

test('password recovery links show a set-new-password form', () => {
  assert.match(index, /id="recovery" hidden/);
  assert.match(index, /id="new-password"[^>]*autocomplete="new-password"/);
  assert.match(index, /id="confirm-password"/);
  assert.match(index, /Set new password/);
  assert.match(app, /get\('type'\) === 'recovery'/);
  assert.match(app, /PASSWORD_RECOVERY/);
  assert.match(app, /if \(passwordRecovery\) \{ showRecovery\(\); return; \}/);
});

test('recovery detection survives PKCE code, consumed hash and reload', () => { assert.ok(app.includes("authQuery.has('code') && recoveryPending")); assert.ok(app.includes('localStorage.setItem(recoveryPendingKey')); assert.ok(app.includes('sessionStorage.getItem(recoveryActiveKey)')); assert.ok(app.includes("authHash.get('type') === 'recovery'")); assert.ok(app.includes("verifyOtp({ type: 'recovery', token_hash:")); assert.ok(app.includes("event === 'SIGNED_IN' && passwordRecovery")); assert.ok(app.includes('redirectTo: location.origin + location.pathname')); assert.ok(app.includes('Recovery link expired or invalid')); assert.ok(index.includes('app.js?v=18')); });

test('setting a new password updates the user then returns to sign-in', () => {
  assert.match(app, /auth\.updateUser\(\{ password \}\)/);
  assert.match(app, /Password updated\. Sign in with your new password\./);
  assert.match(index, /id="forgot-password"/);
  assert.match(app, /resetPasswordForEmail\(email, \{ redirectTo:/);
});

test('inactivity sign-out is 30 days', () => {
  assert.match(app, /INACTIVITY_MS = 30 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(app, /30 days of inactivity/);
});
const boot = fs.readFileSync(path.join(root, 'auth-boot.js'), 'utf8');

test('mobile sign-in: boot guard runs before the deferred app and never throws', () => {
  assert.match(index, /<script src="auth-boot\.js\?v=1"><\/script>/);
  assert.doesNotMatch(index, /<script defer src="auth-boot/);
  assert.match(boot, /__careerpilot_probe__/);
  assert.match(boot, /memoryStorage/);
  assert.match(boot, /Loading sign-in/);
  assert.match(boot, /did not load/);
});

test('mobile sign-in: password is primary and email links explain same-browser PKCE', () => {
  assert.match(boot, /auth-help/);
  assert.match(boot, /signing in with your password above is the most reliable/);
  assert.match(boot, /opened in this same browser on this device/);
  assert.match(boot, /copy the newest link and paste it into this browser/);
  assert.match(app, /Email links only work in the browser that requested them/);
});

test('mobile sign-in: hung requests time out with guidance instead of a blank tab', () => {
  assert.match(boot, /AbortController/);
  assert.match(boot, /\/auth\/v1\//);
  assert.match(boot, /15000/);
  assert.match(boot, /The request timed out/);
  assert.match(app, /Checking your sign-in link timed out/);
  assert.match(app, /Signing in/);
  assert.match(app, /Sending link/);
  assert.match(app, /Sending recovery link/);
});

test('recovery links are recognised cross-browser and finished in the same tab', () => {
  assert.match(app, /redirectTo: location\.origin \+ location\.pathname \+ '\?recovery=1'/);
  assert.match(boot, /cp-password-recovery-pending/);
  assert.match(boot, /3600000/);
  assert.match(boot, /careerpilot\.recoveryCode/);
  assert.match(boot, /query\.delete\('code'\)/);
  assert.match(app, /exchangeCodeForSession\(recoveryCode\)/);
  assert.match(app, /Checking your recovery link in this browser/);
  assert.match(app, /Recovery link confirmed in this browser/);
  assert.match(app, /Request a new recovery link in this browser/);
});
