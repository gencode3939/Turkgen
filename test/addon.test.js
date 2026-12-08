const {test}=require('node:test');const assert=require('node:assert/strict');
const {safeUrl,channelMap,assignSources}=require('../scripts/build-addon');
const channels=[{id:'TRT1.tr',name:'TRT 1'},{id:'ATV.tr',name:'ATV'}];
const source=(id,url)=>({channelId:id,url,check:'hls-playlist-only'});
test('accept checked sources only; deduplicate and keep channel IDs',()=>{const m=assignSources(channels,[source('TRT1.tr','https://example.com/a.m3u8'),source('TRT1.tr','https://example.com/a.m3u8'),source('other','https://example.com/b.m3u8'),{channelId:'ATV.tr',url:'https://example.com/c.m3u8'}]);assert.equal(m.size,1);assert.equal(m.get('TRT1.tr').length,1);});
test('filter by matching decoded-video report',()=>{let a=source('TRT1.tr','https://example.com/a.m3u8'),b=source('ATV.tr','https://example.com/b.m3u8');let m=assignSources(channels,[a,b],[{...a,status:'decoded-video'},{...b,status:'inconclusive'}]);assert.equal(m.size,1);assert.ok(m.has('TRT1.tr'));});
test('reject credentials, tokens and non HTTP URLs',()=>{for(const u of ['https://u:p@example.com/a.m3u8','https://example.com/a.m3u8?token=x','file:///x'])assert.equal(safeUrl(u),false);});
test('reject duplicate/unsafe IDs',()=>{assert.throws(()=>channelMap([...channels,channels[0]]));assert.throws(()=>channelMap([{id:'../../foo',name:'foo'}]));});
test('probe counts decoded frames and does not claim an empty result',async()=>{
  const fs=require('node:fs'),os=require('node:os'),path=require('node:path');const {probe}=require('../scripts/probe-streams');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'turkgen-test-'));const executable=path.join(dir,'ffmpeg');const old=process.env.PATH;
  try {process.env.PATH=dir;fs.writeFileSync(executable,'#!/bin/sh\nprintf "frame=1\\n"\n',{mode:0o755});assert.equal((await probe({channelId:'x',url:'https://example.com/a.m3u8'},1000)).status,'decoded-video');fs.writeFileSync(executable,'#!/bin/sh\nexit 0\n',{mode:0o755});assert.equal((await probe({channelId:'x',url:'https://example.com/a.m3u8'},1000)).status,'inconclusive');}finally{process.env.PATH=old;fs.rmSync(dir,{recursive:true,force:true});}
});

test('old or future playback reports cannot be used for a fresh build',()=>{
  const {loadProbeReport}=require('../scripts/build-addon');const now=Date.parse('2026-11-30T12:00:00Z');
  assert.throws(()=>loadProbeReport({observedAt:'2026-11-29T12:00:00Z',results:[]},now));
  assert.throws(()=>loadProbeReport({observedAt:'2026-12-01T12:00:00Z',results:[]},now));
  assert.deepEqual(loadProbeReport({observedAt:'2026-11-30T11:00:00Z',results:[]},now),[]);
});
test('merge only known fresh pairs and prefer newer, cautious results',()=>{
  const {mergeReports}=require('../scripts/merge-reports');const now=Date.parse('2026-11-30T12:00:00Z');
  const src=source('TRT1.tr','https://example.com/a.m3u8');const unknown=source('other','https://example.com/b.m3u8');
  const r=mergeReports([
    {observedAt:'2026-11-30T10:00:00Z',results:[{...src,status:'decoded-video'},{...unknown,status:'decoded-video'}]},
    {observedAt:'2026-11-30T11:00:00Z',results:[{...src,status:'inconclusive'}]},
    {observedAt:'2026-11-29T11:00:00Z',results:[{...src,status:'decoded-video'}]},
    {observedAt:'2026-12-01T11:00:00Z',results:[{...src,status:'decoded-video'}]}
  ],[src],now);
  assert.equal(r.results.length,1);assert.equal(r.results[0].status,'inconclusive');
});

test('merged reports do not refresh expired individual observations',()=>{
 const {mergeReports}=require('../scripts/merge-reports'); const {loadProbeReport}=require('../scripts/build-addon');
 const now=Date.parse('2026-11-30T12:00:00Z');const src=source('TRT1.tr','https://example.com/a.m3u8');
 const report={observedAt:'2026-11-30T11:59:00Z',results:[{...src,status:'decoded-video',observedAt:'2026-11-30T04:00:00Z'}]};
 assert.equal(mergeReports([report],[src],now).results.length,0);assert.equal(loadProbeReport(report,now).length,0);
});

test('sports candidates are marked separately and filtered by video reports',()=>{
  const sport={id:'SSport.tr',name:'S Sport',group:'🇹🇷 SPOR KANALLARI'};
  const candidate={channelId:sport.id,url:'https://example.com/s.m3u8',check:'unverified-candidate'};
  assert.equal(assignSources([sport],[candidate]).get(sport.id).length,1);
  assert.equal(assignSources([{...sport,group:'HABER'}],[candidate]).size,0);
  assert.equal(assignSources([sport],[candidate],[]).size,0);
  assert.equal(assignSources([sport],[candidate],[{...candidate,status:'decoded-video'}]).size,1);
});
test('headers are limited, sanitized and Origin normalized',()=>{
  const {safeHeaders}=require('../scripts/build-addon');
  assert.deepEqual(safeHeaders({'User-Agent':'agent','Origin':'https://example.com/','Referer':'https://example.com/page','Cookie':'secret','Authorization':'secret','Accept':'ok\r\nInjected: yes'}),{'User-Agent':'agent','Origin':'https://example.com','Referer':'https://example.com/page'});
  assert.deepEqual(safeHeaders({'Origin':'file:///etc/passwd','Referer':'https://user:pass@example.com/'}),{});
});
test('sports dataset has no embedded auth or opaque Kool URLs and only sports channel ids',()=>{
  const {sources}=require('../data/sports-candidates.json');const sports=new Set(require('../data/channels.json').channels.filter(c=>c.group.includes('SPOR KANALLARI')).map(c=>c.id));
  assert.ok(sources.length>0);
  for(const s of sources){const u=new URL(s.url);assert.ok(sports.has(s.channelId));assert.equal(s.check,'unverified-candidate');assert.equal(safeUrl(s.url),true);assert.ok(u.pathname.split('/').every(p=>p.length<=70));assert.notEqual(s.provider.match(/Kool/i)?.[0],'Kool');}
});

test('retry inconclusive probe once but never upgrade a failure to success',async()=>{
  const {probeWithRetry}=require('../scripts/probe-streams');const s=source('TRT1.tr','https://example.com/a.m3u8');let calls=0;
  const eventually=await probeWithRetry(s,async()=>({status:++calls===1?'inconclusive':'decoded-video'}));assert.equal(eventually.status,'decoded-video');assert.equal(eventually.attempts,2);assert.ok(Number.isFinite(Date.parse(eventually.observedAt)));
  calls=0;const failed=await probeWithRetry(s,async()=>{calls++;return {status:'inconclusive'}});assert.equal(failed.status,'inconclusive');assert.equal(failed.attempts,2);
  calls=0;const missing=await probeWithRetry(s,async()=>{calls++;return {status:'tool-unavailable'}});assert.equal(missing.attempts,1);
});

test('inconclusive retry enables relaxed extensions only on second attempt',async()=>{
  const {probeWithRetry}=require('../scripts/probe-streams');const flags=[];
  const result=await probeWithRetry(source('TRT1.tr','https://example.com/test.m3u8'),async(_,opts)=>{flags.push(opts.relaxedExtensions);return {status:'inconclusive'};});
  assert.deepEqual(flags,[false,true]);assert.equal(result.status,'inconclusive');
});
test('relaxed ffmpeg retry restricts protocols and passes headers',async()=>{
  const fs=require('node:fs'),os=require('node:os'),path=require('node:path');const {probe}=require('../scripts/probe-streams');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'turkgen-args-'));const old=process.env.PATH;const f=path.join(dir,'ffmpeg'),args=path.join(dir,'args');
  try{process.env.PATH=dir;fs.writeFileSync(f,`#!/bin/sh\nprintf '%s\\n' "$@" > '${args}'\nprintf 'frame=1\\n'\n`,{mode:0o755});
    const result=await probe({channelId:'x',url:'https://example.com/a.m3u8',headers:{Referer:'https://example.com/'}},1000,{relaxedExtensions:true});assert.equal(result.status,'decoded-video');
    const output=fs.readFileSync(args,'utf8');assert.match(output,/-allowed_extensions\nALL/);assert.match(output,/-extension_picky\n0/);assert.match(output,/-protocol_whitelist\nhttp,https,tcp,tls,crypto,data/);assert.match(output,/Referer: https:\/\/example.com\//);
  }finally{process.env.PATH=old;fs.rmSync(dir,{recursive:true,force:true});}
});

test('published build requires fresh report and empty output needs explicit permission',()=>{
 const {build}=require('../scripts/build-addon'),fs=require('node:fs'),path=require('node:path');const out=path.join(process.cwd(),'build','addon');
 const src=source('TRT1.tr','https://example.com/a.m3u8');
 assert.throws(()=>build(channels,[src],out,null),/rapor/);
 assert.throws(()=>build(channels,[src],out,[]),/önceki çıktı korunuyor/);
 const summary=build(channels,[src],out,[],{allowEmpty:true});assert.equal(summary.sources,0);
 const result=JSON.parse(fs.readFileSync(path.join(out,'stream/tv/tv:TRT1.tr.json'),'utf8'));assert.deepEqual(result.streams,[]);
 build(channels,[src],out,[{...src,status:'decoded-video'}]);
 const ok=JSON.parse(fs.readFileSync(path.join(out,'stream/tv/tv:TRT1.tr.json'),'utf8'));assert.equal(ok.streams.length,1);assert.match(ok.streams[0].title,/video karesi testli/);
});

test('direct probe report handles duplicate results conservatively',()=>{
  const {loadProbeReport}=require('../scripts/build-addon');const now=Date.parse('2026-11-30T12:00:00Z'),s=source('TRT1.tr','https://example.com/a.m3u8');
  const report={observedAt:'2026-11-30T11:59:00Z',results:[{...s,status:'decoded-video',observedAt:'2026-11-30T11:58:00Z'},{...s,status:'inconclusive',observedAt:'2026-11-30T11:58:00Z'}]};
  const results=loadProbeReport(report,now);assert.equal(results.length,1);assert.equal(results[0].status,'inconclusive');
});

test('probe diagnostics classify errors without preserving stderr or credentials',async()=>{
 const {classifyError,probeWithRetry}=require('../scripts/probe-streams');
 assert.equal(classifyError('TLS error: End of file at secret-url'),'connection-or-io');
 assert.equal(classifyError('Option extension_picky not found'),'unsupported-option');
 assert.equal(classifyError('error',true),'timeout');
 let n=0;const result=await probeWithRetry(source('TRT1.tr','https://example.com/a.m3u8'),async()=>({status:'inconclusive',reason:++n===1?'connection-or-io':'unsupported-option'}));
 assert.deepEqual(result.attemptDetails,[{status:'inconclusive',reason:'connection-or-io'},{status:'inconclusive',reason:'unsupported-option'}]);
});

test('Alemdar S Sport feed is not assigned to distinct S Sport Plus channels',()=>{
 const sources=require('../data/sports-candidates.json').sources;
 const mismatch=sources.filter(s=>s.provider==='AlemdarSport' && /^ssportplus(?:\d+)?\.tr$/i.test(s.channelId) && new URL(s.url).pathname.includes('/ssport1/'));
 assert.deepEqual(mismatch,[]);
});
