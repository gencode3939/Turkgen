#!/usr/bin/env node
/* Build a static Stremio-compatible addon from Anthology's live-TV data.
 * Upstream snapshot and licenses: vendor/anthology-live/README.md.
 */
const fs = require('node:fs');
const path = require('node:path');

function attr(line, key) {
  const match = line.match(new RegExp('(?:^|\\s)' + key + '="([^"]*)"', 'i'));
  return match ? match[1] : '';
}
function parsePlaylist(text) {
  const lines = text.split(/\r?\n/), channels = [], ids = new Set();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('#EXTINF:')) continue;
    const id = attr(line, 'tvg-id') || attr(line, 'tvg-name');
    if (!/^[\w.-]+$/.test(id)) throw new Error('Invalid or missing channel id: ' + id);
    if (ids.has(id)) throw new Error('Duplicate channel id: ' + id);
    ids.add(id);
    const name = line.slice(line.lastIndexOf(',') + 1).trim();
    if (!name) throw new Error('Missing channel name for ' + id);
    let url = '';
    for (let j = i + 1; j < lines.length; j++) {
      const next = lines[j].trim();
      if (next.startsWith('#EXTINF:')) break;
      if (/^https?:\/\//i.test(next)) { url = next; break; }
    }
    const backups = [attr(line, 'tvg-backup'), attr(line, 'tvg-backup2')].flatMap(x => x.split('|')).filter(Boolean);
    channels.push({ id: 'tv:' + id, name, logo: attr(line, 'tvg-logo'), group: attr(line, 'group-title'), urls: [url, ...backups].filter(Boolean) });
  }
  return channels;
}
function safeWebUrl(value) {
  try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol) && !!u.hostname && !u.username && !u.password; }
  catch { return false; }
}
function write(root, relative, value) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value));
}
function meta(ch) {
  return { id: ch.id, type: 'tv', name: ch.name, poster: ch.logo, background: ch.logo,
    description: ch.group + ' • ' + ch.name + ' Canlı', genres: [ch.group], videos: [{id: ch.id, title: ch.name}] };
}
function streams(ch, upstream, captured, koolStreams) {
  const result = [], seen = new Set();
  function append(s) {
    if (!s || !safeWebUrl(s.url) || seen.has(s.url)) return;
    // Anthology resolves these placeholders dynamically; they are not media URLs themselves.
    if (/kool\.ws\/live\/play\/|anthology-live[^/]*\/live\//i.test(s.url)) return;
    seen.add(s.url); result.push(s);
  }
  if (captured && captured[ch.id] && safeWebUrl(captured[ch.id].url)) {
    append({name: 'Turkgen Canlı TV', title: ch.name + ' • Tarayıcı adayı', url: captured[ch.id].url, behaviorHints: {isLive: true}});
  }
  for (const [index, url] of ch.urls.entries()) {
    const headers = {'User-Agent': 'Mozilla/5.0', 'Accept': '*/*'};
    append({ name: 'Turkgen Canlı TV', title: ch.name + (index ? ' • Yedek ' + index : ' • Canlı'), url, headers,
      behaviorHints: {isLive: true, proxyHeaders: {request: headers}} });
  }
  if (koolStreams && Array.isArray(koolStreams[ch.id])) koolStreams[ch.id].forEach(append);
  const candidateFiles = [];
  if (upstream) candidateFiles.push(path.join(upstream, 'stremio', 'stream', 'tv', ch.id + '.json'));
  for (const file of candidateFiles) {
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!Array.isArray(parsed.streams)) throw new Error('Invalid upstream stream list: ' + file);
      parsed.streams.forEach(s => {
        if (s && s.headers && typeof s.headers === 'object') {
          s = {...s, behaviorHints: {...s.behaviorHints, proxyHeaders: {...(s.behaviorHints || {}).proxyHeaders, request: s.headers}}};
        }
        append(s);
      });
    }
  }
  return result;
}
function freshKoolData(data, now = Date.now()) {
  const time = Date.parse(data && data.generatedAt || '');
  return Number.isFinite(time) && time <= now + 30000 && now - time <= 6 * 60 * 60 * 1000 ? data : null;
}
function applySiteObservations(sources, updates, now = Date.now()) {
  const result = {...sources}, used = {};
  for (const [key, entry] of Object.entries(updates || {})) {
    if (!entry || !safeWebUrl(entry.previous) || !safeWebUrl(entry.observed) || !safeWebUrl(result[key])) continue;
    const observed = Date.parse(entry.observedAt), expires = Date.parse(entry.expiresAt);
    if (!Number.isFinite(observed) || !Number.isFinite(expires) || observed > now || expires <= now || expires - observed > 7 * 24 * 60 * 60 * 1000) continue;
    if (new URL(result[key]).origin !== new URL(entry.previous).origin) continue;
    result[key] = entry.observed;
    used[key] = {observedAt:entry.observedAt, expiresAt:entry.expiresAt, previous:entry.previous};
  }
  return {sources:result, observations:used};
}
const categories = [
  ['tum_kanallar', '📺 Tüm Kanallar', () => true],
  ['ulusal', '🇹🇷 Ulusal', c => /ULUSAL/i.test(c.group)],
  ['spor', '⚽ Spor', c => /SPOR/i.test(c.group)],
  ['haber', '📰 Haber', c => /HABER/i.test(c.group)],
  ['belgesel_cocuk', '🦁 Belgesel ve Çocuk', c => /BELGESEL/i.test(c.group)],
  ['sinema', '🎬 Sinema', c => /SİNEMA|SINEMA/i.test(c.group)],
  ['muzik', '🎵 Müzik ve Eğlence', c => /MÜZİK|MUZIK/i.test(c.group)],
  ['yerel_diger', '📍 Yerel ve Diğer', c => /YEREL|DİĞER|DIGER/i.test(c.group)],
  ['kool_turkiye', '📡 Kool Türkiye', (c,kool,entries) => c.group === '🇹🇷 KOOL TV' || !!(kool && Array.isArray(kool[c.id]) && kool[c.id].length) || (entries || []).some(s => /kool/i.test(String(s.name || '') + ' ' + String(s.title || '')))]
];
function build({playlist, out, upstream, captured, koolStreams, extraChannels, koolReport}) {
  const channels = parsePlaylist(fs.readFileSync(playlist, 'utf8'));
  if (channels.length < 100) throw new Error('Playlist appears incomplete (' + channels.length + ' channels); refusing to publish.');
  const existing = new Set(channels.map(c => c.id));
  for (const c of Array.isArray(extraChannels) ? extraChannels : []) {
    if (!c || !/^tv:kool_[0-9a-f]{16}$/.test(c.id) || existing.has(c.id) || typeof c.name !== 'string' || !c.name.trim() || c.name.length > 200) continue;
    channels.push({id:c.id,name:c.name,logo:safeWebUrl(c.logo) ? c.logo : '',group:'🇹🇷 KOOL TV',urls:[]}); existing.add(c.id);
  }
  const target = path.resolve(out);
  if (target === path.parse(target).root || target === process.cwd()) throw new Error('Refusing to overwrite project or filesystem root');
  fs.rmSync(target, {recursive: true, force: true});
  fs.mkdirSync(target, {recursive: true});
  const manifest = {id: 'community.turkgen.canlitv', version: '1.0.0', name: 'Turkgen Canlı TV',
    description: 'Anthology canlı TV kanal listesi ve yayın kaynakları', resources: ['catalog', 'meta', 'stream'],
    types: ['tv', 'channel'], idPrefixes: ['tv:'], catalogs: categories.map(([id,name]) => ({type: 'tv', id, name}))};
  write(out, 'manifest.json', manifest);
  if (koolReport) write(out, 'kool-raporu.json', {generatedAt:koolReport.generatedAt, catalogSource:koolReport.catalogSource, mappedChannels:koolReport.mappedChannels, attempted:koolReport.attempted, resolved:koolReport.resolved, extraChannels:Array.isArray(extraChannels) ? extraChannels.length : 0, note:'Çözümlenen adresler oynatılabilirlik veya bölgesel erişim garantisi değildir.'});
  if (upstream) {
    const configFile = path.join(upstream, 'config.json');
    if (fs.existsSync(configFile)) {
      const live = JSON.parse(fs.readFileSync(configFile, 'utf8')).urls?.live || {};
      const sources = {};
      for (const key of ['taraftarium', 'ardasports', 'alemdarsport', 'mahsunsports', 'papazsports', 'kool']) {
        if (live[key] && safeWebUrl(live[key].base)) sources[key] = live[key].base;
      }
      const updatesPath = path.join(__dirname, '..', 'data', 'site-updates.json');
      const updates = fs.existsSync(updatesPath) ? JSON.parse(fs.readFileSync(updatesPath, 'utf8')) : {};
      const result = applySiteObservations(sources, updates);
      write(out, 'kaynaklar.json', {...result, note: 'Site adresleri; yayın adresi veya oynatılabilirlik kanıtı değildir.'});
    }
  }
  const entriesById = new Map(channels.map(ch => [ch.id, streams(ch, upstream, captured, koolStreams)]));
  for (const [id, , match] of categories) {
    const metas = channels.filter(c => match(c,koolStreams,entriesById.get(c.id))).map(meta);
    write(out, `catalog/tv/${id}.json`, {metas});
    write(out, `catalog/tv/${id}/skip=0.json`, {metas});
  }
  let withSources = 0;
  for (const ch of channels) {
    const m = meta(ch), entries = entriesById.get(ch.id);
    if (entries.length) withSources++;
    for (const type of ['tv', 'channel', 'series']) for (const id of new Set([ch.id, encodeURIComponent(ch.id)])) {
      write(out, `meta/${type}/${id}.json`, {meta:m});
      write(out, `stream/${type}/${id}.json`, {streams:entries});
    }
  }
  return {channels:channels.length, withSources};
}
if (require.main === module) {
  try {
    const upstream = process.env.ANTHOLOGY_DIR || '';
    const playlist = upstream ? path.join(upstream, 'providers/M3U/Liste/canli.m3u') : 'vendor/anthology-live/providers/M3U/Liste/canli.m3u';
    const captureFile = process.env.CAPTURED_STREAMS_FILE || 'build/captured-streams.json';
    const captured = fs.existsSync(captureFile) ? JSON.parse(fs.readFileSync(captureFile, 'utf8')) : undefined;
    const koolFile = process.env.KOOL_STREAMS_FILE || 'build/kool-resolved.json';
    const previousKool = fs.existsSync(koolFile) ? JSON.parse(fs.readFileSync(koolFile, 'utf8')) : null;
    const koolData = freshKoolData(previousKool) || {};
    if (previousKool && !koolData.generatedAt) console.warn('Kool kayıtları altı saatten eski veya geçersiz; kullanılmadı.');
    const result = build({playlist, out: process.env.ADDON_OUT || 'build/addon', upstream, captured, koolStreams:koolData.streams, extraChannels:koolData.extraChannels, koolReport:koolData.generatedAt ? koolData : undefined});
    console.log(`${result.channels} kanal, ${result.withSources} kaynaklı kanal. Kaynakların oynatılabilirliği bu işlemle doğrulanmaz.`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = {parsePlaylist, safeWebUrl, streams, build, applySiteObservations, freshKoolData};
