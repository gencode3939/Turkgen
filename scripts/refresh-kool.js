#!/usr/bin/env node
// Resolve only Kool's existing Turkey catalog entries. No proxy or credentials are created.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {parsePlaylist} = require('./build-addon');
const {hlsUrl} = require('./check-streams');
const KOOL_ORIGIN = 'https://kool.ws';
const POOLS = ['kool1', 'kool6', 'kool7'];
function buildMapping(channels, catalog) {
  const keysById = new Map(), keysByTvg = new Map(), byKey = new Map();
  const add = (map, id, key) => {if (!id) return; if (!map.has(id)) map.set(id,new Set()); map.get(id).add(key);};
  for (const item of catalog.channels || []) {
    if (!item || !item.key || !Array.isArray(item.variants)) continue;
    byKey.set(item.key,item);
    add(keysByTvg, String(item.tvg_id || '').toLowerCase(), item.key);
    for (const v of item.variants) if (v && /^\d+$/.test(String(v.koolId || ''))) add(keysById,String(v.koolId),item.key);
  }
  return channels.map(ch => {
    const fromUrl = new Set();
    for (const url of ch.urls || []) {
      const m = /^https?:\/\/kool\.ws\/live\/play\/(\d+)(?:[?#].*)?$/i.exec(url);
      if (m) for (const key of keysById.get(m[1]) || []) fromUrl.add(key);
    }
    const tvg = keysByTvg.get(ch.id.replace(/^tv:/i,'').toLowerCase()) || new Set();
    const candidates = fromUrl.size ? fromUrl : tvg;
    const key = candidates.size === 1 ? [...candidates][0] : '';
    return {channel:ch, kool:key ? byKey.get(key) : null};
  });
}
function augmentFromLive(channels, catalog, items) {
  const mappings = buildMapping(channels,catalog);
  const entries = new Map(mappings.map(({channel,kool}) => [channel.id,{channel,kool:kool ? {...kool, variants:[...kool.variants]} : null}]));
  const byId = new Map(), byTvg = new Map(), extras = [];
  const add = (map, key, id) => { if (!key) return; if (!map.has(key)) map.set(key,new Set()); map.get(key).add(id); };
  for (const {channel,kool} of mappings) {
    add(byTvg,channel.id.replace(/^tv:/i,'').toLowerCase(),channel.id);
    if (kool) {
      add(byTvg,String(kool.tvg_id || '').toLowerCase(),channel.id);
      for (const variant of kool.variants) if (/^\d+$/.test(String(variant.koolId || ''))) add(byId,String(variant.koolId),channel.id);
    }
  }
  for (const item of Array.isArray(items) ? items : []) {
    const id=String(item && item.id || '');
    if (!/^\d+$/.test(id) || item.type !== 'live' || !Array.isArray(item.tags) || !item.tags.some(t => String(t).toLowerCase() === 'turkey')) continue;
    if (item.url !== `${KOOL_ORIGIN}/live/play/${id}` || typeof item.name !== 'string' || !item.name.trim()) continue;
    const tvg = typeof item.ids?.tvg === 'string' ? item.ids.tvg.trim().toLowerCase() : '';
    const existing = byId.get(id) || (tvg && byTvg.get(tvg));
    let channelId = existing && existing.size === 1 ? [...existing][0] : '';
    if (!channelId) {
      // Never fuzzy-match unknown names. Stable hashes keep new channel IDs URL-safe.
      const identity = tvg ? 'tvg:' + tvg : 'variant:' + id;
      channelId='tv:kool_' + crypto.createHash('sha256').update(identity).digest('hex').slice(0,16);
      if (!entries.has(channelId)) {
        const logo = item.images && typeof item.images.logo === 'string' && /^\/live2\/logo\/\d+\.png$/.test(item.images.logo)
          ? KOOL_ORIGIN + item.images.logo : 'https://raw.githubusercontent.com/falsisdev/anthology/main/assets/canli/default_tv.png';
        const channel = {id:channelId,name:item.name.trim().slice(0,200),logo,group:'🇹🇷 KOOL TV',urls:[]};
        extras.push(channel); entries.set(channelId,{channel,kool:{key:channelId,variants:[]}});
      }
      if (tvg) add(byTvg,tvg,channelId);
    }
    const entry=entries.get(channelId); if (!entry) continue;
    if (!entry.kool) entry.kool={key:channelId,variants:[]};
    const poolMatch=/\(([167])\)\s*$/.exec(item.name), pool=poolMatch ? 'kool'+poolMatch[1] : 'kool1';
    const quality=/\b(?:4K|UHD|2160P?)\b/i.test(item.name) ? 2160 : /\b(?:FHD|1080P?)\b/i.test(item.name) ? 1080 : 720;
    if (!entry.kool.variants.some(v => String(v.koolId) === id)) entry.kool.variants.push({koolId:id,pool,quality});
    add(byId,id,channelId);
  }
  return {mapping:[...entries.values()],extras};
}
async function readLimited(res, max) {
  const length = Number(res.headers?.get?.('content-length') || 0);
  if (length > max) { await res.body?.cancel?.(); throw Error('Response too large'); }
  if (!res.body || typeof res.body.getReader !== 'function') {
    const text = await res.text(); if (Buffer.byteLength(text) > max) throw Error('Response too large'); return text;
  }
  const reader = res.body.getReader(), chunks = []; let size = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > max) { await reader.cancel(); throw Error('Response too large'); }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks).toString('utf8');
  } finally {reader.releaseLock();}
}
async function fetchLiveCatalog(fetchImpl = fetch, timeout = 12000) {
  try {
    const url = new URL('/live/catalog/live/channels.json',KOOL_ORIGIN);
    url.searchParams.set('filter[group]','Turkey');
    const res = await fetchImpl(url.toString(),{redirect:'error',signal:AbortSignal.timeout(timeout),headers:{Accept:'application/json'}});
    if (!res.ok) return null;
    const raw = await readLimited(res,8_000_000);
    const parsed = JSON.parse(raw); return parsed && Array.isArray(parsed.items) ? parsed.items : null;
  } catch { return null; }
}
function chooseVariantGroups(item) {
  const variants = item && Array.isArray(item.variants) ? item.variants : [];
  return POOLS.map(pool => {
    const seen = new Set();
    return variants.filter(v => v && v.pool === pool && /^\d+$/.test(String(v.koolId || '')))
      .sort((a,b) => Math.abs((a.quality || 720) - 1080) - Math.abs((b.quality || 720) - 1080))
      .filter(v => {const id=String(v.koolId); if (seen.has(id)) return false; seen.add(id); return true;}).slice(0,3);
  }).filter(group => group.length);
}
function chooseVariants(item) { return chooseVariantGroups(item).map(group => group[0]); }
function cleanHeaders(headers) {
  const result = {'User-Agent':'Mozilla/5.0'};
  if (!headers || typeof headers !== 'object') return result;
  for (let [k,v] of Object.entries(headers)) {
    const key = k.toLowerCase();
    if (!['user-agent','referer','origin'].includes(key) || typeof v !== 'string' || v.length > 2048 || /[\r\n]/.test(v)) continue;
    if (key === 'referer' || key === 'origin') {
      try {
        const u = new URL(v);
        if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) continue;
        u.search = ''; u.hash = '';
        v = key === 'origin' ? u.origin : u.toString();
      } catch { continue; }
    }
    result[key === 'user-agent' ? 'User-Agent' : key === 'referer' ? 'Referer' : 'Origin'] = v;
  }
  return result;
}
async function resolveVariant(variant, fetchImpl = fetch, timeout = 5000) {
  const id = String(variant.koolId || '');
  if (!/^\d+$/.test(id)) return null;
  const api = new URL('/live/resolve', KOOL_ORIGIN);
  api.searchParams.set('region','TR'); api.searchParams.set('language','tr');
  api.searchParams.set('url', `${KOOL_ORIGIN}/live/play/${id}`);
  try {
    const res = await fetchImpl(api.toString(), {redirect:'error', signal:AbortSignal.timeout(timeout), headers:{Accept:'application/json'}});
    if (!res.ok) return null;
    const raw = await readLimited(res,65536);
    const data = JSON.parse(raw);
    if (!data || !hlsUrl(data.url)) return null;
    const headers = cleanHeaders(data.headers);
    return {url:data.url, name:'Kool', title:`Kool • ${variant.pool}`, headers,
      behaviorHints:{isLive:true, proxyHeaders:{request:headers}}};
  } catch { return null; }
}
async function refresh(channels, catalog, {fetchImpl=fetch, concurrency=8, timeout=5000, liveItems=null} = {}) {
  const {mapping,extras} = augmentFromLive(channels,catalog,liveItems), tasks = [];
  for (const {channel,kool} of mapping) for (const variants of chooseVariantGroups(kool)) tasks.push({id:channel.id,variants});
  const streams = Object.create(null); let next=0, success=0, attempted=0;
  async function worker() {
    while (next < tasks.length) {
      const task=tasks[next++];
      for (const variant of task.variants) {
        attempted++;
        const result=await resolveVariant(variant,fetchImpl,timeout);
        if (result) { if (!streams[task.id]) streams[task.id]=[]; streams[task.id].push(result); success++; break; }
      }
    }
  }
  await Promise.all(Array.from({length:Math.max(1,concurrency)},worker));
  return {generatedAt:new Date().toISOString(), catalogSource:Array.isArray(liveItems) ? 'kool' : 'snapshot', mappedChannels:mapping.filter(x=>x.kool).length,
    attempted, resolved:success, extraChannels:extras, streams};
}
if (require.main === module) {
  Promise.resolve().then(async () => {
    const upstream = process.env.ANTHOLOGY_DIR || 'vendor/anthology-live';
    const playlist = path.join(upstream,'providers/M3U/Liste/canli.m3u');
    const catalog = require(path.resolve(upstream,'src/shared/kool_catalog.js'));
    const channels = parsePlaylist(fs.readFileSync(playlist,'utf8'));
    const liveItems = await fetchLiveCatalog();
    if (!liveItems) console.warn('Kool canlı kataloğu alınamadı; Anthology kayıtlı kataloğu kullanılıyor.');
    const result = await refresh(channels,catalog,{liveItems});
    const out = process.env.KOOL_OUT || 'build/kool-resolved.json';
    fs.mkdirSync(path.dirname(out),{recursive:true});
    fs.writeFileSync(out,JSON.stringify(result),{mode:0o600});
    console.log(`${result.mappedChannels} kanal eşleşti (${result.extraChannels.length} yeni kayıt); ${result.attempted} Kool varyantından ${result.resolved} adres döndü. Oynatılabilirlik garanti edilmez.`);
  }).catch(err => {console.error('Kool yenileme hatası: '+err.message);process.exitCode=1;});
}
module.exports = {buildMapping,augmentFromLive,fetchLiveCatalog,chooseVariants,chooseVariantGroups,cleanHeaders,resolveVariant,refresh};
