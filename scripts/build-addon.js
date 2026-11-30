#!/usr/bin/env node
// SeyirTURK uses iptv-org's Turkish-language playlist. Build a static, partial addon.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function attribute(s, key) {
  return s.match(new RegExp('(?:^|\\s)' + key + '="([^"]*)"', 'i'))?.[1] || '';
}
function safeUrl(s) {
  try {
    const u = new URL(s);
    return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password &&
      ![...u.searchParams.keys()].some(k => /token|password|passwd|auth|secret|api.?key|username/i.test(k));
  } catch { return false; }
}
function parsePlaylist(text) {
  if (!text.trimStart().startsWith('#EXTM3U')) throw Error('Geçersiz M3U listesi');
  const channels = new Map();
  let pending = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('#EXTINF:')) {
      const id = attribute(line, 'tvg-id').replace(/@[^@]*$/, '');
      const name = line.slice(line.lastIndexOf(',') + 1).trim().replace(/\s*\(\d+p\)/gi, '').replace(/\s*\[Not 24\/7\]/gi, '').trim();
      pending = /^[a-z0-9_.-]+\.tr$/i.test(id) && name ? {id, name, logo: attribute(line, 'tvg-logo'), group: attribute(line, 'group-title')} : null;
    } else if (line && !line.startsWith('#')) {
      if (pending && safeUrl(line) && /\.m3u8(?:\?|$)/i.test(line)) {
        const key = pending.id.toLowerCase();
        if (!channels.has(key)) channels.set(key, {...pending, urls: [], providers: []});
        const ch = channels.get(key);
        if (!ch.urls.includes(line)) { ch.urls.push(line); ch.providers.push('SeyirTURK'); }
      }
      pending = null;
    }
  }
  return [...channels.values()];
}
// NetTV's list includes foreign and non-live groups. Only attach exact, unique name
// matches to channels already identified as Turkish by SeyirTURK's list.
function mergeNetTv(channels, text) {
  if (!text.trimStart().startsWith('#EXTM3U')) throw Error('Geçersiz NetTV listesi');
  const norm = s => s.toLocaleLowerCase('tr-TR').normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');
  const names = new Map();
  for (const c of channels) { const k = norm(c.name); if (!names.has(k)) names.set(k, []); names.get(k).push(c); }
  const groups = new Set(['ULUSAL','BELGESEL','HABER','SİNEMA','SPOR','DİNİ','MÜZİK','ÇOCUK']);
  let pending = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('#EXTINF:')) pending = groups.has(attribute(line,'group-title')) ? line.slice(line.lastIndexOf(',')+1).trim() : null;
    else if (line && !line.startsWith('#')) {
      const matches = pending && names.get(norm(pending));
      if (matches?.length === 1 && safeUrl(line) && /\.m3u8(?:\?|$)/i.test(line) && !matches[0].urls.includes(line)) {
        matches[0].urls.push(line); matches[0].providers.push('NetTV');
      }
      pending = null;
    }
  }
}
function write(root, relative, object) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, JSON.stringify(object));
}
function excludeObservedFailures(channels, exclusions, now = Date.now()) {
  const excluded = new Set((Array.isArray(exclusions) ? exclusions : []).filter(e => {
    const observed = Date.parse(e.observedAt), expires = Date.parse(e.expiresAt);
    return safeUrl(e.url) && Number.isFinite(observed) && Number.isFinite(expires) && observed <= now && expires > now && expires - observed <= 24 * 60 * 60 * 1000;
  }).map(e => e.url));
  for (const c of channels) {
    const kept = c.urls.map((url, i) => [url, c.providers[i]]).filter(([url]) => !excluded.has(url));
    c.urls = kept.map(([url]) => url); c.providers = kept.map(([, provider]) => provider);
  }
  return channels.filter(c => c.urls.length);
}
function build(text, out, netTvText, exclusions = []) {
  let channels = parsePlaylist(text);
  if (netTvText) mergeNetTv(channels, netTvText);
  channels = excludeObservedFailures(channels, exclusions);
  if (!channels.length) throw Error('Türkiye için uygun yayın adayı yok; çıktı değiştirilmedi.');
  const target = path.resolve(out);
  const project = path.resolve(__dirname, '..');
  if (![path.join(project,'addon'), path.join(project,'build','addon')].includes(target)) throw Error('Güvenli olmayan çıktı yolu');
  const temp = target + '.tmp';
  fs.rmSync(temp, {recursive:true, force:true});
  const metas = [];
  for (const ch of channels) {
    const id = 'tv:turkmen_' + crypto.createHash('sha256').update(ch.id.toLowerCase()).digest('hex').slice(0,16);
    const meta = {id, type:'tv', name:ch.name, description:'SeyirTURK listesi • Yayın adayı', videos:[{id,title:ch.name}]};
    if (safeUrl(ch.logo)) meta.poster = ch.logo;
    metas.push(meta);
    const streams = ch.urls.map((url, i) => ({name:'Türkmen TV', title:`S${i+1} • ${ch.providers[i]}`, url, behaviorHints:{isLive:true}}));
    for (const type of ['tv','channel','series']) for (const filename of new Set([id, encodeURIComponent(id)])) {
      write(temp, `meta/${type}/${filename}.json`, {meta});
      write(temp, `stream/${type}/${filename}.json`, {streams});
    }
  }
  write(temp,'manifest.json',{id:'community.turkgen.canlitv',version:'2.0.0',name:'Türkmen TV',description:'TürkSinema kaynaklı Türkiye canlı yayın adayları; erişim doğrulanmamıştır.',resources:['catalog','meta','stream'],types:['tv'],idPrefixes:['tv:turkmen_'],catalogs:[{type:'tv',id:'turkmen_tv',name:'Türkmen TV',extra:[{name:'skip',isRequired:false}]}]});
  for (let skip = 0; skip < metas.length; skip += 100) {
    write(temp,`catalog/tv/turkmen_tv/skip=${skip}.json`,{metas:metas.slice(skip,skip+100)});
  }
  write(temp,'catalog/tv/turkmen_tv.json',{metas:metas.slice(0,100)});
  write(temp,'kaynak-raporu.json',{generatedAt:new Date().toISOString(),provider:'TürkSinema / SeyirTURK ve NetTV',playlist:'https://iptv-org.github.io/iptv/languages/tur.m3u',channels:channels.length,streams:channels.reduce((n,c)=>n+c.urls.length,0),verifiedPlayback:false,note:'Yayın adresleri adaydır; video oynatma, yetki ve güncel erişim doğrulanmamıştır. Diğer TürkSinema sağlayıcıları henüz aktarılmamıştır.'});
  fs.rmSync(target,{recursive:true,force:true});
  fs.renameSync(temp,target);
  return {channels:channels.length,streams:channels.reduce((n,c)=>n+c.urls.length,0)};
}
if (require.main === module) {
  try {const p=process.env.PLAYLIST || 'build/tur.m3u';const net = process.env.NETTV_PLAYLIST || 'build/nettv.m3u';const r=build(fs.readFileSync(p,'utf8'),process.env.ADDON_OUT || 'build/addon',fs.existsSync(net) ? fs.readFileSync(net,'utf8') : null, JSON.parse(fs.readFileSync(path.join(__dirname,'../data/temporarily-excluded.json'),'utf8'))); console.log(`${r.channels} kanal, ${r.streams} doğrulanmamış yayın adayı`);} catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={attribute,safeUrl,parsePlaylist,mergeNetTv,excludeObservedFailures,build};
