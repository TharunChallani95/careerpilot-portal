'use strict';
const $ = id => document.getElementById(id);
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
function clearSession(message) {
  clearTimeout(timer);
  try { sessionStorage.removeItem('careerpilot.session'); }
  catch { message = 'Browser storage is unavailable. Allow site storage and reload.'; }
  token = null;
  jobs = [];
  $('list').replaceChildren();
  $('skills').textContent = ''; $('health').textContent = ''; $('top').textContent='';
  $('board').hidden = $('out').hidden = true;
  $('login').hidden = false;
  $('msg').textContent = message;
}
async function request(path, body) {
  const headers = {apikey, 'Content-Type':'application/json'};
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(base + path, {
    method:body ? 'POST':'GET', headers, body:JSON.stringify(body), cache:'no-store',redirect:'error'
  });
  if (response.status === 401 && token) clearSession('Session expired. Sign in again.');
  if (!response.ok) throw new RequestError(response.status);
  return response.status === 204 ? null : response.json();
}
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
$('login').onsubmit = async e => {
  e.preventDefault();
  const button = e.submitter || $('login').querySelector('button');
  button.disabled = true;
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
  finally { button.disabled = false; }
};
$('out').onclick = () => {
  request('/auth/v1/logout?scope=local',{}).catch(()=>{});
  clearSession('Signed out on this page.');
};
function options(select) {
  for (const stage of stages) select.add(new Option(stage,stage));
}
options($('filter'));
function card(job) {
  const el = $('card').content.firstElementChild.cloneNode(true);
  const find = selector => el.querySelector(selector);
  find('small').textContent = job.companies.display_name;
  find('.score').textContent = job.match.score + ' / 100';
  find('.score').classList.toggle('high',job.match.score>=80);
  find('.why').textContent = job.match.reason + (job.attention ? ' · ⚠ ' + job.attention : '');
  find('h2').textContent = job.title;
  const subtitle = () => find('p').textContent = [job.location,job.work_arrangement,job.stage,new Date(job.discovered_at).toLocaleDateString()].filter(Boolean).join(' · ');
  subtitle();
  find('pre').textContent = job.description || 'See the original listing for details.';
  const link = find('a');
  try {
    const url = new URL(job.url);
    if (url.protocol !== 'https:' || url.username || url.password) throw Error();
    link.href = url.href;
  } catch { link.remove(); }
  const select = find('select'), notes = find('textarea'), button = find('button');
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
      find('.why').textContent = job.match.reason + (job.attention ? ' · ⚠ ' + job.attention : '');
      subtitle();
      find('span').textContent = 'Saved';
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
    job.el.hidden = Boolean((f && job.stage !== f) || !job.search.includes(q) ||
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
async function loadJobs() {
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
    $('msg').textContent = '';
  } catch { if(token) $('msg').textContent = 'Unable to load jobs. Please refresh.'; }
  finally { $('refresh').disabled = false; }
}
$('refresh').onclick = loadJobs;
async function restoreSession() {
  let saved;
  try {
    saved = JSON.parse(sessionStorage.getItem('careerpilot.session'));
  } catch {
    clearSession('Session unavailable. Sign in again.');
    return false;
  }
  if (saved && typeof saved.access === 'string' && saved.access &&
      Number.isFinite(saved.until) && saved.until > Date.now()) {
    openSession(saved.access, saved.until, false);
    await loadJobs();
    return Boolean(token);
  }
  if (saved) clearSession('Session expired. Sign in again.');
  return false;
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
    openSession(auth.access_token, Date.now()+auth.expires_in*1000);
    await loadJobs();
  } catch (error) {
    if (await restoreSession()) return;
    if (error instanceof RequestError && error.status === 429) {
      message = 'Too many sign-in attempts. Wait before trying again.';
    }
    clearSession(message);
  }
}
function openSession(access, until, persist = true) {
  if (persist) sessionStorage.setItem('careerpilot.session', JSON.stringify({access,until}));
  token = access;
  timer = setTimeout(()=>clearSession('Session expired. Sign in again.'),Math.max(0,until-Date.now()));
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
  for(const id of checkIds)$(id).checked=false;saveFilters();orderJobs();};
restoreFilters();
