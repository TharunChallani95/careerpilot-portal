'use strict';

// Only compare stable identifiers. Similar titles can represent separate openings.
function normalized(value) {
  return String(value || '').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
}
function listingKey(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.*|trk|gh_src|lever-source|gclid|fbclid|trackingId|refId)$/i.test(key)) url.searchParams.delete(key);
    }
    if (/^(?:www\.)?linkedin\.com$/.test(url.hostname)) {
      const listing = /^\/jobs\/view\/(?:[\w-]+-)?(\d+)\/?$/.exec(url.pathname);
      if (listing) return 'https://www.linkedin.com/jobs/view/' + listing[1];
    }
    if (/^(?:www\.|in\.)?indeed\.(?:com|co\.in)$/.test(url.hostname) &&
        url.pathname === '/viewjob' && url.searchParams.getAll('jk').length === 1 &&
        /^[a-z0-9_-]+$/i.test(url.searchParams.get('jk'))) {
      return 'https://www.indeed.com/viewjob?jk=' + url.searchParams.get('jk');
    }
    url.searchParams.sort();
    url.pathname = url.pathname.replace(/\/+$/, '');
    if (url.pathname === '/' && !url.search) return '';
    return url.href;
  } catch { return ''; }
}

function identifyCopies(rows) {
  const urls = new Map(), requisitions = new Map(), similar = new Map();
  for (const job of rows) {
    job.duplicate = '';
    job.similar = false;
    const url = listingKey(job.url);
    const company = normalized(job.companies?.display_name).replace(/[.,]/g,'')
      .replace(/\s+(inc|pvt ltd|private limited|ltd|limited|llc|corp|corporation)$/,'');
    const req = normalized(job.req);
    const reliable = company && !/^(employer|unknown|confidential|company)$/.test(company);
    const reqKey = reliable && req.length >= 4 && /\d/.test(req) && JSON.stringify([company,req]);
    const loc = normalized(job.location).replace(/[,]/g,'').replace(/\bbangalore\b/g,'bengaluru');
    const title = normalized(job.title).replace(/\bsr\.? /g,'senior ').replace(/\bsoftware development engineer in test\b/g,'sdet');
    const shape = reliable && loc && title && JSON.stringify([company,title,loc]);
    const prior = shape && similar.get(shape);
    if (url && urls.has(url)) job.duplicate = 'Same listing URL';
    else if (reqKey && requisitions.has(reqKey)) job.duplicate = 'Same employer and requisition';
    else if (prior && !(req && prior.req && req !== normalized(prior.req))) {
      const copy = normalized(job.description);
      if (copy.length >= 120 && copy === normalized(prior.description) &&
          url && listingKey(prior.url) && new URL(url).hostname !== new URL(prior.url).hostname) {
        job.duplicate = 'Matching employer, role, location and description across sites';
      } else {
        prior.similar = job.similar = true;
      }
    }
    if (!job.duplicate) {
      if (url) urls.set(url,job);
      if (reqKey) requisitions.set(reqKey,job);
      if (shape) similar.set(shape,job);
    }
  }
}

function secondaryReason(job) {
  if (job.availability === 'missing') return 'Not found on employer board';
  if (job.duplicate) return job.duplicate;
  if (job.match.lowFit) return 'Outside target roles';
  if (job.match.stale && job.availability !== 'listed') return '90+ days old';
  return '';
}

function boardFor(value) {
  const key = listingKey(value);
  if (!key) return null;
  const u = new URL(key);
  const match = /^\/([a-z0-9_-]{1,90})\/(jobs\/)?([a-z0-9-]{1,100})$/i.exec(u.pathname);
  if (!match) return null;
  const [,slug,prefix,id] = match;
  if (/^(?:boards|job-boards(?:\.eu)?)\.greenhouse\.io$/.test(u.hostname) && prefix && /^\d+$/.test(id))
    return {api:'https://boards-api.greenhouse.io/v1/boards/'+slug+'/jobs',field:'absolute_url'};
  if (prefix) return null;
  if (u.hostname === 'jobs.lever.co')
    return {api:'https://api.lever.co/v0/postings/'+slug+'?mode=json',field:'hostedUrl'};
  if (u.hostname === 'jobs.ashbyhq.com')
    return {api:'https://api.ashbyhq.com/posting-api/job-board/'+slug,field:'jobUrl'};
  return null;
}

function listedUrls(board,data) {
  const rows = board.field === 'hostedUrl' ? data : data?.jobs;
  if (!Array.isArray(rows) || !rows.length || rows.length > 10000 ||
      data.next || data.hasMore || data.nextPageToken || data.meta?.next ||
      (data.meta?.total != null && data.meta.total !== rows.length)) return null;
  const urls = new Set();
  for (const row of rows) {
    if (board.field === 'jobUrl' && row?.isListed === false) continue;
    const key = listingKey(row?.[board.field]);
    if (!key) return null;
    urls.add(key);
  }
  return urls.size ? urls : null;
}

async function checkBoard(board) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(),15000);
  try {
    const response = await fetch(board.api,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
      cache:'no-store',signal:controller.signal});
    if (!response.ok || !response.body) return null;
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let length = 0, text = '';
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 32000000) { controller.abort(); return null; }
      text += decoder.decode(value,{stream:true});
    }
    return listedUrls(board,JSON.parse(text + decoder.decode()));
  } catch { return null; }
  finally { clearTimeout(timeout); }
}
