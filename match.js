'use strict';
function assessListing(job, skills) {
  const title = job.title || '', description = (job.description || '').trim();
  const text = title+' '+description;
  const senior = /\b(staff|sr|senior|lead|principal|architect)\b/i.test(title);
  const junior = /\b(junior|jr|intern(ship)?|fresher|entry.level|graduate trainee)\b/i.test(title);
  const automation = /\b(sdet|engineer in test|developer in test|test automation|automation test(er|ing)?|automation engineer|automation architect)\b/i.test(title);
  const qa = /\b(qa|qe|sqa|quality assurance|quality engineer(ing)?|software test(ing|er)?|test(er|ing)? (lead|architect|engineer|manager))\b/i.test(title);
  const hits = skills.filter(skill => {
    const clean = skill.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'[ -]+');
    return new RegExp('(?:^|[^a-z0-9])'+clean+'(?=$|[^a-z0-9])','i').test(text);
  });
  const role = automation ? 40 : qa ? 30 : 0;
  const level = senior && !junior ? 20 : 0;
  const points = Math.min(40,hits.length*8);
  const score = junior ? 0 : role+level+points;
  const reasons = [automation ? 'Automation role' : qa ? 'Quality engineering role' : 'Check role relevance'];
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
  return {score,remote,visa,region,support,reason:reasons.join(' · ')};
}
