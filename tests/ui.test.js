import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const matchSource = readFileSync(new URL('../match.js', import.meta.url), 'utf8');
const { formatSalary, formatExperience, toggleShortlist } = new Function(matchSource + '; return { formatSalary, formatExperience, toggleShortlist };')();
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');



test('salary and experience badges show detected ranges and honest unknown states', () => {
  assert.equal(formatSalary({ min: 3500000, max: 4500000 }), '₹35L–₹45L');
  assert.equal(formatSalary({ min: 10000000, max: 12500000 }), '₹1Cr–₹1.3Cr');
  assert.equal(formatSalary(null), 'Salary not detected');
  assert.equal(formatExperience({ min: 5, max: 8 }), '5–8 yrs');
  assert.equal(formatExperience(null), 'Experience not listed');
});

test('shortlist toggles persist IDs under a separate versioned key', () => {
  const entries = new Map();
  const storage = {
    getItem: key => entries.get(key) || null,
    setItem: (key, value) => entries.set(key, value)
  };
  assert.deepEqual(toggleShortlist(storage, 42), { shortlisted: true, ids: ['42'] });
  assert.equal(entries.get('careerpilot.shortlist.v1'), '["42"]');
  assert.deepEqual(toggleShortlist(storage, '42'), { shortlisted: false, ids: [] });
  assert.equal(entries.get('careerpilot.shortlist.v1'), '[]');
});

test('shortlist storage errors are surfaced to the caller', () => {
  const brokenStorage = { getItem: () => null, setItem: () => { throw new Error('storage blocked'); } };
  assert.throws(() => toggleShortlist(brokenStorage, 'job-1'), /storage blocked/);
});

test('job card UI exposes bookmark state accessibly and renders score evidence as text chips', () => {
  assert.match(app, /className = 'shortlist-toggle'/);
  assert.match(app, /setAttribute\('aria-pressed', String\(selected\)\)/);
  assert.ok(app.includes("? 'Remove from shortlist: ' : 'Add to shortlist: ') + job.title"));
  assert.match(app, /chip\.textContent = reason/);
  assert.match(app, /formatSalary\(job\.match\.salary\)/);
  assert.match(app, /formatExperience\(job\.match\.experience\)/);
  assert.match(app, /find\('details span'\)\.textContent = 'Saved'/);
  assert.match(app, /Could not save your shortlist/);
  assert.match(css, /\.shortlist-toggle\{[^}]*min-width:42px;min-height:42px/s);
  assert.match(css, /:focus-visible\{outline:3px solid var\(--focus\)/);
});

test('theme initializes from system preference and allows a persisted override', () => {
  assert.match(app, /window\.matchMedia\('\(prefers-color-scheme: dark\)'\)/);
  assert.match(app, /localStorage\.getItem\('careerpilot\.theme'\)/);
  assert.match(app, /localStorage\.setItem\('careerpilot\.theme'/);
  assert.match(css, /:root\[data-theme="dark"\]/);
  assert.match(css, /--surface:/);
  assert.match(css, /--text:/);
});

test('filter panel remains sticky without creating an internal scroll area', () => {
  assert.match(app, /className = 'filter-panel'/);
  assert.match(css, /\.filter-panel\{position:sticky;top:64px/);
  assert.ok(css.includes('.filter-panel{top:58px;padding:9px')); assert.ok(css.includes('.filter-panel:not(.filters-open)>.bar.tools{display:none}')); assert.ok(css.includes('.filter-panel.filters-open{position:static}')); assert.ok(css.includes('.filters-toggle{display:none}'));
  assert.doesNotMatch(css, /\.filter-panel\{[^}]*overflow:\s*(auto|scroll)/s);
  assert.match(css, /overflow-x:clip/);
});

test('filter, shortlist, and applications empty states provide relevant actions', () => {
  assert.match(app, /Your shortlist is empty/);
  assert.match(app, /No applications yet/);
  assert.match(app, /No jobs match these filters/);
  assert.match(app, /Browse all jobs/);
  assert.match(app, /Reset filters/);
  assert.match(app, /action\.onclick = boardView === 'all' && !jobs\.length \? \(\) => loadJobs\(\)/);
});

test('mobile cards compact while form controls preserve touch target size', () => {
  assert.match(css, /@media\(max-width:640px\)/);
  assert.match(css, /article\{padding:14px/);
  assert.match(css, /button,input,select,textarea\{[^}]*min-height:42px/);
});

test('owner view shows jobs before collapsed presets and insights', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.indexOf('id="list"') < html.indexOf('Presets &amp; filters'));
  assert.ok(html.indexOf('Presets &amp; filters') < html.indexOf('<summary>Insights</summary>'));
  assert.doesNotMatch(html, /<details class="panel owner-panel" open>/);
  assert.match(app, /panel\.append\(toolBar\)/);
});

test('job refresh status is independent of discovery health', () => {
  const nodes = {'refresh-health': {dataset:{}}, 'job-health': {}};
  const start = app.indexOf('function showJobHealth');
  const end = app.indexOf('const healthDate', start);
  const show = new Function('$', app.slice(start, end) + 'return showJobHealth;')(id => nodes[id]);
  show('error', 'Refresh failed');
  assert.equal(nodes['refresh-health'].dataset.state, 'error');
  assert.equal(nodes['job-health'].textContent, 'Refresh failed');
  show('ok', 'Jobs loaded');
  assert.equal(nodes['refresh-health'].dataset.state, 'ok');
  assert.match(app, /const searchBar = .*closest/);
});
