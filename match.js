'use strict';

const INDIA_CITIES=/\b(chennai|bengaluru|bangalore|hyderabad|pune|mumbai|delhi|gurugram|gurgaon|noida|india)\b/i;
function parseSalaryINR(text) {
  const t = text.replace(/(\d),(?=\d)/g,'$1').replace(/\s+/g,' ');
  const range = /(?:(₹|rs\.?|inr)\s*)?(\d+(?:\.\d+)?)\s*(lpa|lakhs?|l\b|crores?|cr\b)?\s*(?:[-–—]|\bto\b)\s*(?:(₹|rs\.?|inr)\s*)?(\d+(?:\.\d+)?)\s*(lpa|lakhs?|l\b|crores?|cr\b)?/gi;
  const factor = unit => !unit ? 1 : /^c/i.test(unit) ? 10000000 : 100000;
  for (const m of t.matchAll(range)) {
    if (!m[1] && !m[3] && !m[4] && !m[6]) continue;
    const suffix = t.slice(m.index + m[0].length);
    if (/^\s*(?:years?|yrs?|months?|per month|\/mo|monthly|%)/i.test(suffix)) continue;
    if (!m[3] && !m[6] && !/^\s*(?:p\.?a\.?|per annum|annually|\/year|per year|yearly|ctc)\b/i.test(suffix)) continue;
    const min = Number(m[2])*factor(m[3] || m[6]), max = Number(m[5])*factor(m[6] || m[3]);
    if (min >= 100000 && max >= min && max <= 100000000) return {min,max};
  }
  const one = /(?:^|[^\w.])(?:(?:₹|rs\.?|inr)\s*)?(\d+(?:\.\d+)?)\s*(lpa|lakhs?|crores?|cr\b|l\b)\b/i.exec(t);
  if (!one || /\d\s*(?:[-–—]|\bto)\s*$/i.test(t.slice(0,one.index+1)) ||
      /^\s*(?:[-–—]|\bto\b|per month|\/mo|monthly|minimum|or more|\+)/i.test(t.slice(one.index+one[0].length))) return null;
  if (/^l$/i.test(one[2]) && !/(?:₹|rs\.?|inr)/i.test(one[0])) return null;
  const amount = Number(one[1])*factor(one[2]);
  if (amount < 100000 || amount > 100000000) return null;
  const before = t.slice(0,one.index+1);
  if (/\b(?:from|minimum|at least|starting at)\s*$/i.test(before)) return null;
  return {min:amount,max:amount,cap:/\b(?:up to|upto|maximum)\s*$/i.test(before)};
}
function parseExperience(text) {
  const ranges = /\b(\d{1,2})\s*(?:([-–—]|to)\s*(\d{1,2})|(\+))\s*(?:years?|yrs?)\b/gi;
  let fallback = null;
  for (const m of text.matchAll(ranges)) {
    const min = Number(m[1]), max = m[4] ? null : Number(m[3]);
    if (min > 50 || (max !== null && (max < min || max > 50))) continue;
    const after = text.slice(m.index+m[0].length,m.index+m[0].length+70);
    const before = text.slice(Math.max(0,m.index-55),m.index);
    if (/\b(?:company|founded|operating|business|serving|established|our team)\b[^.;!?]*$/i.test(before) ||
        /^\s*(?:ago|old|in business|of (?:growth|innovation|history)|of (?:experience )?(?:in |with )?(?:java|python|selenium|playwright|aws|react)\b)/i.test(after)) continue;
    if (/\b(?:total|overall|professional|relevant|experience|minimum|required)\s*[:=-]?\s*$/i.test(before) ||
        /^\s*(?:of )?(?:(?:overall|professional|relevant|industry|work|testing|software testing) )?experience\b/i.test(after)) return {min,max};
    if (!m[4] && !fallback) fallback = {min,max};
  }
  return fallback;
}
function assessListing(job, skills, now = Date.now()) {
  const title = job.title || '', description = (job.description || '').trim();
  const text = title+' '+description;
  const senior = /\b(staff|sr|senior|lead|principal|architect)\b/i.test(title);
  const junior = /\b(junior|jr|intern(ship)?|fresher|entry[ -]level|trainee)\b/i.test(title);
  const automation = /\b(sdet|engineer in test|developer in test|test automation|automation test(er|ing)?|automation engineer|automation architect)\b/i.test(title);
  const qa = /\b(qa|qe|sqa|quality assurance|quality engineer(ing)?|software test(ing|er)?|test(er|ing)? (lead|architect|engineer|manager))\b/i.test(title);
  const devops = /\b(devops|platform engineer|site reliability|sre|cloud engineer|infrastructure engineer|release engineer)\b/i.test(title);
  const genai = /\b(genai|gen ai|ai quality|ai qe|llm evaluation|agentic ai|ai test|ai evaluation|mlops|llmops)\b/i.test(title);
  const mixed = /\b(sdet|automation|automated|software|selenium|playwright)\b/i.test(title);
  const manualOnly = !mixed && /\b(manual[ -](qa|tester|testing)|qa[ -]manual|manual[ -]only)\b/i.test(title);
  const unrelated = !mixed && /\b(supplier|manufacturing|food|construction|welding|civil|intake)[ -](qa|quality)\b/i.test(title);
  const skillText = text.split(/(?<=[.;])\s+|,(?=\s*(?:but|however)\b)/i).filter(s=>!/\b(no|not|without|never)\b[^.;]*\b(required|needed|necessary)\b/i.test(s)).join(' '); const hits = skills.filter(skill => {
    const clean = skill.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'[ -]+');
    return new RegExp('(?:^|[^a-z0-9])'+clean+'(?=$|[^a-z0-9])','i').test(skillText);
  });
  const role = (devops||genai) ? 40 : automation ? 38 : qa ? 30 : 0;
  const level = senior && !junior ? 20 : 0;
  const points = Math.min(40,hits.length*8);
  let score = (junior||manualOnly||unrelated) ? 0 : role+level+points;
  const reasons = [devops&&genai?'DevOps + GenAI role':devops?'DevOps role':genai?'GenAI quality role':automation?'Automation role':qa?'Quality engineering role':'Check role relevance'];
  if (unrelated) reasons.push('Outside software QA');
  if (manualOnly) reasons.push('Manual-only');
  if (junior) reasons.push('Below target seniority');
  else if (senior) reasons.push('Senior scope');
  if (hits.length) reasons.push(hits.join(', '));
  if (!description) reasons.push('Title only');
  const remote = /\b(remote|work from home|worldwide)\b/i.test([job.location,job.work_arrangement].join(' ')) && !/\b(no|not) remote\b/i.test(job.location);
  const region = /\b(dubai|abu dhabi|uae|united arab emirates)\b/i.test(job.location) ? 'uae'
    : /\b(singapore)\b/i.test(job.location) ? 'sg'
    : /\b(australia|sydney|melbourne|perth|brisbane|adelaide|canberra)\b/i.test(job.location) ? 'au'
    : /\b(europe|european union|uk|united kingdom|england|ireland|germany|portugal|cyprus|serbia|netherlands|france|belgium|poland|austria|spain|italy|sweden|finland|denmark|norway|switzerland|czechia|romania|croatia|greece|malta|estonia|lithuania|latvia|bulgaria|hungary|luxembourg|lisbon|limassol|nicosia|belgrade|london|cork|dublin|amsterdam|berlin|munich|paris|warsaw|vienna|madrid|barcelona|prague|stockholm)\b/i.test(job.location) ? 'eu' : '';
  const desc = description.replace(/\s+/g,' ');
  const scoped = region === 'uae' ? desc.replace(/visa sponsorship is not available for US-based locations/i,'') : desc;
  const statements = scoped.replace(/[^.!?;]*\?/g,' ');
  const offer = new RegExp("\\b(?:we (?:will )?sponsor (?:work )?visas?|(?:provides?|offers?|includes?) (?:full |paid )?(?:visa sponsorship|relocation (?:assistance|support|package))|(?:visa sponsorship|relocation (?:package|assistance|support)) (?:is )?(?:available|offered|provided)|(?:paid|full) relocation (?:coverage|support|and visa support)|relocation bonus and visa/work permit support|eligible for relocation (?:&|and) immigration support|open to support with relocation efforts|visa sponsorship and relocation assistance are available for our UAE locations)\\b",'i').exec(statements);
  const denial = new RegExp("\\b(?:no|not|without|cannot|unable to|won't|don't)\\b[^.!?;]{0,45}\\b(?:relocation|sponsor\\w*)\\b|\\b(?:sponsorship|relocation(?: assistance| support| package)?) (?:is |will be )?(?:unavailable\\b|not\\b|cannot\\b)",'i').test(scoped);
  const limited = /for our uae/i.test(desc) && region !== 'uae';
  const support = Boolean(offer && !denial && !limited);
  const visaOffer = /\b(?:we (?:will )?sponsor (?:work )?visas?|(?:provides?|offers?|includes?) (?:full |paid )?visa sponsorship|visa sponsorship (?:is )?(?:available|offered|provided)|visa sponsorship and relocation assistance are available for our UAE locations)\b/i.test(statements);
  const visa = support && visaOffer ? 'Possible sponsorship'
    : denial || limited ? 'Check location and work restrictions' : '';
  if (visa) reasons.push(visa);
  if (support) reasons.push('Employer wording: “'+offer[0]+'”');
  const india = INDIA_CITIES.test(job.location||'') || INDIA_CITIES.test(job.work_arrangement||'');
  const company=(job.companies?.display_name||job.company||'').trim(); const companyKnown=Boolean(company)&&!/^(unknown|confidential|undisclosed|anonymous|not disclosed|company not disclosed|employer not disclosed|unknown company|unknown employer|confidential company|confidential employer|employer|company|n\/?a|-+)$/i.test(company); const locationKnown=Boolean(job.location?.trim())&&!/^(unknown|not disclosed|remote|hybrid|on-?site|n\/?a|-+)$/i.test(job.location.trim()); const remoteGlobal=/\b(worldwide|globally remote|remote worldwide|work from anywhere|anywhere in the world)\b/i.test((job.location||'')+' '+description); const profile=india?'india':locationKnown?'international':'unknown';
  const salary = parseSalaryINR(text);
  const exp = parseExperience(text);
  const flags = [];
  const lowFit = junior || manualOnly || unrelated || !role ||
    (remote && /\b(?:(?:us|usa|u\.s\.|uk|u\.k\.|eu|canada|australia)[ -]only|excluding india|india excluded)\b/i.test(job.location || ''));
  const stamp = Date.parse(job.published_at || job.discovered_at);
  const age = Number.isFinite(stamp) ? Math.max(0,Math.floor((now-stamp)/86400000)) : null;
  const stale = age !== null && age >= 90;
  const sponsorship = !india && !lowFit && visa === 'Possible sponsorship' && Boolean(job.location?.trim()) &&
    !/^(?:remote|worldwide|anywhere|unknown|not specified)$/i.test(job.location.trim());
  if (sponsorship) reasons.push('International sponsorship priority');
  if (stale) flags.push('90+ days old');
  if (manualOnly) flags.push('Manual-only');
  if (exp && exp.max !== null && exp.max < 11) { flags.push('Below grade ('+exp.min+'-'+exp.max+' yrs vs 11)'); score -= exp.max <= 8 ? 20 : 8; }
  if (exp && exp.min > 11) { flags.push('Asks '+exp.min+'+ yrs'); score -= 12; }
  if (india && salary && salary.max < 4000000) { flags.push('Below ₹40L floor'); score = Math.min(score, 40); }
  if (india && !salary) flags.push('Salary undisclosed');
  if (/\b(contract|contractor|c2h|third.party payroll)\b/i.test(text)) flags.push('Contract');
  if (/\b(rotational shift|night shift|weekend support)\b/i.test(text)) flags.push('Shift/weekend');
  const missingTools = ['mlflow','sagemaker','azure ml','vertex ai','deepeval','ragas','azure ai foundry'].filter(t=>text.toLowerCase().includes(t));
  if (missingTools.length) flags.push('Check mandatory tools: '+missingTools.join(', '));
  if(!companyKnown){score=Math.min(score,59);flags.push('Company not disclosed — score capped');} if(profile==='unknown'){score=Math.min(score,59);flags.push('Location not stated — score capped');} else if(profile==='international'&&!support&&!remoteGlobal){score=Math.min(score,59);flags.push('No visa/relocation support stated — score capped');} if(description.trim().length<20 || description.trim().startsWith('Alert details only')){score=Math.min(score,59);flags.push('Description missing/short — score capped');} if (flags.length) reasons.push('Flags: '+flags.join('; '));
  score = Math.max(0, Math.min(100, score));
  const family=devops&&genai?'devops-genai':devops?'devops':genai?'genai':automation?'automation':qa?'qa':'other';
  if (lowFit) score = 0;
  const priority = score + (sponsorship ? 12 : 0);
  return {score,priority,lowFit,stale,age,sponsorship,remote,visa,region: india?'india':region,support,profile,family,flags,salary,experience:exp,reason:reasons.join(' · ')};
}
// Follow-up attention, derived only from stage, last tracking update,
// discovery date and score. No new stored fields needed, so this works
// before migration 0002 is approved/applied. Returns '' when nothing is due.
function attentionReason(job, now) {
  const stage = job.stage || 'New';
  if (stage === 'Rejected' || stage === 'Archived') return '';
  const at = Number.isFinite(now) ? now : Date.now();
  const daysSince = value => {
    const t = new Date(value).getTime();
    return Number.isFinite(t) ? Math.floor((at - t) / 864e5) : null;
  };
  const updated = daysSince(job.stamp);
  const discovered = daysSince(job.discovered_at);
  const score = job.match && Number.isFinite(job.match.score) ? job.match.score : 0;
  if (stage === 'Interviewed' && updated !== null && updated >= 3)
    return 'Follow up: interview stage, no update for ' + updated + 'd';
  if (stage === 'Applied' && updated !== null && updated >= 7)
    return 'Follow up: applied, no update for ' + updated + 'd';
  if (stage === 'Saved' && updated !== null && updated >= 5)
    return 'Saved ' + updated + 'd ago — decide or archive';
  if (stage === 'New' && score >= 80 && discovered !== null && discovered >= 3)
    return 'Strong match waiting ' + discovered + 'd';
  if (stage === 'New' && score >= 60 && discovered !== null && discovered >= 7)
    return 'Good match waiting ' + discovered + 'd';
  return '';
}

// Follow-up reminders: pure helper so the UI and tests share one rule set.
function followUpReminder(job, state, now) {
  const status = (state && state.status) || 'new';
  if (['rejected', 'closed', 'withdrawn', 'offer'].includes(status)) return null;
  const thresholds = { applied: 7, interview: 3, shortlisted: 5, saved: 14 };
  const threshold = thresholds[status];
  if (threshold == null) return null;
  const lastRaw = (state && (state.followedUpAt || state.updatedAt)) || (job && (job.appliedAt || job.updatedAt || job.firstSeenAt));
  const last = typeof lastRaw === 'number' ? lastRaw : (lastRaw ? Date.parse(lastRaw) : NaN);
  if (!Number.isFinite(last)) return { due: false, urgency: 'unknown', daysSince: null, dueInDays: null, reason: 'No follow-up date recorded yet' };
  const at = now == null ? Date.now() : (now instanceof Date ? now.getTime() : Number(now));
  const daysSince = Math.max(0, Math.floor((at - last) / 86400000));
  const dueInDays = threshold - daysSince;
  const due = dueInDays <= 0;
  return { due, urgency: due ? 'overdue' : (dueInDays <= 2 ? 'due-soon' : 'none'), daysSince, dueInDays, reason: due ? 'Follow up: ' + daysSince + 'd since last update (' + status + ')' : 'Follow up in ' + dueInDays + 'd' };
}
function resumeChecklist(job, assessment) {
  const a = assessment || {};
  const matched = a.matchedSkills || a.matched || (job && job.matchedSkills) || [];
  const missing = a.missingSkills || a.missing || (job && job.missingSkills) || [];
  const title = (job && job.title) || 'this role';
  const company = (job && job.company) || 'the company';
  const items = [
    { id: 'headline', label: 'Mirror the exact title "' + title + '" in the résumé headline or summary' },
    { id: 'company', label: 'Name ' + company + ' and the team/product context in the summary' },
  ];
  if (matched.length) items.push({ id: 'matched-skills', label: 'Move matched skills to the top: ' + matched.slice(0, 6).join(', ') });
  if (missing.length) items.push({ id: 'missing-skills', label: 'Address or honestly bridge gaps: ' + missing.slice(0, 6).join(', ') });
  items.push(
    { id: 'metrics', label: 'Add one quantified result (defects, coverage, cycle time or release impact)' },
    { id: 'keywords', label: 'Check ATS keywords from the posting appear naturally, without stuffing' },
    { id: 'proofread', label: 'Proofread dates, links and contact details; export a clean PDF' }
  );
  return items;
}
function checklistProgress(items, checkedIds) {
  const list = Array.isArray(items) ? items : [];
  const checked = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const done = list.filter(item => checked.has(item.id)).length;
  return { done, total: list.length, percent: list.length ? Math.round(done * 100 / list.length) : 100, complete: list.length > 0 && done === list.length };
}
function formatSalary(salary) {
  if (!salary || !Number.isFinite(salary.min) || !Number.isFinite(salary.max)) return 'Salary not detected';
  const amount = value => {
    const unit = value >= 10000000 ? 'Cr' : 'L';
    const divisor = value >= 10000000 ? 10000000 : 100000;
    return '₹' + Number((value / divisor).toFixed(1)) + unit;
  };
  if (salary.min === salary.max) return (salary.cap ? 'Up to ' : '') + amount(salary.max);
  return amount(salary.min) + '–' + amount(salary.max);
}
function formatExperience(experience) {
  if (experience?.max === null) return experience.min + '+ yrs';
  if (!experience || !Number.isFinite(experience.min) || !Number.isFinite(experience.max)) return 'Experience not listed';
  return experience.min + '–' + experience.max + ' yrs';
}
function toggleShortlist(storage, jobId, key) {
  const storageKey = key || 'careerpilot.shortlist.v1';
  const id = String(jobId);
  const stored = JSON.parse(storage.getItem(storageKey) || '[]');
  if (!Array.isArray(stored)) throw new TypeError('Shortlist storage must contain an array');
  const ids = [...new Set(stored.map(String))];
  const shortlisted = !ids.includes(id);
  const next = shortlisted ? [...ids, id] : ids.filter(value => value !== id);
  storage.setItem(storageKey, JSON.stringify(next));
  return { shortlisted, ids: next };
}
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { followUpReminder, resumeChecklist, checklistProgress, formatSalary, formatExperience, toggleShortlist });
// Accept the portal's stage labels (Applied/Interviewing/…) and stamp fields.
const _followUpReminder = followUpReminder;
followUpReminder = function (job, state, now) {
  const raw = String((state && (state.status || state.stage)) || (job && job.stage) || 'new').toLowerCase();
  const map = { interviewing: 'interview', interview: 'interview', applied: 'applied', shortlisted: 'shortlisted', saved: 'saved', rejected: 'rejected', offer: 'offer' };
  return _followUpReminder(job, Object.assign({}, state, { status: map[raw] || raw, followedUpAt: (state && state.followedUpAt) || (job && (job.stamp || job.discovered_at)) }), now);
};
if (typeof module !== 'undefined' && module.exports) module.exports.followUpReminder = followUpReminder;
