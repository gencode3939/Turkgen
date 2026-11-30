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
