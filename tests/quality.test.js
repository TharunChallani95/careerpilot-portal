import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {assessListing,parseSalaryINR,parseExperience,identifyCopies,secondaryReason,boardFor,listedUrls,postingFacts,availabilityLabel} =
  new Function(read('match.js')+'\n'+read('quality.js')+
  '\nreturn {assessListing,parseSalaryINR,parseExperience,identifyCopies,secondaryReason,boardFor,listedUrls,postingFacts,availabilityLabel}')();
const now=Date.parse('2027-01-01T12:00:00Z');
const row={title:'Senior SDET',location:'Bengaluru, India',description:'Java Playwright Docker',
  companies:{display_name:'Example Ltd'},url:'https://one.invalid/jobs/123'};
const score = changes => assessListing({...row,...changes},['Java','Playwright','Docker'],now);
test('INR ranges handle units on both ends, decimals and annual raw numbers',()=>{
  for (const text of ['₹35L – ₹45L','35 to 45 LPA','INR 35,00,000 - 45,00,000 per annum','0.35–0.45 Cr']) {
    assert.deepEqual(parseSalaryINR(text),{min:3500000,max:4500000}, text);
  }
  assert.equal(parseSalaryINR('CTC up to ₹35L').max,3500000);
  assert.equal(parseSalaryINR('Up to ₹35 LPA').cap,true);
  assert.equal(parseSalaryINR('Salary ₹35 LPA per month'),null);
  assert.equal(parseSalaryINR('USD 80000–90000 annually'),null);
  assert.equal(parseSalaryINR('10-12 years'),null);
  assert.equal(parseSalaryINR('₹50L–30L'),null);
  assert.equal(parseSalaryINR('₹40 LPA minimum'),null);
});
test('candidate thresholds apply to India annual salary and overall experience only',()=>{
  const base=score({});
  assert.equal(score({description:row.description+' Immediate joiners only. 15 days notice.'}).score,base.score);
  assert.equal(score({description:row.description+' 30–35 LPA'}).score,40);
  assert.ok(score({location:'Dubai, UAE'}).score<=59); assert.ok(score({companies:{display_name:'Unknown Company'}}).score<=59); assert.equal(score({location:'Remote'}).profile,'unknown'); assert.ok(score({location:'Remote'}).score<=59); assert.ok(!score({description:'No Java, Playwright or Docker required. Manual testing role with detailed responsibilities and stakeholder work.'}).reason.includes('Java')); const copy='x'.repeat(130); const dupRows=[{title:'Senior SDET',location:'Bengaluru, Karnataka, India',companies:{display_name:'Unknown Company'},description:copy,url:'https://a.example/1'},{title:'Sr SDET',location:'Bangalore',companies:{display_name:'Example Ltd'},description:copy,url:'https://b.example/2'}]; identifyCopies(dupRows); assert.ok(dupRows[1].duplicate); const simRows=[{title:'Senior SDET',location:'Gurgaon',companies:{display_name:'Confidential Company'},description:'short',url:'https://a.example/1'},{title:'Senior SDET',location:'Gurugram, Haryana, India',companies:{display_name:'Unknown Company'},description:'other',url:'https://b.example/2'}]; identifyCopies(simRows); assert.ok(!simRows[1].similar);
  assert.equal(score({description:row.description+' 10-12 years of experience'}).score,base.score);
  assert.ok(score({description:row.description+' 12+ years of experience'}).score < base.score);
  assert.ok(score({description:row.description+' 5-8 years of experience'}).score < base.score);
  assert.deepEqual(parseExperience('3-5 years of Java. Total experience: 10–13 years'),{min:10,max:13});
  assert.equal(parseExperience('3-5 years of experience with Java'),null);
  assert.equal(parseExperience('Our company has 20+ years of experience'),null);
});
test('visa priority is for relevant international offers only',()=>{
  const intl=description=>score({location:'Dublin',description:row.description+' '+description});
  const offer=intl('Visa sponsorship is available.');
  assert.ok(offer.priority>intl('We offer relocation assistance.').priority);
  for(const text of ['Visa sponsorship is unavailable.','Do you offer visa sponsorship?',
    'We do not offer visa sponsorship.', 'Is visa sponsorship available?']) assert.equal(intl(text).sponsorship,false,text);
  assert.equal(score({description:'Visa sponsorship is provided.'}).sponsorship,false);
  assert.equal(score({title:'Senior Sales Manager'}).lowFit,true);
});
test('age never overrides an actual positive observation',()=>{
  const job={match:score({published_at:'2026-01-01'})};
  assert.equal(secondaryReason(job),'90+ days old');
  assert.equal(secondaryReason({...job,availability:'listed'}),'');
  assert.equal(secondaryReason({match:score({})}),'');
});
test('cross-board aliases preserve separate openings and ambiguous pairs',()=>{
  const rows=[row,{...row,url:row.url+'?utm_source=sample'}, {...row,url:'https://two.invalid/alpha'}].map(j=>({...j}));
  identifyCopies(rows);
  assert.ok(rows[1].duplicate);
  assert.ok(rows[2].similar && !rows[2].duplicate);
  rows[0].req='REQ-100';rows[2].req='REQ-101';
  identifyCopies(rows);
  assert.equal(rows[2].duplicate,'');
  assert.equal(rows[2].similar,false);
  rows[2].req='REQ-100';
  identifyCopies(rows);
  assert.ok(rows[2].duplicate);
  const copies=[{...row},{...row,companies:{display_name:'Example Limited'},url:'https://two.invalid/beta'}];
  for (const job of copies) job.description='Synthetic quality engineering position with a Java focus. '.repeat(4);
  identifyCopies(copies);
  assert.ok(copies[1].duplicate);
});
test('unsupported URLs and incomplete or empty feeds are unverified',()=>{
  assert.equal(boardFor(row.url),null);
  const board={field:'absolute_url'};
  assert.equal(listedUrls(board,{jobs:[]}),null);
  assert.equal(listedUrls(board,{jobs:[{}]}),null);
  assert.equal(listedUrls(board,{jobs:[{absolute_url:row.url}],meta:{total:3}}),null);
  assert.ok(listedUrls(board,{jobs:[{absolute_url:row.url}]}).has(row.url));
});
const status = (data,time=now)=>availabilityLabel({availability:'listed',posting:postingFacts(data)},time);
test('explicit employer evidence, conflicts and failed checks',()=>{
  assert.equal(status({applyUrl:row.url}),'Listed');
  assert.equal(status({descriptionPlain:'We are currently accepting applications for this position.'}),'Open');
  assert.equal(status({descriptionPlain:'Applications for this role are closed.'}),'Closed');
  assert.equal(status({acceptingApplications:true,descriptionPlain:'Applications for this role are closed.'}),'Listed');
  assert.equal(status({descriptionPlain:'If we are accepting applications for this role.'}),'Listed');
  for (const availability of ['missing','unknown',undefined]) assert.equal(availabilityLabel({availability}),'Unverified');
  assert.equal(secondaryReason({posting:{accepting:false}}),'Closed');
});
test('absolute cutoffs, date-only safety and ambiguous dates',()=>{
  const data={application_deadline:'2027-01-04T17:30:00+05:30'};
  assert.equal(status(data,now-1),'Listed');
  assert.equal(status(data),'Closing soon');
  assert.equal(status({...data,acceptingApplications:true},now+72*3600000),'Expired');
  assert.equal(status({content:'Apply by: 2026-12-31'},now-1),'Closing soon');
  assert.equal(status({content:'Apply by: 2026-12-31'}),'Expired');
  for (const application_deadline of ['2026-02-30','2026-01-01T10:30','01/02/26',null])
    assert.equal(status({application_deadline}),'Listed');
  assert.equal(status({content:'Apply by 2026-01-01. Apply by 2027-02-01.'}),'Listed');
});

test('alert metadata is flagged without replacing valid database facts',()=>{
  const review = new Function(read('quality.js')+';return reviewAlert')();
  const valid = {title:'QE Consultant',companies:{display_name:'Example Bank'},location:'Hyderabad',url:'https://jobs.invalid/role',notes:'Saved note'};
  const before = structuredClone(valid);
  review(valid);
  assert.deepEqual(valid,before);
  const broken = {...valid,companies:{display_name:'1 company alum'},location:'Apply with resume & profile'};
  review(broken);
  assert.equal(broken.needsReview,true);
  assert.equal(broken.location,'');
  assert.equal(broken.notes,valid.notes);
  assert.equal(broken.url,valid.url);
});
