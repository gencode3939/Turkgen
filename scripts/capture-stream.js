#!/usr/bin/env node
/** Optional, local browser-assisted capture. Never sends cookies or credentials to the addon. */
const fs = require('node:fs');
const path = require('node:path');
const {parsePlaylist} = require('./build-addon');
const {allowed} = require('./check-streams');

function pickCandidate(urls, videoAdvanced) {
  const candidates = [...new Set(urls.filter(allowed))];
  // Avoid guessing which playlist belongs to the player when several were loaded.
  return videoAdvanced && candidates.length === 1 ? candidates[0] : null;
}
function saveCapture(file, id, url) {
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  if (!data || Array.isArray(data) || typeof data !== 'object') throw Error('Kayıt dosyası geçersiz');
  data[id] = {url, capturedAt: new Date().toISOString()};
  fs.mkdirSync(path.dirname(file), {recursive:true});
  const temp = file + '.tmp'; fs.writeFileSync(temp, JSON.stringify(data, null, 2), {mode:0o600});
  fs.renameSync(temp,file);
}
async function inspect({pageUrl, channelId, filterFile, output, timeout = 15000}) {
  const {chromium} = require('playwright');
  const {PlaywrightBlocker} = require('@ghostery/adblocker-playwright');
  if (!allowed(pageUrl)) throw Error('Geçerli bir HTTP(S) sayfa adresi girin');
  const channels = parsePlaylist(fs.readFileSync('vendor/anthology-live/providers/M3U/Liste/canli.m3u','utf8'));
  if (!channels.some(c => c.id === channelId)) throw Error('Kanal kimliği listede bulunamadı');
  if (!fs.existsSync(filterFile)) throw Error('Reklam filtre dosyası bulunamadı: ' + filterFile);
  const filters = fs.readFileSync(filterFile,'utf8');
  if (!filters.trim()) throw Error('Reklam filtre dosyası boş');
  const blocker = PlaywrightBlocker.parse(filters);
  const launchOptions = {headless:true};
  if (process.env.CHROMIUM_EXECUTABLE_PATH) launchOptions.executablePath = process.env.CHROMIUM_EXECUTABLE_PATH;
  const browser = await chromium.launch(launchOptions);
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await blocker.enableBlockingInPage(page);
    const checks = [], matches = [];
    page.on('response', response => {
      if (!/\.m3u8(?:[?#]|$)/i.test(response.url()) || !response.ok()) return;
      if (Number(response.headers()['content-length'] || 0) > 2_000_000) return;
      checks.push(response.text().then(body => {
        if (body.length <= 2_000_000 && body.trimStart().startsWith('#EXTM3U')) matches.push(response.url());
      }).catch(() => {}));
    });
    await page.goto(pageUrl, {waitUntil:'domcontentloaded', timeout});
    // Only attempt the site's existing player; do not enter logins or bypass DRM.
    let advanced = false;
    const end = Date.now() + timeout, seen = new Map();
    while (Date.now() < end && !advanced) {
      for (const frame of page.frames()) {
        try {
          const values = await frame.evaluate(() => [...document.querySelectorAll('video')].map(v => { if (v.paused) { v.muted = true; v.play().catch(() => {}); } return {time:v.currentTime, playing:!v.paused && v.readyState >= 2}; }));
          for (let i=0; i<values.length; i++) {
            const key = frame.url() + '#' + i, previous = seen.get(key);
            if (previous !== undefined && values[i].playing && values[i].time > previous + 0.5) advanced = true;
            if (previous === undefined) seen.set(key, values[i].time);
          }
        } catch {}
      }
      if (!advanced) await page.waitForTimeout(1000);
    }
    await Promise.race([Promise.all(checks), new Promise(resolve => setTimeout(resolve, 2000))]);
    const url = pickCandidate(matches, advanced);
    if (!url) return {saved:false, advanced, count:new Set(matches).size};
    saveCapture(output, channelId, url);
    return {saved:true, advanced, count:1};
  } finally { await browser.close(); }
}
function args(argv) {
  const result = {};
  for (let i=0; i<argv.length; i++) {
    if (!['--id','--url','--filters','--out'].includes(argv[i]) || !argv[i+1]) throw Error('Kullanım: npm run capture -- --id tv:TRT1.tr --url https://site/... --filters /path/easylist.txt');
    result[argv[i].slice(2)] = argv[++i];
  }
  if (!result.id || !result.url || !result.filters) throw Error('Kullanım: npm run capture -- --id tv:TRT1.tr --url https://site/... --filters /path/easylist.txt');
  return result;
}
if (require.main === module) {
  Promise.resolve().then(() => {
    const a = args(process.argv.slice(2));
    return inspect({channelId:a.id, pageUrl:a.url, filterFile:a.filters, output:a.out || 'build/captured-streams.json'});
  }).then(result => {
    if (!result.saved) {console.error(`Kayıt yapılmadı: video ilerledi=${result.advanced}, HLS adayı=${result.count}.`); process.exitCode=1;}
    else console.log('Tek HLS adayı kaydedildi. Nuvio oynatımı ve yayın yetkisi ayrıca doğrulanmalıdır.');
  }).catch(e => { console.error('Tarayıcı kontrolü başarısız: ' + e.message.split('\n')[0]); process.exitCode=1; });
}
module.exports = {pickCandidate, saveCapture, args};
