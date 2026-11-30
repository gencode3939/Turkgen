#!/usr/bin/env node
// A single bounded GET per distinct HLS playlist. Never follow redirects or fetch media segments.
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const dns = require('node:dns');
const http = require('node:http');
const https = require('node:https');
const {safeWebUrl} = require('./build-addon');

function publicIPv4(host) {
  if (net.isIP(host) !== 4) return false;
  const [a,b] = host.split('.').map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19)));
}
function allowed(url) {
  if (!safeWebUrl(url)) return false;
  const parsed = new URL(url);
  // A proxy with a nested site URL could fetch a page on our behalf.
  if ([...parsed.searchParams.values()].some(value => /https?:\/\//i.test(value))) return false;
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return false;
  return net.isIP(host) ? publicIPv4(host) : true;
}
function hlsUrl(url) {
  return allowed(url) && /\.m3u8$/i.test(new URL(url).pathname);
}
function validHls(prefix) {
  const text = String(prefix || '').replace(/^\uFEFF/, '').trimStart();
  return text.startsWith('#EXTM3U') && /#EXT(?:INF:|-X-STREAM-INF:|-X-TARGETDURATION:)/.test(text);
}
function safePlaylistGet(url, timeout) {
  if (!hlsUrl(url)) return Promise.reject(new Error('Not an allowed HLS URL'));
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const options = {method:'GET', agent:false, signal:AbortSignal.timeout(timeout),
      headers:{'User-Agent':'Mozilla/5.0', 'Accept':'application/vnd.apple.mpegurl, application/x-mpegURL, */*'},
      lookup: (hostname, options, callback) => {
        dns.lookup(hostname, {all:true, family:4}, (err, addresses) => {
          if (err) return callback(err);
          if (!addresses.length || addresses.some(a => !publicIPv4(a.address))) return callback(new Error('Non-public destination'));
          callback(null, addresses[0].address, 4);
        });
      }};
    const request = (parsed.protocol === 'https:' ? https : http).request(parsed, options, response => {
      const status = response.statusCode;
      if (status < 200 || status >= 300) { response.destroy(); resolve({status, prefix:''}); return; }
      let prefix = '', settled = false;
      const finish = () => { if (!settled) { settled = true; response.destroy(); resolve({status, prefix}); } };
      response.on('data', chunk => {
        prefix += chunk.toString('utf8');
        if (validHls(prefix) || prefix.length >= 32768) finish();
      });
      response.on('end', finish); response.on('error', err => { if (!settled) { settled = true; reject(err); } });
    });
    request.on('error', reject); request.end();
  });
}
async function check(out, {getImpl = safePlaylistGet, concurrency = 12, timeout = 7000} = {}) {
  const catalog = JSON.parse(fs.readFileSync(path.join(out,'catalog/tv/tum_kanallar.json'), 'utf8')).metas;
  const channels = [], urls = new Set();
  for (const c of catalog) {
    const file = path.join(out, 'stream/tv', c.id + '.json');
    const entries = JSON.parse(fs.readFileSync(file, 'utf8')).streams;
    const channelUrls = [...new Set(entries.map(s => s.url).filter(Boolean))];
    channelUrls.filter(hlsUrl).forEach(u => urls.add(u));
    channels.push({id: c.id, name: c.name, urls: channelUrls});
  }
  const queue = [...urls], results = new Map(); let next = 0;
  async function worker() {
    while (next < queue.length) {
      const url = queue[next++];
      try {
        const response = await getImpl(url, timeout);
        results.set(url, {status:response.status, outcome: response.status >= 200 && response.status < 300 && validHls(response.prefix) ? 'hls_ok' : 'inconclusive'});
      } catch { results.set(url, {status:null, outcome:'inconclusive'}); }
    }
  }
  await Promise.all(Array.from({length: Math.max(1, concurrency)}, worker));
  const rows = channels.map(c => ({id:c.id, name:c.name, candidates:c.urls.length,
    hls_ok:c.urls.filter(u => results.get(u)?.outcome === 'hls_ok').length,
    inconclusive:c.urls.filter(u => results.get(u)?.outcome === 'inconclusive').length,
    skipped:c.urls.filter(u => !results.has(u)).length}));
  const report = {checkedAt:new Date().toISOString(), method:'GET', requests:queue.length,
    disclaimer:'Her benzersiz .m3u8 adresine en fazla bir GET isteği. HLS playlist yanıtı gerçek oynatım kanıtı değildir; yönlendirmeler ve hatalar belirsizdir.', channels:rows};
  fs.writeFileSync(path.join(out,'kontrol-raporu.json'), JSON.stringify(report, null, 2));
  return report;
}
if (require.main === module) {
  check(process.env.ADDON_OUT || 'build/addon').then(report => {
    console.log(`${report.channels.length} kanal, ${report.requests} benzersiz adres kontrol edildi; HLS playlist yanıtı oynatılabilirlik kanıtı değildir.`);
  }).catch(e => { console.error(e); process.exitCode = 1; });
}
module.exports = {allowed, publicIPv4, hlsUrl, validHls, check};
