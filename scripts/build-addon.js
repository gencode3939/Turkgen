#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname,'..');
function safeUrl(url) {
  try {const u=new URL(url);return ['http:','https:'].includes(u.protocol) && !!u.hostname && !u.username && !u.password && ![...u.searchParams.keys()].some(k=>/token|password|passwd|secret|authorization|api.?key|^sid$/i.test(k));}
  catch {return false;}
}
function safeHeaders(headers) {
  const result={};
  if (!headers || typeof headers !== 'object' || Array.isArray(headers)) return result;
  for (const [key,value] of Object.entries(headers)) {
    const canonical={'user-agent':'User-Agent','referer':'Referer','origin':'Origin','accept':'Accept'}[key.toLowerCase()];
    if (!canonical || typeof value !== 'string' || !value || value.length>2048 || /[\r\n]/.test(value)) continue;
    if (canonical==='Referer' || canonical==='Origin') {
      try { const u=new URL(value); if (!['http:','https:'].includes(u.protocol) || u.username || u.password) continue; result[canonical]=canonical==='Origin'?u.origin:value; } catch { continue; }
    } else result[canonical]=value;
  }
  return result;
}
function channelMap(channels) {
  const map = new Map();
  for (const c of channels) {
    if (!c || !/^[A-Za-z0-9_.-]+$/.test(c.id) || map.has(c.id) || typeof c.name !== 'string' || !c.name.trim()) throw Error('Kanal ID veya adı geçersiz/tekrarlı');
    map.set(c.id,c);
  }
  return map;
}
function assignSources(channels, sources, report) {
  const map=channelMap(channels), streams=new Map();
  for (const source of sources) {
    if (!source || !map.has(source.channelId) || !safeUrl(source.url) || !/\.m3u8(?:\?|$)/i.test(source.url)) continue;
    if (source.check !== 'hls-playlist-only' && !(source.check === 'unverified-candidate' && map.get(source.channelId).group?.includes('SPOR KANALLARI'))) continue;
    if (report && !report.some(r=>r.channelId === source.channelId && r.url === source.url && r.status === 'decoded-video')) continue;
    if (!streams.has(source.channelId)) streams.set(source.channelId,[]);
    const group=streams.get(source.channelId);
    if (!group.some(s=>s.url===source.url)) group.push(source);
  }
  return streams;
}
function write(root, relative, obj) {const f=path.join(root,relative);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify(obj));}
function build(channels, sources, out, report) {
  const selected=assignSources(channels,sources,report);
  if (!channels.length) throw Error('Kanal listesi boş');
  if (report && selected.size === 0) throw Error('Video doğrulaması bulunan kaynak yok; önceki çıktı korunuyor.');
  const dest=path.resolve(out),allowed=[path.join(ROOT,'addon'),path.join(ROOT,'build','addon')];
  if (!allowed.includes(dest)) throw Error('Güvenli olmayan çıktı yolu');
  const temp=dest+'.tmp';fs.rmSync(temp,{recursive:true,force:true});
  const metas=[];let sourceCount=0;
  for (const c of channels) {
    const id='tv:'+c.id;
    const options=selected.get(c.id)||[];
    const description=options.some(s=>s.check==='unverified-candidate')?'Doğrulanmamış yayın adayları var; oynatma garanti edilmez.':options.length?'Playlist kontrolü yapıldı; oynatma garanti edilmez.':'Henüz kontrol edilmiş yayın adayı yok.';
    const meta={id,type:'tv',name:c.name,description,genres:c.group?[c.group]:[],videos:[{id,title:c.name}]};
    if(safeUrl(c.logo))meta.poster=c.logo;
    metas.push(meta);
    const streams=options.map((s,i)=>{
      const headers=safeHeaders(s.headers); const behaviorHints={isLive:true};
      if(Object.keys(headers).length) behaviorHints.proxyHeaders={request:headers};
      const label=s.check==='unverified-candidate' ? ` · ${report?'video testli':'doğrulanmamış aday'}${s.provider?' · '+s.provider:''}` : (s.provider?` · ${report?'video testli':'playlist yanıtlı'} · ${s.provider}`:'');
      return {name:'Türkgen TV',title:`S${i+1}${label}`,url:s.url,behaviorHints};
    });sourceCount+=streams.length;
    for(const type of ['tv','channel','series']) for(const filename of new Set([id,encodeURIComponent(id)])) {
      write(temp,`meta/${type}/${filename}.json`,{meta});write(temp,`stream/${type}/${filename}.json`,{streams});
    }
  }
  const icon=process.env.ADDON_ICON_URL || 'https://raw.githubusercontent.com/gencode3939/Turkgen/refs/heads/arena/c0207d86-turkgen/addon/icon.png';
  if (!safeUrl(icon) || !icon.startsWith('https://')) throw Error('Simge için güvenli HTTPS adresi gerekli');
  fs.copyFileSync(path.join(ROOT,'assets/turkgen-icon.png'),path.join(temp,'icon.png'));
  write(temp,'manifest.json',{id:'community.turkgen.canlitv',version:'3.1.0',name:'Türkgen TV',icon,description:'Anthology kanal kataloğuyla canlı TV adayları. Spor dahil S1, S2 kaynak seçenekleri; oynatma ve erişim garanti edilmez.',resources:['catalog','meta','stream'],types:['tv'],idPrefixes:['tv:'],catalogs:[{type:'tv',id:'turkgen_tv',name:'Türkgen TV',extra:[{name:'skip',isRequired:false}]}]});
  for(let n=0;n<metas.length;n+=100)write(temp,`catalog/tv/turkgen_tv/skip=${n}.json`,{metas:metas.slice(n,n+100)});
  write(temp,'catalog/tv/turkgen_tv.json',{metas:metas.slice(0,100)});
  const candidates=[...selected.values()].flat().filter(s=>s.check==='unverified-candidate').length;
  write(temp,'kontrol-raporu.json',{channels:metas.length,channelsWithSources:selected.size,channelsWithoutSources:metas.length-selected.size,sources:sourceCount,unverifiedCandidates:report?0:candidates,playlistObservedSources:report?null:sourceCount-candidates,mode:report?'ffmpeg-decoded-video':'playlist-observations-and-unverified-candidates',note:'Statik anlık görüntü; doğrulanmamış adaylar ve playlist yanıtları cihazda oynatma garantisi değildir.'});
  fs.rmSync(dest,{recursive:true,force:true});fs.renameSync(temp,dest);
  return {channels:metas.length,channelsWithSources:selected.size,sources:sourceCount};
}
function loadProbeReport(report, now=Date.now()) {
  const time=Date.parse(report?.observedAt);
  if (!Number.isFinite(time) || time > now+30000 || now-time > 6*60*60*1000 || !Array.isArray(report.results)) throw Error('Video kontrol raporu geçersiz veya 6 saatten eski');
  return report.results.filter(r=>{
    if (!r || typeof r !== 'object') return false;
    const observed=r?.observedAt === undefined ? time : Date.parse(r.observedAt);
    return Number.isFinite(observed) && observed <= now+30000 && observed <= time+30000 && now-observed <= 6*60*60*1000;
  });
}
function loadSources() {
  return ['data/playlist-checks.json','data/sports-candidates.json'].flatMap(file=>JSON.parse(fs.readFileSync(path.join(ROOT,file),'utf8')).sources);
}
if(require.main===module){try{const channels=JSON.parse(fs.readFileSync(path.join(ROOT,'data/channels.json'),'utf8')).channels;const sources=loadSources();const report=process.env.PROBE_REPORT?loadProbeReport(JSON.parse(fs.readFileSync(process.env.PROBE_REPORT,'utf8'))):null;console.log(build(channels,sources,process.env.ADDON_OUT || 'build/addon',report));}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={safeUrl,safeHeaders,channelMap,assignSources,build,loadProbeReport,loadSources};
