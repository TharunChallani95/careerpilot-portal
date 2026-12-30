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
  const negative = /\b(no (?:visa )?sponsorship|cannot sponsor|(?:unable to|do not|does not|will not) (?:offer |provide )?(?:visa )?sponsor(?:ship)?|sponsorship (?:is )?(?:not available|unavailable|not provided))\b/i.test(description);
  const positive = /\b(we (?:will )?sponsor|(?:visa |work permit )sponsorship (?:is )?(?:available|provided|offered)|provide visa sponsorship)\b/i.test(description);
  const visa = negative ? (positive ? 'Conflicting sponsorship wording' : 'Sponsorship restriction') : positive ? 'Possible sponsorship' : '';
  if (visa) reasons.push(visa);
  return {score,remote,visa,reason:reasons.join(' · ')};
}
