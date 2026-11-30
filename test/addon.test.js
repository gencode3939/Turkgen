const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {parsePlaylist, safeWebUrl, streams, build} = require('../scripts/build-addon');
const playlist = 'vendor/anthology-live/providers/M3U/Liste/canli.m3u';

test('vendored playlist retains all channels and both primary and backup streams', () => {
  const channels = parsePlaylist(fs.readFileSync(playlist, 'utf8'));
  assert.equal(channels.length, 388);
  assert.equal(new Set(channels.map(c => c.id)).size, 388);
  const trt = channels.find(c => c.id === 'tv:TRT1.tr');
  assert.equal(trt.name, 'TRT 1 HD');
  assert.ok(trt.urls.length >= 2);
});
test('playlist rejects unsafe and duplicate ids', () => {
  assert.throws(() => parsePlaylist('#EXTINF:-1 tvg-id="../x",X\nhttps://example.org/x'));
  assert.throws(() => parsePlaylist('#EXTINF:-1 tvg-id="x",X\nhttps://example.org/x\n#EXTINF:-1 tvg-id="x",X\nhttps://example.org/x'));
  assert.equal(safeWebUrl('https://user:pass@example.org'), false);
  assert.equal(safeWebUrl('javascript:alert(1)'), false);
});
test('merges and deduplicates upstream streams and skips unresolved placeholders', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'turkgen-source-'));
  try {
    const dir = path.join(root, 'stremio/stream/tv'); fs.mkdirSync(dir, {recursive: true});
    fs.writeFileSync(path.join(dir, 'tv:A.tr.json'), JSON.stringify({streams:[{url:'https://example.org/a.m3u8'}, {url:'https://example.org/b.m3u8',headers:{Referer:'https://example.org'}}]}));
    const result = streams({id:'tv:A.tr', name:'A', urls:['https://example.org/a.m3u8', 'https://kool.ws/live/play/a']},root);
    assert.equal(result.length,2);
    assert.equal(result[1].behaviorHints.proxyHeaders.request.Referer,'https://example.org');
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});
test('builds catalog and playable-resource paths without a server', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'turkgen-addon-'));
  try {
    const out = path.join(root,'addon');
    assert.equal(build({playlist,out}).channels, 388);
    const read = name => JSON.parse(fs.readFileSync(path.join(out,name),'utf8'));
    const manifest = read('manifest.json');
    assert.deepEqual(manifest.resources,['catalog','meta','stream']);
    assert.equal(read('catalog/tv/tum_kanallar.json').metas.length,388);
    assert.equal(read('meta/channel/tv:TRT1.tr.json').meta.id,'tv:TRT1.tr');
    assert.ok(read('stream/tv/tv%3ATRT1.tr.json').streams.length >= 2);
    assert.ok(Array.isArray(read('stream/series/tv:TRT1.tr.json').streams));
    fs.writeFileSync(path.join(out,'old.json'),'stale'); build({playlist,out});
    assert.equal(fs.existsSync(path.join(out,'old.json')),false);
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});
test('checks each HLS source once without redirects or segment downloads', async () => {
  const {check, allowed, validHls} = require('../scripts/check-streams');
  assert.equal(validHls('<html>Not a playlist</html>'),false);
  assert.equal(validHls('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1'),true);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'turkgen-check-'));
  try {
    const write = (name, value) => { const f = path.join(root,name); fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify(value)); };
    write('catalog/tv/tum_kanallar.json',{metas:[{id:'tv:A',name:'A'},{id:'tv:B',name:'B'}]});
    write('stream/tv/tv:A.json',{streams:[{url:'https://example.org/live.m3u8'},{url:'http://127.0.0.1/internal'}]});
    write('stream/tv/tv:B.json',{streams:[{url:'https://example.org/live.m3u8'},{url:'https://example.org/redirect.m3u8'}]});
    const calls = [];
    const report = await check(root,{getImpl:async (u,timeout)=>{calls.push({u,timeout});return u.includes('redirect') ? {status:302,prefix:''} : {status:200,prefix:'#EXTM3U\n#EXT-X-TARGETDURATION:10'};}});
    assert.equal(calls.length,2); assert.equal(report.requests,2);
    assert.ok(calls.every(x=>x.timeout === 7000));
    assert.equal(report.channels[0].hls_ok,1); assert.equal(report.channels[0].skipped,1);
    assert.equal(report.channels[1].hls_ok,1); assert.equal(report.channels[1].inconclusive,1);
    assert.equal(allowed('http://169.254.169.254/metadata'),false);
    assert.equal(allowed('http://192.168.1.1/'),false);
    assert.equal(allowed('https://proxy.example/?url=https%3A%2F%2Fexample.org%2Fpage'),false);
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
test('browser candidates require advancing video and a single distinct URL', () => {
  const {pickCandidate,saveCapture,args} = require('../scripts/capture-stream');
  const url='https://example.org/live.m3u8';
  assert.equal(pickCandidate([url],false),null);
  assert.equal(pickCandidate([url,url],true),url);
  assert.equal(pickCandidate(['http://127.0.0.1/test.m3u8'],true),null);
  assert.equal(pickCandidate([url,'https://example.org/other.m3u8'],true),null);
  assert.throws(()=>args(['--id','tv:A']));
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'turkgen-capture-'));
  try {
    const file=path.join(root,'captured.json'); saveCapture(file,'tv:A',url);
    const saved=JSON.parse(fs.readFileSync(file)); assert.equal(saved['tv:A'].url,url);
    const out=streams({id:'tv:A',name:'A',urls:[url]},null,saved);
    assert.equal(out.length,1); assert.equal(out[0].url,url);
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
test('site observations expire and never override a newer upstream site', () => {
  const {applySiteObservations} = require('../scripts/build-addon');
  const updates = {site:{previous:'https://old.example',observed:'https://new.example/',observedAt:'2026-11-30T00:00:00Z',expiresAt:'2026-12-07T00:00:00Z'}};
  const now = Date.parse('2026-12-01T00:00:00Z');
  assert.equal(applySiteObservations({site:'https://old.example/'},updates,now).sources.site,'https://new.example/');
  assert.equal(applySiteObservations({site:'https://upstream.example'},updates,now).sources.site,'https://upstream.example');
  assert.equal(applySiteObservations({site:'https://old.example'},updates,Date.parse('2026-12-08T00:00:00Z')).sources.site,'https://old.example');
});
test('Kool resolves matched channels without sending cookies or following redirects', async () => {
  const {buildMapping,chooseVariants,cleanHeaders,refresh} = require('../scripts/refresh-kool');
  const channels=[{id:'tv:TRT1.tr',name:'TRT 1',urls:['https://kool.ws/live/play/123']},{id:'tv:B.tr',name:'B',urls:[]}];
  const catalog={channels:[{key:'trt1',tvg_id:'trt1.tr',variants:[{koolId:'123',pool:'kool1',quality:720},{koolId:'456',pool:'kool1',quality:1080}]}]};
  assert.equal(buildMapping(channels,catalog)[0].kool.key,'trt1');
  assert.equal(chooseVariants(catalog.channels[0])[0].koolId,'456');
  assert.deepEqual(cleanHeaders({Cookie:'secret',Authorization:'secret',Referer:'https://kool.ws/?secret=abc'}), {'User-Agent':'Mozilla/5.0',Referer:'https://kool.ws/'});
  let calls=0;
  const result=await refresh(channels,catalog,{concurrency:2,fetchImpl:async (url,opts)=>{
    calls++; assert.equal(new URL(url).hostname,'kool.ws'); assert.equal(opts.redirect,'error');
    return {ok:true,text:async()=>JSON.stringify({url:'https://media.example/live.m3u8',headers:{Cookie:'secret',Referer:'https://kool.ws/'}})};
  }});
  assert.equal(calls,1); assert.equal(result.mappedChannels,1); assert.equal(result.resolved,1);
  assert.equal(result.streams['tv:TRT1.tr'][0].url,'https://media.example/live.m3u8');
  assert.equal(result.streams['tv:TRT1.tr'][0].headers.Cookie,undefined);
  const direct=streams(channels[0],null,null,result.streams);
  assert.equal(direct.length,1); assert.equal(direct[0].name,'Kool');
});
test('Kool mapping rejects ambiguous identities and unsafe response URLs', async () => {
  const {buildMapping,resolveVariant} = require('../scripts/refresh-kool');
  const ch=[{id:'tv:Same.tr',name:'Same',urls:[]}];
  const k={channels:[{key:'a',tvg_id:'same.tr',variants:[]},{key:'b',tvg_id:'same.tr',variants:[]}]};
  assert.equal(buildMapping(ch,k)[0].kool,null);
  const result=await resolveVariant({koolId:'123',pool:'kool1'},async()=>({ok:true,text:async()=>'{"url":"http://127.0.0.1/index.m3u8"}'}));
  assert.equal(result,null);
});
test('live Kool Turkey catalog adds new safe channels and resolves their variants', async () => {
  const {refresh,augmentFromLive} = require('../scripts/refresh-kool');
  const ch=[{id:'tv:TRT1.tr',name:'TRT 1',urls:['https://kool.ws/live/play/123']}];
  const catalog={channels:[{key:'trt1',tvg_id:'trt1.tr',variants:[{koolId:'123',pool:'kool1',quality:720}]}]};
  const items=[
    {id:'123',name:'TRT 1 (1)',type:'live',url:'https://kool.ws/live/play/123',tags:['Turkey'],ids:{tvg:'TRT1.tr'}},
    {id:'444',name:'Yeni Kanal HD (1)',type:'live',url:'https://kool.ws/live/play/444',tags:['Turkey'],ids:{tvg:'new.tr'},images:{logo:'/live2/logo/444.png'}},
    {id:'445',name:'Yeni Kanal HD (6)',type:'live',url:'https://kool.ws/live/play/445',tags:['Turkey'],ids:{tvg:'new.tr'}},
    {id:'999',name:'Other',type:'live',url:'https://kool.ws/live/play/999',tags:['USA'],ids:{tvg:'other.us'}},
    {id:'888',name:'Unsafe',type:'live',url:'https://evil.example/live/play/888',tags:['Turkey'],ids:{tvg:'evil.tr'}}
  ];
  const augmented=augmentFromLive(ch,catalog,items); assert.equal(augmented.extras.length,1);
  assert.equal(augmented.extras[0].logo,'https://kool.ws/live2/logo/444.png');
  const result=await refresh(ch,catalog,{liveItems:items,fetchImpl:async()=>({ok:true,text:async()=>'{"url":"https://media.example/index.m3u8"}'})});
  assert.equal(result.catalogSource,'kool'); assert.equal(result.extraChannels.length,1); assert.equal(result.resolved,3);
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'turkgen-kool-'));
  try {
    build({playlist,out:root,extraChannels:result.extraChannels,koolStreams:result.streams,koolReport:result});
    const read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
    assert.equal(read('catalog/tv/tum_kanallar.json').metas.length,389);
    const id=result.extraChannels[0].id;
    assert.equal(read(`meta/tv/${id}.json`).meta.name,'Yeni Kanal HD (1)');
    assert.ok(read(`stream/tv/${id}.json`).streams.length);
    assert.equal(read('kool-raporu.json').catalogSource,'kool');
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
test('Kool tries a fallback variant when the first resolver request fails', async () => {
  const {refresh} = require('../scripts/refresh-kool');
  const channels=[{id:'tv:A.tr',name:'A',urls:[]}];
  const catalog={channels:[{key:'a',tvg_id:'a.tr',variants:[{koolId:'1',pool:'kool1',quality:1080},{koolId:'2',pool:'kool1',quality:720}]}]};
  let calls=0;
  const result=await refresh(channels,catalog,{fetchImpl:async()=>{calls++;return calls===1 ? {ok:false} : {ok:true,text:async()=>'{"url":"https://example.org/a.m3u8"}'};}});
  assert.equal(calls,2); assert.equal(result.attempted,2); assert.equal(result.resolved,1);
});
test('old Kool resolver output is not loaded into a new build', () => {
  const {freshKoolData}=require('../scripts/build-addon');
  const now=Date.parse('2026-11-30T12:00:00Z');
  assert.ok(freshKoolData({generatedAt:'2026-11-30T11:00:00Z'},now));
  assert.equal(freshKoolData({generatedAt:'2026-11-30T05:00:00Z'},now),null);
  assert.equal(freshKoolData({generatedAt:'not-a-date'},now),null);
});
test('Kool catalog includes channels with existing upstream Kool streams', () => {
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'turkgen-kool-static-'));
  try {
    const upstream=path.join(tmp,'upstream'), streamDir=path.join(upstream,'stremio/stream/tv');
    fs.mkdirSync(streamDir,{recursive:true});
    fs.writeFileSync(path.join(streamDir,'tv:TRT1.tr.json'),JSON.stringify({streams:[{name:'Kool S1',url:'https://example.org/kool.m3u8'}]}));
    const out=path.join(tmp,'addon'); build({playlist,out,upstream});
    const catalog=JSON.parse(fs.readFileSync(path.join(out,'catalog/tv/kool_turkiye.json'),'utf8'));
    assert.ok(catalog.metas.some(m=>m.id==='tv:TRT1.tr'));
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
});
