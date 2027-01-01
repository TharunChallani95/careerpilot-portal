'use strict';
const $ = id => document.getElementById(id);
const SESSION_KEY = 'careerpilot.session', ACTIVITY_KEY = 'careerpilot.last-activity';
const INACTIVITY_MS = 30 * 24 * 60 * 60 * 1000; // sign out after 30 days without activity
const authHash = new URLSearchParams(location.hash.replace(/^#/, '')); const authQuery = new URLSearchParams(location.search); const recoveryPendingKey = 'cp-password-recovery-pending'; const recoveryActiveKey = 'cp-password-recovery-active'; const recoveryPending = Date.now() - Number(localStorage.getItem(recoveryPendingKey) || 0) < 3600000; const recoveryError = authHash.get('error_description') || authQuery.get('error_description') || ''; let supabaseClient = null, clearingSession = false, lastActivityWrite = 0, passwordRecovery = !recoveryError && (authHash.get('type') === 'recovery' || authQuery.get('type') === 'recovery' || authQuery.get('recovery') === '1' || (authQuery.has('code') && recoveryPending) || sessionStorage.getItem(recoveryActiveKey) === '1'); if (passwordRecovery) sessionStorage.setItem(recoveryActiveKey, '1'); if (recoveryError) { sessionStorage.removeItem(recoveryActiveKey); localStorage.removeItem(recoveryPendingKey); }
function sessionUntil(session) { return session.expires_at ? session.expires_at * 1000 : Date.now() + 3600 * 1000; }
function touchActivity(force = false) {
  const now = Date.now();
  if (!force && now - lastActivityWrite < 60000) return;
  lastActivityWrite = now;
  try { localStorage.setItem(ACTIVITY_KEY, String(now)); } catch {}
}
function inactiveTooLong() {
  try { const last = Number(localStorage.getItem(ACTIVITY_KEY)); return last > 0 && Date.now() - last > INACTIVITY_MS; } catch { return false; }
}
function authClient() {
  if (supabaseClient) return supabaseClient;
  if (!window.supabase?.createClient) return null;
  supabaseClient = window.supabase.createClient(base, apikey, {
    auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true, flowType: 'pkce', storageKey: 'careerpilot.auth' }
  });
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && passwordRecovery)) { passwordRecovery = true; showRecovery(); return; }
    if (session?.access_token && session.access_token !== token) openSession(session.access_token, sessionUntil(session), true, session.refresh_token);
    else if (event === 'SIGNED_OUT' && token && !clearingSession) clearSession('You have been signed out.');
  });
  return supabaseClient;
}
async function refreshStoredSession() {
  const client = authClient();
  if (!client) return false;
  try {
    const { data, error } = await client.auth.refreshSession();
    if (error || !data.session) return false;
    openSession(data.session.access_token, sessionUntil(data.session), true, data.session.refresh_token);
    return true;
  } catch { return false; }
}
for (const event of ['pointerdown', 'keydown']) addEventListener(event, () => { if (token) touchActivity(); }, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && token && inactiveTooLong()) clearSession('Signed out after 30 days of inactivity. Sign in again.');
});
const base = 'https://kzvwiojrsxngzayguglt.supabase.co';
const apikey = 'sb_publishable__Av0jxL4xsyya1oCLUfwvw_MlYH__ej';
const stages = ['New','Saved','Applied','Interviewed','Rejected','Archived'];
const redirect = location.origin + location.pathname;
const code = new URLSearchParams(location.search).get('code');
const failed = [location.search,location.hash.slice(1)].some(part => {
  const params = new URLSearchParams(part);
  return params.has('error') || params.has('error_code');
});
history.replaceState(null,'',location.pathname);
let token, timer, jobs = [];
class RequestError extends Error {
  constructor(status) {
    super('Request failed');
    this.status = status;
  }
}
function clearSession(message) {  passwordRecovery = false; sessionStorage.removeItem(recoveryActiveKey); localStorage.removeItem(recoveryPendingKey);
  if (clearingSession) return;
  clearingSession = true;
  clearTimeout(timer);
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(ACTIVITY_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch { message = 'Browser storage is unavailable. Allow site storage and reload.'; }
  token = null;
  jobs = [];
  $('list').replaceChildren();
  $('job-health').textContent = $('last-refresh').textContent = $('latest-job').textContent = '';
  $('skills').textContent = ''; $('health').textContent = ''; $('top').textContent='';
  $('board').hidden = $('out').hidden = true;
  $('login').hidden = false; $('recovery').hidden = true;
  $('msg').textContent = message;
  const client = supabaseClient;
  if (client) client.auth.signOut({ scope: 'local' }).catch(() => {}).finally(() => { clearingSession = false; });
  else clearingSession = false;
}
async function request(path, body, retry = true) {
  const headers = {apikey, 'Content-Type':'application/json'};
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(base + path, {
    method:body ? 'POST':'GET', headers, body:JSON.stringify(body), cache:'no-store',redirect:'error'
  });
  if (response.status === 401 && token && retry && !path.includes('/logout') && await refreshStoredSession()) return request(path, body, false);
  if (response.status === 401 && token) clearSession('Session expired. Sign in again.');
  if (!response.ok) throw new RequestError(response.status);
  return response.status === 204 ? null : response.json();
}
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
async function passwordSignIn(button) {
  const password = $('password').value;
  if (!password) { $('msg').textContent = 'Enter your password, or use “Email me a sign-in link”.'; $('password').focus(); return; }
  const client = authClient();
  if (!client) { $('msg').textContent = 'Password sign-in is unavailable right now. Use the sign-in link instead.'; return; }
  button.disabled = true; $('magic-link').disabled = true;
  $('msg').textContent = 'Signing in…';
  try {
    const { data, error } = await client.auth.signInWithPassword({ email: $('email').value.trim(), password });
    if (error || !data.session) throw error || new Error('No session returned');
    $('password').value = '';
    touchActivity(true);
    openSession(data.session.access_token, sessionUntil(data.session), true, data.session.refresh_token);
    $('msg').textContent = '';
    try { await loadJobs(); } catch { $('msg').textContent = 'Signed in, but jobs could not be loaded. Try Refresh.'; }
  } catch {
    $('password').value = '';
    $('msg').textContent = 'Sign-in failed. Check your email and password, or use a sign-in link.';
  } finally { button.disabled = false; $('magic-link').disabled = false; }
}
$('forgot-password').onclick = async () => {
  const email = $('email').value.trim();
  if (!email) { $('msg').textContent = 'Enter your email above, then choose Forgot password.'; $('email').focus(); return; }
  $('forgot-password').disabled = true;
  $('msg').textContent = 'Sending a password recovery link…';
  try {
    const { error } = await (localStorage.setItem(recoveryPendingKey, String(Date.now())), authClient().auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }));
    if (error) throw error;
    $('msg').textContent = 'If that email has an account, a password recovery link is on its way. Open it to set a new password.';
  } catch (error) { $('msg').textContent = error.message || 'Could not send a recovery link. Try again.'; }
  finally { $('forgot-password').disabled = false; }
};
$('recovery').onsubmit = async e => {
  e.preventDefault();
  const password = $('new-password').value;
  if (password.length < 8) { $('recovery-msg').textContent = 'Use at least 8 characters.'; return; }
  if (password !== $('confirm-password').value) { $('recovery-msg').textContent = 'The passwords do not match.'; return; }
  $('recovery-submit').disabled = true;
  $('recovery-msg').textContent = 'Updating your password…';
  try {
    const { data, error } = await authClient().auth.updateUser({ password });
    if (error) throw error;
    if (data?.user?.email) $('email').value = data.user.email;
    passwordRecovery = false; sessionStorage.removeItem(recoveryActiveKey); localStorage.removeItem(recoveryPendingKey);
    $('new-password').value = ''; $('confirm-password').value = '';
    history.replaceState(null, '', location.pathname + location.search);
    await clearSession('Password updated. Sign in with your new password.');
  } catch (error) { $('recovery-msg').textContent = error.message || 'Could not update your password. Request a new recovery link and try again.'; }
  finally { $('recovery-submit').disabled = false; }
};
if (passwordRecovery) showRecovery();
$('login').onsubmit = async e => {
  e.preventDefault();
  if (e.submitter?.id !== 'magic-link') return passwordSignIn(e.submitter || $('password-sign-in'));
  const button = e.submitter || $('login').querySelector('button');
  button.disabled = true; $('password-sign-in').disabled = true;
  try {
    for (const storage of [localStorage,sessionStorage]) {
      const key = 'careerpilot.probe.' + crypto.randomUUID();
      storage.setItem(key,'1');
      storage.removeItem(key);
    }
    const verifier = encode(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = encode(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
    await request('/auth/v1/otp?redirect_to='+encodeURIComponent(redirect),{
      email:$('email').value.trim(),create_user:false,code_challenge:challenge,code_challenge_method:'s256'
    });
    localStorage.setItem('careerpilot.pkce',verifier);
    $('msg').textContent = 'Open the newest link in this same browser and device.';
  } catch (error) {
    if (error instanceof DOMException && ['SecurityError','QuotaExceededError'].includes(error.name)) {
      $('msg').textContent = 'Browser storage is unavailable. Allow site storage and reload.';
      return;
    }
    $('msg').textContent = error instanceof RequestError && error.status === 429
      ? 'Too many sign-in emails were requested. Wait before trying again.'
      : 'Could not send a link. Check your registered email and try again later.';
  }
  finally { button.disabled = false; $('password-sign-in').disabled = false; }
};
$('out').onclick = async () => {
  const client = authClient();
  try { if (client) await client.auth.signOut({ scope: 'local' }); else await request('/auth/v1/logout?scope=local', {}); } catch {}
  clearSession('Signed out on this page.');
};
function options(select) {
  for (const stage of stages) select.add(new Option(stage,stage));
}
options($('filter'));
const SHORTLIST_KEY = 'careerpilot.shortlist.v1';
let boardView = 'all';
let shortlistedJobs = new Set();
function initializePolishUI() {
  const searchBar = $("q").closest(".bar");
  const toolBar = $('profile').closest('.bar');
  const panel = document.createElement('div');
  panel.className = 'filter-panel';
  toolBar.parentNode.insertBefore(panel, toolBar);
  panel.append(toolBar); const filtersToggle=document.createElement('button'); filtersToggle.id='filters-toggle'; filtersToggle.type='button'; filtersToggle.className='secondary filters-toggle'; filtersToggle.textContent='Filters'; filtersToggle.setAttribute('aria-expanded','false'); filtersToggle.setAttribute('aria-controls','filter-tools'); toolBar.id='filter-tools'; $('q').after(filtersToggle); filtersToggle.onclick=()=>{const open=panel.classList.toggle('filters-open'); filtersToggle.setAttribute('aria-expanded',String(open));};

  const theme = document.createElement('button');
  theme.id = 'theme-toggle';
  theme.type = 'button';
  theme.className = 'theme-toggle';
  theme.setAttribute('aria-pressed', 'false');
  document.querySelector('header').append(theme);

  const shortlistView = document.createElement('button');
  shortlistView.id = 'view-shortlist';
  shortlistView.type = 'button';
  shortlistView.className = 'secondary view-button';
  shortlistView.textContent = 'Shortlist';
  shortlistView.setAttribute('aria-pressed', 'false');
  const applicationsView = document.createElement('button');
  applicationsView.id = 'view-applications';
  applicationsView.type = 'button';
  applicationsView.className = 'secondary view-button';
  applicationsView.textContent = 'Applications';
  applicationsView.setAttribute('aria-pressed', 'false');
  searchBar.append(shortlistView, applicationsView);

  const empty = document.createElement('section');
  empty.id = 'empty';
  empty.className = 'empty-state';
  empty.hidden = true;
  empty.setAttribute('aria-live', 'polite');
  empty.innerHTML = '<div class="empty-mark" aria-hidden="true">↗</div><h2></h2><p></p><button type="button"></button>';
  $('list').before(empty);
  const status = document.createElement('p');
  status.id = 'shortlist-status';
  status.className = 'visually-hidden';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  panel.after(status);

  shortlistView.onclick = () => setBoardView(boardView === 'shortlist' ? 'all' : 'shortlist');
  applicationsView.onclick = () => setBoardView(boardView === 'applications' ? 'all' : 'applications');
  empty.querySelector('button').onclick = () => $('reset').click();

  const preference = window.matchMedia('(prefers-color-scheme: dark)');
  const applyTheme = dark => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    theme.textContent = dark ? 'Light theme' : 'Dark theme';
    theme.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    theme.setAttribute('aria-pressed', String(dark));
  };
  let savedTheme = '';
  try { savedTheme = localStorage.getItem('careerpilot.theme') || ''; } catch {}
  applyTheme(savedTheme ? savedTheme === 'dark' : preference.matches);
  theme.onclick = () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    applyTheme(dark);
    try { localStorage.setItem('careerpilot.theme', dark ? 'dark' : 'light'); }
    catch { $('msg').textContent = 'Theme changed for this visit, but browser storage is unavailable.'; }
  };
  preference.addEventListener('change', event => {
    try { if (!localStorage.getItem('careerpilot.theme')) applyTheme(event.matches); } catch { applyTheme(event.matches); }
  });
  try {
    const stored = JSON.parse(localStorage.getItem(SHORTLIST_KEY) || '[]');
    if (Array.isArray(stored)) shortlistedJobs = new Set(stored.map(String));
  } catch { shortlistedJobs = new Set(); }
}
function setBoardView(view) {
  boardView = view;
  $('view-shortlist').setAttribute('aria-pressed', String(view === 'shortlist'));
  $('view-applications').setAttribute('aria-pressed', String(view === 'applications'));
  filter();
}
initializePolishUI();
function renderReasons(container, job) {
  container.replaceChildren();
  for (const reason of (job.match.reason || '').split(' · ').filter(Boolean)) {
    const chip = document.createElement('span');
    chip.className = 'reason-chip';
    chip.textContent = reason;
    container.append(chip);
  }
  if (job.attention) {
    const chip = document.createElement('span');
    chip.className = 'reason-chip attention-chip';
    chip.textContent = 'Needs attention: ' + job.attention;
    container.append(chip);
  }
}
function updateShortlistButton(button, job) {
  const selected = shortlistedJobs.has(String(job.id));
  button.textContent = selected ? '★' : '☆';
  button.setAttribute('aria-pressed', String(selected));
  button.setAttribute('aria-label', (selected ? 'Remove from shortlist: ' : 'Add to shortlist: ') + job.title + ' — ' + job.companies.display_name);
  button.title = selected ? 'Remove from shortlist' : 'Add to shortlist';
}
function card(job) {
  const el = $('card').content.firstElementChild.cloneNode(true);
  const find = selector => el.querySelector(selector);
  find('small').textContent = job.companies.display_name;
  find('.score').textContent = job.match.score + ' / 100';
  find('.score').classList.toggle('high',job.match.score>=80);
  renderReasons(find('.why'), job);
  find('h2').textContent = job.title;
  const subtitle = () => find('p').textContent = [job.location,job.work_arrangement,job.stage,new Date(job.discovered_at).toLocaleDateString()].filter(Boolean).join(' · ');
  subtitle();
  const badges = document.createElement('div');
  badges.className = 'job-badges';
  for (const [label, value, kind] of [
    ['Salary', formatSalary(job.match.salary), 'salary'],
    ['Experience', formatExperience(job.match.experience), 'experience']
  ]) {
    const badge = document.createElement('span');
    badge.className = 'job-badge ' + kind + (value.includes('not ') ? ' unknown' : '');
    badge.textContent = label + ': ' + value;
    badges.append(badge);
  }
  find('.why').before(badges);
  const shortlist = document.createElement('button');
  shortlist.type = 'button';
  shortlist.className = 'shortlist-toggle';
  updateShortlistButton(shortlist, job);
  shortlist.onclick = () => {
    try {
      const state = toggleShortlist(localStorage, job.id, SHORTLIST_KEY);
      if (state.shortlisted) shortlistedJobs.add(String(job.id));
      else shortlistedJobs.delete(String(job.id));
      updateShortlistButton(shortlist, job);
      $('shortlist-status').textContent = state.shortlisted ? job.title + ' added to shortlist.' : job.title + ' removed from shortlist.';
      filter();
    } catch { $('shortlist-status').textContent = 'Could not save your shortlist. Check browser storage and try again.'; }
  };
  find('.score').before(shortlist);
  find('pre').textContent = job.description || 'See the original listing for details.';
  const link = find('a');
  try {
    const url = new URL(job.url);
    if (url.protocol !== 'https:' || url.username || url.password) throw Error();
    link.href = url.href;
  } catch { link.remove(); }
  const select = find('select'), notes = find('textarea'), button = find('details button');
  options(select);
  select.value = job.stage;
  notes.value = job.notes;
  button.onclick = async () => {
    const s = select.value, n = notes.value;
    button.disabled = true;
    try {
      const stamp = await request('/rest/v1/rpc/track_job',{j:job.id,s,n,expected:job.stamp});
      Object.assign(job,{stage:s,notes:n,stamp});
      job.attention = attentionReason(job);
      renderReasons(find('.why'), job);
      subtitle();
      find('details span').textContent = 'Saved';
      filter();
    } catch { find('span').textContent = 'Could not save. Copy notes before refreshing.'; }
    finally {button.disabled = false;}
  };
  return el;
}
function filter() {
  const q = $('q').value.trim().toLowerCase(), f = $('filter').value;
  let visible = 0;
  for (const job of jobs) {
    job.el.hidden = Boolean((f && job.stage !== f) ||
      (boardView === 'shortlist' && !shortlistedJobs.has(String(job.id))) ||
      (boardView === 'applications' && !['Applied','Interviewed'].includes(job.stage)) ||
      !job.search.includes(q) ||
      job.match.score < Number($('threshold').value) ||
      ($('region').value && job.match.region !== $('region').value) ||
      ($('profile').value && job.match.profile !== $('profile').value) ||
      ($('support').checked && !job.match.support) ||
      ($('remote').checked && !job.match.remote) ||
      ($('visa').checked && job.match.visa !== 'Possible sponsorship') ||
      ($('attention').checked && !job.attention) ||
      ($('family').value && job.match.family !== $('family').value) ||
      ($('company').value && job.companies.display_name !== $('company').value) ||
      ($('salary').value==='meets' && !(job.match.salary && job.match.salary.max>=4000000)) ||
      ($('salary').value==='unknown' && job.match.salary) ||
      ($('salary').value==='below' && !(job.match.salary && job.match.salary.max<4000000)) ||
      (Number($('fresh').value) && Date.now()-new Date(job.discovered_at).getTime() > Number($('fresh').value)*864e5) ||
      ($('norisk').checked && job.match.flags && job.match.flags.some(f=>/Below|Notice|Contract|Shift|mandatory/i.test(f))));
    if (!job.el.hidden) visible++;
  }
  const empty = $('empty');
  empty.hidden = visible > 0;
  if (!visible) {
    const title = empty.querySelector('h2'), description = empty.querySelector('p'), action = empty.querySelector('button');
    if (boardView === 'shortlist') {
      title.textContent = 'Your shortlist is empty';
      description.textContent = 'Bookmark roles you want to revisit and they will be collected here.';
      action.textContent = 'Browse all jobs';
    } else if (boardView === 'applications') {
      title.textContent = 'No applications yet';
      description.textContent = 'When you move a role to Applied or Interviewed, it will appear here.';
      action.textContent = 'Browse all jobs';
    } else {
      title.textContent = jobs.length ? 'No jobs match these filters' : 'No jobs to show yet';
      description.textContent = jobs.length ? 'Try another search or clear the current filters.' : 'Refresh the board to check for opportunities.';
      action.textContent = jobs.length ? 'Reset filters' : 'Refresh jobs';
    }
    action.onclick = boardView === 'all' && !jobs.length ? () => loadJobs() : () => $('reset').click();
  }
  const india = jobs.filter(j=>j.match.profile==='india').length;
  const strong = jobs.filter(j=>j.match.score>=80).length;
  const sponsored = jobs.filter(j=>j.match.visa==='Possible sponsorship').length;
  const today = jobs.filter(j=>Date.now()-new Date(j.discovered_at).getTime()<864e5).length;
  const applied = jobs.filter(j=>['Applied','Interviewed'].includes(j.stage)).length;
  const attention = jobs.filter(j=>j.attention).length;
  const byStage=s=>jobs.filter(j=>j.stage===s).length;
  const byFamily=f=>jobs.filter(j=>j.match.family===f).length;
  $('analytics').textContent='Pipeline: Saved '+byStage('Saved')+' · Applied '+byStage('Applied')+' · Interview '+byStage('Interviewed')+' · Rejected '+byStage('Rejected')+' | Families: DevOps '+byFamily('devops')+' · GenAI '+byFamily('genai')+' · DevOps+GenAI '+byFamily('devops-genai')+' · Automation '+byFamily('automation')+' · QA '+byFamily('qa');
  const seen={},dupes=jobs.filter(j=>{const k=(j.companies.display_name+'|'+j.title).toLowerCase();seen[k]=(seen[k]||0)+1;return seen[k]>1;}).length;
  if(dupes) $('analytics').textContent += ' · Possible duplicates '+dupes;
  const top=[...jobs].filter(j=>!j.el.hidden).sort((a,b)=>b.match.score-a.match.score).slice(0,3);
  $('top').textContent = top.length ? 'Top visible: '+top.map(j=>j.companies.display_name+' — '+j.title+' ('+j.match.score+')').join(' · ') : '';
  $('count').textContent = visible + ' of ' + jobs.length + ' jobs · India ' + india + ' · International ' + (jobs.length-india) + ' · 80+ matches ' + strong + ' · Possible sponsorship ' + sponsored + ' · New 24h ' + today + ' · Applied/interview ' + applied + ' · Needs attention ' + attention;
}
function orderJobs() {
  const sorted = [...jobs];
  if ($('sort').value === 'match') sorted.sort((a,b)=>b.match.score-a.match.score);
  if ($('sort').value === 'attention') sorted.sort((a,b)=>(Boolean(b.attention)-Boolean(a.attention)) || b.match.score-a.match.score);
  $('list').replaceChildren(...sorted.map(j=>j.el));
  filter();
}
$('sort').onchange = orderJobs;
$('q').oninput = $('profile').onchange = $('region').onchange = $('support').onchange = $('filter').onchange = $('threshold').onchange = $('remote').onchange = $('visa').onchange = $('attention').onchange = $('family').onchange = $('company').onchange = $('salary').onchange = $('fresh').onchange = $('norisk').onchange = filter;
function showJobHealth(state, text) {
  $('refresh-health').dataset.state = state;
  $('job-health').textContent = text;
}
const healthDate = new Intl.DateTimeFormat(undefined, {
  month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'
});
async function loadJobs() {
  showJobHealth('loading', 'Checking jobs…');
  $('refresh').disabled = true;
  $('msg').textContent = 'Loading jobs…';
  const session = token;
  try {
    try {
      const runs = await request('/rest/v1/discovery_runs?select=started_at,completed_at,status,added,discovered,duplicates,failed_sources&order=started_at.desc&limit=1');
      const run = runs?.[0];
      if (run) {
        const failed = Array.isArray(run.failed_sources) ? run.failed_sources.length : 0;
        const when = run.completed_at || run.started_at;
        $('health').textContent = 'Last discovery: ' + (when ? new Date(when).toLocaleString() : 'unknown') +
          ' · Status ' + (run.status || 'unknown') + ' · Added ' + (run.added ?? 0) +
          ' · Discovered ' + (run.discovered ?? 0) + ' · Duplicates ' + (run.duplicates ?? 0) +
          (failed ? ' · Failed sources ' + failed : ' · No failed sources');
      } else $('health').textContent = 'Discovery health: no runs visible yet.';
    } catch { $('health').textContent = 'Discovery health unavailable.'; }
    try {
      const src = await request('/rest/v1/job_sources?select=source_name,classification,enabled,last_checked_at&order=source_name.asc&limit=200');
      if (Array.isArray(src) && src.length) {
        const on=src.filter(s=>s.enabled).length;
        const recent=src.map(s=>s.last_checked_at).filter(Boolean).sort().pop();
        $('sources').textContent='Sources: '+on+' enabled of '+src.length+(recent?' · Last checked '+new Date(recent).toLocaleString():'');
      }
    } catch {}
    const prefs = await request('/rest/v1/user_preferences?select=preferences->matching_skills&limit=1').catch(()=>[]);
    if (!token || session !== token) return;
    const values = prefs?.[0]?.matching_skills;
    const skills = Array.isArray(values) ? [...new Set(values.filter(v=>typeof v==='string' && v.length>0 && v.length<=80))] : [];
    $('skills').textContent = skills.length ? 'Your skills: '+skills.join(', ') : 'Skills unavailable. Scores use title and seniority only.';
    const rows = [];
    for(let offset=0;;offset+=100) {
      const page = await request('/rest/v1/jobs?select=id,title,location,work_arrangement,discovered_at,description,url,companies(display_name),application_status(status,notes,updated_at)&archived=eq.false&order=discovered_at.desc,id.asc&limit=100&offset='+offset);
      if (!token || session !== token) return;
      rows.push(...page);
      if (page.length < 100) break;
    }
    jobs = rows.map(job => {
      const value = job.application_status;
      const state = Array.isArray(value) ? value[0] : value;
      job.stage = state?.status || 'New';
      job.notes = state?.notes || '';
      job.stamp = state?.updated_at || null;
      job.companies ||= {display_name:'Employer'};
      job.search = [job.title,job.location,job.companies.display_name,job.description].join(' ').toLowerCase();
      job.match = assessListing(job,skills);
      job.attention = attentionReason(job);
      job.el = card(job);
      return job;
    });
    const companies=[...new Set(jobs.map(j=>j.companies.display_name))].sort();
    $('company').replaceChildren(new Option('All companies',''),...companies.map(c=>new Option(c,c)));
    restoreFilters();
    orderJobs();
    showJobHealth('ok', jobs.length ? 'Jobs loaded' : 'No jobs yet');
    $('last-refresh').textContent = 'Last refresh · ' + healthDate.format(new Date());
    const latest = Date.parse(rows[0]?.discovered_at);
    $('latest-job').textContent = Number.isFinite(latest) ? 'Newest job · ' + healthDate.format(latest) : '';
    $('msg').textContent = '';
  } catch {
    if (token && session === token) {
      showJobHealth('error', 'Refresh failed');
      $('msg').textContent = jobs.length ? 'Showing previously loaded jobs. Please refresh.' : 'Unable to load jobs. Please refresh.';
    }
  }
  finally { $('refresh').disabled = false; }
}
$('refresh').onclick = loadJobs;
async function restoreSession() { if (recoveryError) { clearSession('Recovery link expired or invalid. Request a new password link.'); return false; }
  if (inactiveTooLong()) { clearSession('Signed out after 30 days of inactivity. Sign in again.'); return false; }
  const client = authClient();
  let session = null;
  if (client) {
    try { if (passwordRecovery && authQuery.get('token_hash')) await client.auth.verifyOtp({ type: 'recovery', token_hash: authQuery.get('token_hash') }); const { data } = await client.auth.getSession(); session = data.session; } catch {}
  }
  if (!session) {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY) || 'null'); }
    catch { saved = null; }
    if (saved?.access && saved.until > Date.now()) {
      session = { access_token: saved.access, refresh_token: saved.refresh, expires_at: Math.floor(saved.until / 1000) };
    } else if (client && saved?.access && saved.refresh) {
      try {
        const { data, error } = await client.auth.setSession({ access_token: saved.access, refresh_token: saved.refresh });
        if (!error) session = data.session;
      } catch {}
    }
  }
  if (!session?.access_token) return false;
  token = session.access_token;
  try {
    await loadJobs();
    openSession(session.access_token, sessionUntil(session), true, session.refresh_token);
  } catch {
    if (token === session.access_token) clearSession('Session expired. Sign in again.');
  }
  return Boolean(token);
}
async function start() {
  if (!code && !failed) return restoreSession();
  $('login').hidden = true;
  $('msg').textContent = 'Checking sign-in link…';
  let message = 'This link is invalid or expired. Request a fresh link.';
  try {
    if (failed || !code) throw Error();
    message = 'Open the newest link in the browser profile where you requested it.';
    const verifier = localStorage.getItem('careerpilot.pkce');
    if (!verifier) throw Error();
    message = 'Could not verify this link. Request a fresh link in this browser profile.';
    const auth = await request('/auth/v1/token?grant_type=pkce',{auth_code:code,code_verifier:verifier});
    if (typeof auth.access_token !== 'string' || !auth.access_token ||
        !Number.isFinite(auth.expires_in) || auth.expires_in <= 0) throw Error();
    if (localStorage.getItem('careerpilot.pkce') === verifier) {
      localStorage.removeItem('careerpilot.pkce');
    }
    touchActivity(true);
    openSession(auth.access_token, Date.now() + auth.expires_in * 1000, true, auth.refresh_token);
    const client = authClient();
    if (client && auth.refresh_token) { try { await client.auth.setSession({ access_token: auth.access_token, refresh_token: auth.refresh_token }); } catch {} }
    await loadJobs();
  } catch (error) {
    if (await restoreSession()) return;
    if (error instanceof RequestError && error.status === 429) {
      message = 'Too many sign-in attempts. Wait before trying again.';
    }
    clearSession(message);
  }
}
function showRecovery() { $('login').hidden = true; $('board').hidden = true; $('out').hidden = true; $('recovery').hidden = false; $('new-password').focus(); } function openSession(access, until, persist = true, refresh = null) { if (passwordRecovery) { showRecovery(); return; }
  if (persist) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ access, refresh, until }));
      sessionStorage.removeItem(SESSION_KEY);
      if (!localStorage.getItem(ACTIVITY_KEY)) touchActivity(true);
    } catch {}
  }
  token = access;
  clearTimeout(timer);
  let last = Date.now();
  try { last = Number(localStorage.getItem(ACTIVITY_KEY)) || last; } catch {}
  const deadline = Math.min(until + 60000, last + INACTIVITY_MS);
  timer = setTimeout(async () => {
    if (token !== access) return;
    if (inactiveTooLong()) return clearSession('Signed out after 30 days of inactivity. Sign in again.');
    if (Date.now() > until) {
      if (!(await refreshStoredSession())) clearSession('Session expired. Sign in again.');
    } else openSession(access, until, false, refresh);
  }, Math.max(0, Math.min(deadline - Date.now(), 24 * 60 * 60 * 1000)));
  $('login').hidden = true;
  $('out').hidden = $('board').hidden = false;
}
start();

$('export').onclick = () => {
  const rows = [['Company','Title','Location','Score','Profile','Stage','Flags','URL']];
  for (const job of jobs.filter(j=>!j.el.hidden)) rows.push([
    job.companies.display_name, job.title, job.location||'', job.match.score,
    job.match.profile, job.stage, (job.match.flags||[]).join('; '), job.url]);
  const csv = rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download = 'careerpilot-jobs.csv'; a.click(); URL.revokeObjectURL(a.href);
};

const filterIds=['q','filter','profile','family','sort','threshold','region','company','salary','fresh'];
const checkIds=['support','remote','visa','attention','norisk'];
function saveFilters(){
  try{const s={};for(const id of filterIds)s[id]=$(id).value;for(const id of checkIds)s[id]=$(id).checked;
  localStorage.setItem('careerpilot.filters',JSON.stringify(s));}catch{}
}
function restoreFilters(){
  try{const s=JSON.parse(localStorage.getItem('careerpilot.filters'));if(!s)return;
  for(const id of filterIds)if(typeof s[id]==='string')$(id).value=s[id];
  for(const id of checkIds)if(typeof s[id]==='boolean')$(id).checked=s[id];}catch{}
}
for(const id of [...filterIds,...checkIds]) $(id).addEventListener('change',saveFilters);
$('q').addEventListener('input',saveFilters);
$('reset').onclick=()=>{for(const id of filterIds)$(id).value=id==='sort'?'match':id==='threshold'||id==='fresh'?'0':'';
  for(const id of checkIds)$(id).checked=false;boardView='all';$('view-shortlist').setAttribute('aria-pressed','false');$('view-applications').setAttribute('aria-pressed','false');saveFilters();orderJobs();};
restoreFilters();

// Follow-up reminders + résumé tailoring checklist (manual only; never auto-applies).
(function initFollowUpAndChecklist() {
  if (typeof document === 'undefined' || typeof resumeChecklist !== 'function') return;
  const CHECK_KEY = 'careerpilot.checklist.v1', FOLLOW_KEY = 'careerpilot.followup.v1';
  const read = key => { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch { return {}; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function cardInfo(card) {
    const title = (card.querySelector('h3') || {}).textContent || 'Role';
    const meta = (card.querySelector('p') || {}).textContent || '';
    const company = meta.split(/[·|•]/)[0].trim() || 'Company';
    const status = (card.querySelector('select') || {}).value || 'new';
    return { title: title.trim(), company, status, key: (title.trim() + '|' + company).toLowerCase() };
  }
  function enhance() {
    const list = document.getElementById('list');
    if (!list) return;
    const checks = read(CHECK_KEY), follows = read(FOLLOW_KEY);
    const due = [];
    list.querySelectorAll('.card, article').forEach(card => {
      if (card.dataset.cpEnhanced) return;
      const info = cardInfo(card);
      const reminder = typeof followUpReminder === 'function' ? followUpReminder(info, { status: info.status, followedUpAt: follows[info.key] }, Date.now()) : null;
      if (reminder && (reminder.due || reminder.urgency === 'due-soon')) due.push(info.title + ' — ' + reminder.reason);
      const items = resumeChecklist(info, {});
      const saved = Array.isArray(checks[info.key]) ? checks[info.key] : [];
      const progress = checklistProgress(items, saved);
      const box = document.createElement('div');
      box.className = 'resume-checklist';
      box.innerHTML = '<h4>Résumé tailoring checklist <span data-progress>(' + progress.done + '/' + progress.total + ')</span></h4>' +
        (reminder ? '<p class="follow-up-reminder" role="status">⏰ ' + esc(reminder.reason) + ' <button type="button" data-followed-up>Mark followed up today</button></p>' : '') +
        items.map(item => '<label style="display:block"><input type="checkbox" data-check="' + esc(item.id) + '"' + (saved.includes(item.id) ? ' checked' : '') + '> ' + esc(item.label) + '</label>').join('');
      box.addEventListener('change', event => {
        const id = event.target && event.target.dataset && event.target.dataset.check;
        if (!id) return;
        const current = read(CHECK_KEY);
        const set = new Set(Array.isArray(current[info.key]) ? current[info.key] : []);
        event.target.checked ? set.add(id) : set.delete(id);
        current[info.key] = [...set]; write(CHECK_KEY, current);
        const p = checklistProgress(items, current[info.key]);
        const label = box.querySelector('[data-progress]'); if (label) label.textContent = '(' + p.done + '/' + p.total + (p.complete ? ' ✓' : '') + ')';
      });
      const btn = box.querySelector('[data-followed-up]');
      if (btn) btn.addEventListener('click', () => { const current = read(FOLLOW_KEY); current[info.key] = new Date().toISOString(); write(FOLLOW_KEY, current); btn.textContent = 'Followed up today ✓'; btn.disabled = true; });
      card.dataset.cpEnhanced = '1';
      card.appendChild(box);
    });
    let summary = document.getElementById('reminders');
    if (!summary) { summary = document.createElement('section'); summary.id = 'reminders'; summary.className = 'card'; list.parentNode.insertBefore(summary, list); }
    summary.innerHTML = '<h2>Follow-up reminders</h2>' + (due.length ? '<ul>' + due.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p>No follow-ups due. Applied roles remind after 7 days, interviews after 3.</p>');
  }
  let queued = false;
  const schedule = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; enhance(); }, 50); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule); else schedule();
  const target = document.getElementById('list');
  if (target && typeof MutationObserver === 'function') new MutationObserver(schedule).observe(target, { childList: true });
})();

/* Mobile sign-in links (2026-12-31). Password stays the primary route;
   email links are same-browser only because their PKCE verifier lives in
   the requesting browser's storage. auth-boot.js runs before this file,
   guards storage, times out hung fetches and stashes recovery codes so
   start() cannot exchange them as magic links. This block finishes the
   recovery exchange in this tab, keeps loading states honest, and turns
   timeouts / wrong-browser links into guidance instead of a blank page. */
(() => {
  const sameBrowserHelp = 'Email links only work in the browser that requested them. If your mail app opened this link inside itself, copy the newest link and paste it into the browser where you requested it, or sign in with your password above.';
  const isTimeout = (error) => /timed out|timeout|abort/i.test(String(error?.message || error || ''));
  const authButtons = () => ['password-sign-in', 'magic-link', 'forgot-password'].map((id) => $(id)).filter(Boolean);
  const setAuthButtons = (disabled) => authButtons().forEach((button) => { button.disabled = disabled; });
  const showLoginWith = (message) => {
    passwordRecovery = false;
    try { sessionStorage.removeItem(recoveryActiveKey); localStorage.removeItem(recoveryPendingKey); } catch { /* storage guard */ }
    if ($('recovery')) $('recovery').hidden = true;
    if ($('board')) $('board').hidden = true;
    if ($('login')) $('login').hidden = false;
    setAuthButtons(false);
    $('msg').textContent = message;
  };

  // auth-boot.js disabled the buttons behind a loading message; we are loaded.
  setAuthButtons(false);
  if ($('msg')?.textContent.startsWith('Loading sign-in')) $('msg').textContent = '';

  // Clearer wrong-browser / expired guidance after a failed link landing.
  const originalClearSession = clearSession;
  let linkFailureExplained = false;
  clearSession = (message = '') => {
    originalClearSession(message);
    if (!linkFailureExplained && (authQuery.has('code') || authQuery.has('error') || authHash.has('error')) && message) {
      linkFailureExplained = true;
      $('msg').textContent = isTimeout(message)
        ? 'Checking your sign-in link timed out. Check your connection and try again, or sign in with your password above.'
        : `That sign-in link could not be completed here. It may have expired, already been used, or been opened in a different browser or app. ${sameBrowserHelp}`;
      setAuthButtons(false);
    }
  };

  // Loading labels on the primary and secondary actions.
  const wrapButton = (button, busyText, handler) => {
    if (!button || typeof handler !== 'function') return handler;
    return async (event) => {
      const originalText = button.textContent;
      button.textContent = busyText;
      button.setAttribute('aria-busy', 'true');
      try { return await handler(event); }
      finally { button.textContent = originalText; button.removeAttribute('aria-busy'); }
    };
  };
  if ($('login')) $('login').onsubmit = wrapButton($('password-sign-in'), 'Signing in\u2026', $('login').onsubmit);
  if ($('magic-link')) $('magic-link').onclick = wrapButton($('magic-link'), 'Sending link\u2026', $('magic-link').onclick);
  if ($('recovery')) $('recovery').onsubmit = wrapButton(document.querySelector('#recovery button[type="submit"]'), 'Updating password\u2026', $('recovery').onsubmit);

  // Recovery links now carry recovery=1, so a link opened in another
  // browser or an in-app webview is still recognised as recovery (and can
  // be explained) instead of being mistaken for a magic link. The reset
  // must be finished in this same tab/browser that requested it.
  if ($('forgot-password')) {
    $('forgot-password').onclick = async () => {
      const email = $('email').value.trim();
      if (!email || !$('email').checkValidity()) { $('msg').textContent = 'Enter your email first.'; $('email').focus(); return; }
      const button = $('forgot-password');
      const originalText = button.textContent;
      button.disabled = true;
      button.textContent = 'Sending recovery link\u2026';
      $('msg').textContent = 'Sending a password recovery link\u2026';
      try {
        localStorage.setItem(recoveryPendingKey, String(Date.now()));
        const client = authClient();
        if (!client) throw new Error('Password recovery is unavailable right now. Sign in with your password, or reload and try again.');
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '?recovery=1' });
        if (error) throw error;
        $('msg').textContent = 'Recovery link sent. Open the newest link in this same browser on this device to set a new password here. If your mail app opens links inside itself, copy the link and paste it into this browser instead.';
      } catch (error) {
        $('msg').textContent = isTimeout(error)
          ? 'Sending the recovery link timed out. Check your connection and try again, or sign in with your password above.'
          : (error.message || 'Could not send a recovery link. Sign in with your password, or try again.');
      } finally {
        button.disabled = false;
        button.textContent = originalText;
      }
    };
  }

  // A magic-link landing used to hide the login form while checking, so a
  // hung request looked like a blank page in the new tab. Keep the form
  // visible (disabled) with a checking message, and time out to guidance.
  if (authQuery.has('code') && !passwordRecovery) {
    if ($('login')) $('login').hidden = false;
    setAuthButtons(true);
    $('msg').textContent = 'Checking your sign-in link in this browser\u2026';
    setTimeout(() => {
      if ($('board')?.hidden && $('msg').textContent.startsWith('Checking your sign-in link')) {
        setAuthButtons(false);
        $('msg').textContent = 'Checking your sign-in link timed out. Check your connection and try again, or sign in with your password above.';
      }
    }, 16000);
  }

  // Finish a stashed recovery exchange in this tab. exchangeCodeForSession
  // uses the recovery PKCE verifier Supabase stored when the reset was
  // requested in this browser; in a different browser/app there is no
  // verifier, so explain that instead of showing a dead recovery form.
  let recoveryCode = null;
  let recoveryTokens = null;
  try {
    recoveryCode = sessionStorage.getItem('careerpilot.recoveryCode');
    recoveryTokens = sessionStorage.getItem('careerpilot.recoveryTokens');
    sessionStorage.removeItem('careerpilot.recoveryCode');
    sessionStorage.removeItem('careerpilot.recoveryTokens');
  } catch { /* storage guard */ }
  const intendedRecovery = authQuery.get('recovery') === '1' || authQuery.get('type') === 'recovery' || authHash.get('type') === 'recovery' || recoveryPending;
  if ((recoveryCode || recoveryTokens) && intendedRecovery) {
    const submit = document.querySelector('#recovery button[type="submit"]');
    if (submit) submit.disabled = true;
    $('msg').textContent = 'Checking your recovery link in this browser\u2026';
    (async () => {
      try {
        const client = authClient();
        if (!client) throw new Error('recovery unavailable');
        const result = recoveryCode
          ? await client.auth.exchangeCodeForSession(recoveryCode)
          : await client.auth.setSession(JSON.parse(recoveryTokens));
        if (result.error || !result.data?.session) throw result.error || new Error('no recovery session');
        passwordRecovery = true;
        try { sessionStorage.setItem(recoveryActiveKey, '1'); } catch { /* storage guard */ }
        showRecovery();
        if (submit) submit.disabled = false;
        $('msg').textContent = 'Recovery link confirmed in this browser. Set a new password below.';
      } catch (error) {
        if (submit) submit.disabled = false;
        showLoginWith(isTimeout(error)
          ? 'Checking your recovery link timed out. Check your connection, then request a new recovery link in this browser or sign in with your password above.'
          : `That recovery link could not be completed here. It may have expired, already been used, or been opened in a different browser or app. Request a new recovery link in this browser and open the newest link here, or sign in with your password above. ${sameBrowserHelp}`);
      }
    })();
  } else if (recoveryCode && !intendedRecovery) {
    // A magic code stashed by mistake (stale recovery flag): finish it as a
    // magic link with its own verifier rather than losing the sign-in.
    (async () => {
      try {
        const verifier = localStorage.getItem('careerpilot.pkceVerifier');
        if (!verifier) throw new Error('missing verifier');
        const auth = await request(`${base}/auth/v1/token?grant_type=pkce`, {
          method: 'POST',
          headers: { apikey, 'Content-Type': 'application/json' },
          body: JSON.stringify({ auth_code: recoveryCode, code_verifier: verifier }),
        });
        localStorage.removeItem('careerpilot.pkceVerifier');
        await openSession(auth.access_token, sessionUntil(auth), 'email', auth.refresh_token || '');
      } catch (error) {
        showLoginWith(isTimeout(error)
          ? 'Checking your sign-in link timed out. Check your connection and try again, or sign in with your password above.'
          : `That sign-in link could not be completed here. ${sameBrowserHelp}`);
      }
    })();
  } else if (passwordRecovery && !authQuery.has('token_hash')) {
    // Recovery form shown with no code and no session (for example the link
    // was opened in a different browser): do not leave a dead form.
    setTimeout(async () => {
      try {
        if ($('recovery')?.hidden) return;
        const client = authClient();
        const { data } = client ? await client.auth.getSession() : { data: null };
        if (!data?.session && !$('recovery')?.hidden) {
          showLoginWith(`That recovery link could not be completed here. Request a new recovery link in this browser and open the newest link here, or sign in with your password above. ${sameBrowserHelp}`);
        }
      } catch { /* leave the form as it is */ }
    }, 3000);
  }
})();
