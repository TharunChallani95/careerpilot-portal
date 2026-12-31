// Meaningful preset filters; advanced controls stay collapsed.
(() => {
  const board = document.getElementById('board');
  const list = document.getElementById('list');
  if (!board || !list || board.dataset.presets) return;
  board.dataset.presets = '1';
  const panelSummary = board.querySelector('.owner-panel > summary');
  if (panelSummary) panelSummary.textContent = 'Advanced filters';
  const presets = [['best', 'Best India DevOps/GenAI'], ['new', 'New'], ['shortlisted', 'Shortlisted'], ['applied', 'Applied'], ['international', 'International sponsorship']];
  const nav = document.createElement('nav');
  nav.className = 'presets';
  nav.setAttribute('aria-label', 'Job presets');
  nav.innerHTML = presets.map(([key, label]) => `<button type="button" data-preset="${key}" aria-pressed="false">${label}</button>`).join('');
  list.before(nav);
  const insights = document.getElementById('insights');
  const collect = () => {
    if (!insights) return;
    ['count', 'reminders'].forEach(id => { const node = document.getElementById(id); if (node && !insights.contains(node)) insights.appendChild(node); });
    const reminders = document.getElementById('reminders');
    if (reminders) reminders.hidden = /no follow-ups due/i.test(reminders.textContent || '');
  };
  collect();
  new MutationObserver(collect).observe(board, { childList: true, subtree: true });
  const set = (id, value) => { const node = document.getElementById(id); if (node) node.value = value; };
  const check = (id, value) => { const node = document.getElementById(id); if (node) node.checked = value; };
  const fire = () => ['q', 'filter', 'profile', 'sort', 'threshold', 'region', 'family', 'company', 'source', 'fresh', 'norisk', 'support', 'remote', 'visa', 'attention'].forEach(id => { const node = document.getElementById(id); if (node) { node.dispatchEvent(new Event('input', { bubbles: true })); node.dispatchEvent(new Event('change', { bubbles: true })); } });
  const reset = () => { set('q', ''); set('filter', ''); set('profile', ''); set('company', ''); set('source', ''); set('family', ''); set('region', ''); set('threshold', '0'); set('sort', 'match'); set('fresh', '0'); ['norisk', 'support', 'remote', 'visa', 'attention'].forEach(id => check(id, false)); };
  nav.addEventListener('click', event => {
    const button = event.target.closest('[data-preset]');
    if (!button) return;
    nav.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    reset();
    const preset = button.dataset.preset;
    if (preset === 'best') { set('profile', 'india'); set('region', 'india'); set('family', 'devops-genai'); set('threshold', '80'); }
    if (preset === 'new') { set('fresh', '7'); set('sort', 'date'); }
    if (preset === 'international') { set('profile', 'international'); check('visa', true); }
    if (preset === 'shortlisted' || preset === 'applied') {
      const view = document.getElementById(preset === 'shortlisted' ? 'view-shortlist' : 'view-applications');
      if (view) { view.click(); fire(); return; }
      set('filter', preset);
    } else {
      const all = document.getElementById('view-all');
      if (all) all.click();
    }
    fire();
  });
})();
