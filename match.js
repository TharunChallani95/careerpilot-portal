'use strict';

const INDIA_CITIES=/\b(chennai|bengaluru|bangalore|hyderabad|pune|mumbai|delhi|gurugram|gurgaon|noida|india)\b/i;
function parseSalaryINR(text){
  const t=(text||'').replace(/,/g,'');
  let m=t.match(/(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(lpa|lakhs?|l\b|crores?|cr\b)/i)
      || t.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*(lpa|lakhs?)/i);
  if(!m) return null;
  const mult=/cr/i.test(m[3])?10000000:100000;
  return {min:Number(m[1])*mult,max:Number(m[2])*mult};
}
function parseExperience(text){
  const m=(text||'').match(/(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*(?:years|yrs)/i);
  return m?{min:Number(m[1]),max:Number(m[2])}:null;
}
function assessListing(job, skills) {
  const title = job.title || '', description = (job.description || '').trim();
  const text = title+' '+description;
  const senior = /\b(staff|sr|senior|lead|principal|architect)\b/i.test(title);
  const junior = /\b(junior|jr|intern(ship)?|fresher|entry.level|graduate trainee)\b/i.test(title);
  const automation = /\b(sdet|engineer in test|developer in test|test automation|automation test(er|ing)?|automation engineer|automation architect)\b/i.test(title);
  const qa = /\b(qa|qe|sqa|quality assurance|quality engineer(ing)?|software test(ing|er)?|test(er|ing)? (lead|architect|engineer|manager))\b/i.test(title);
  const devops = /\b(devops|platform engineer|site reliability|sre|cloud engineer|infrastructure engineer|release engineer)\b/i.test(title);
  const genai = /\b(genai|gen ai|ai quality|ai qe|llm evaluation|agentic ai|ai test|ai evaluation|mlops|llmops)\b/i.test(title);
  const manualOnly = /\bmanual (tester|testing|qa)\b/i.test(title);
  const hits = skills.filter(skill => {
    const clean = skill.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'[ -]+');
    return new RegExp('(?:^|[^a-z0-9])'+clean+'(?=$|[^a-z0-9])','i').test(text);
  });
  const role = (devops||genai) ? 40 : automation ? 38 : qa ? 30 : 0;
  const level = senior && !junior ? 20 : 0;
  const points = Math.min(40,hits.length*8);
  let score = (junior||manualOnly) ? 0 : role+level+points;
  const reasons = [devops&&genai?'DevOps + GenAI role':devops?'DevOps role':genai?'GenAI quality role':automation?'Automation role':qa?'Quality engineering role':'Check role relevance'];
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
  const offer = new RegExp("\\b(?:we (?:will )?sponsor (?:work )?visas?|(?:provide|offer|includes?) (?:full |paid )?(?:visa sponsorship|relocation (?:assistance|support|package))|(?:visa sponsorship|relocation (?:package|assistance|support)) (?:is )?(?:available|offered|provided)|(?:paid|full) relocation (?:coverage|support|and visa support)|relocation bonus and visa/work permit support|eligible for relocation (?:&|and) immigration support|open to support with relocation efforts|visa sponsorship and relocation assistance are available for our UAE locations)\\b",'i').exec(scoped);
  const denial = new RegExp("\\b(?:no|not|without|cannot|unable to|won't|don't)\\b[^.!?;]{0,45}\\b(?:relocation|sponsor\\w*)\\b|\\b(?:sponsorship|relocation(?: assistance| support| package)?) (?:is )?(?:unavailable|not |cannot )",'i').test(scoped);
  const limited = /for our uae/i.test(desc) && region !== 'uae';
  const support = Boolean(offer && !denial && !limited);
  const visa = support && /visa sponsorship|sponsor (?:work )?visas?/i.test(scoped) ? 'Possible sponsorship'
    : denial || limited ? 'Check location and work restrictions' : '';
  if (visa) reasons.push(visa);
  if (support) reasons.push('Employer wording: “'+offer[0]+'”');
  const india = INDIA_CITIES.test(job.location||'') || INDIA_CITIES.test(job.work_arrangement||'');
  const profile = india ? 'india' : 'international';
  const salary = parseSalaryINR(text);
  const exp = parseExperience(text);
  const flags = [];
  if (manualOnly) flags.push('Manual-only');
  if (exp && exp.max <= 8) flags.push('Below grade ('+exp.min+'-'+exp.max+' yrs vs 11)');
  if (exp && exp.min > 11) flags.push('Asks '+exp.min+'+ yrs');
  if (india && salary && salary.max < 4000000) { flags.push('Below ₹40L floor'); score = Math.min(score, 40); }
  if (india && !salary) flags.push('Salary undisclosed');
  if (/\b(immediate joiner|join immediately|within 15 days|within 30 days)\b/i.test(text)) flags.push('Notice-period risk (2 months)');
  if (/\b(contract|contractor|c2h|third.party payroll)\b/i.test(text)) flags.push('Contract');
  if (/\b(rotational shift|night shift|weekend support)\b/i.test(text)) flags.push('Shift/weekend');
  const missingTools = ['mlflow','sagemaker','azure ml','vertex ai','deepeval','ragas','azure ai foundry'].filter(t=>text.toLowerCase().includes(t));
  if (missingTools.length) flags.push('Check mandatory tools: '+missingTools.join(', '));
  if (flags.length) reasons.push('Flags: '+flags.join('; '));
  score = Math.max(0, Math.min(100, score));
  const family=devops&&genai?'devops-genai':devops?'devops':genai?'genai':automation?'automation':qa?'qa':'other';
  return {score,remote,visa,region: india?'india':region,support,profile,family,flags,salary,experience:exp,reason:reasons.join(' · ')};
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
