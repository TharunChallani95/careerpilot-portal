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

test('inactivity sign-out is 30 days', () => {
  assert.match(app, /INACTIVITY_MS = 30 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(app, /30 days of inactivity/);
});
