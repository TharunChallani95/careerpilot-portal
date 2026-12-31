// Simplified owner view: jobs first, details in collapsed Insights.
(() => {
  const board = document.getElementById('board');
  if (!board || board.dataset.simplified) return;
  board.dataset.simplified = '1';
  const list = document.getElementById('list');
  const tools = board.querySelector('.bar.tools');
  const presets = [['best', 'Best India DevOps/GenAI'], ['new', 'New'], ['shortlisted', 'Shortlisted'], ['applied', 'Applied'], ['international', 'International sponsorship']];
  const nav = document.createElement('nav');
  nav.className = 'presets';
  nav.setAttribute('aria-label', 'Job presets');
  nav.innerHTML = presets.map(([key, label]) => `<button type="button" data-preset="${key}" aria-pressed="false">${label}</button>`).join('');
  board.querySelector('.bar')?.after(nav);
  if (tools) {
    const advanced = document.createElement('details');
    advanced.className = 'advanced';
    advanced.innerHTML = '<summary>Advanced filters</summary>';
    tools.before(advanced);
    advanced.appendChild(tools);
  }
  const insights = document.createElement('details');
  insights.id = 'insights';
  insights.className = 'insights';
  insights.innerHTML = '<summary>Insights</summary>';
  if (list) list.after(insights); else board.appendChild(insights);
  const moveIds = ['health', 'sources', 'analytics', 'top', 'count', 'reminders', 'summary', 'discovery', 'pipeline', 'followups'];
  const heading = /how scores|discovery|sources|pipeline|top visible|follow-up|summary|counts/i;
  const collect = () => {
    moveIds.forEach(id => { const node = document.getElementById(id); if (node && !insights.contains(node)) insights.appendChild(node); });
    [...board.children].forEach(node => {
      if (node === insights || node === list || node.classList?.contains('presets') || node.classList?.contains('advanced') || node.classList?.contains('bar')) return;
      const label = node.querySelector?.('summary, h2, h3')?.textContent || '';
      if (heading.test(label)) insights.appendChild(node);
    });
    const reminders = document.getElementById('reminders');
    if (reminders) reminders.hidden = /no follow-ups due/i.test(reminders.textContent || '');
  };
  collect();
  new MutationObserver(collect).observe(board, { childList: true });
  const set = (id, value) => { const node = document.getElementById(id); if (node) node.value = value; };
  const check = (id, value) => { const node = document.getElementById(id); if (node) node.checked = value; };
  const fire = () => ['q', 'filter', 'profile', 'sort', 'threshold', 'region', 'family', 'company', 'source', 'fresh', 'norisk', 'support', 'remote', 'visa', 'attention'].forEach(id => { const node = document.getElementById(id); if (node) { node.dispatchEvent(new Event('input', { bubbles: true })); node.dispatchEvent(new Event('change', { bubbles: true })); } });
  const reset = () => { set('q', ''); set('filter', ''); set('profile', ''); set('company', ''); set('source', ''); set('family', ''); set('region', ''); set('threshold', '0'); set('sort', 'match'); ['fresh', 'norisk', 'support', 'remote', 'visa', 'attention'].forEach(id => check(id, false)); };
  nav.addEventListener('click', event => {
    const button = event.target.closest('[data-preset]');
    if (!button) return;
    nav.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    reset();
    const preset = button.dataset.preset;
    if (preset === 'best') { set('profile', 'india'); set('region', 'india'); set('threshold', '80'); }
    if (preset === 'new') check('fresh', true);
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
