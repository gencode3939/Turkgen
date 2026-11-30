#!/usr/bin/env node
// Combine only known channel/URL pairs. Newer observations replace older ones.
const fs=require('node:fs');
const allowed=new Set(['decoded-video','inconclusive','tool-unavailable','invalid-url']);
function mergeReports(reports, sources, now=Date.now(), maxAge=6*60*60*1000) {
  const key=(id,url)=>JSON.stringify([id,url]);
  const known=new Set(sources.map(s=>key(s.channelId,s.url)));
  const map=new Map();
  for(const report of reports){
    const t=Date.parse(report?.observedAt);
    if(!Number.isFinite(t)||t>now+30000||now-t>maxAge||!Array.isArray(report.results))continue;
    for(const r of report.results){
      if(!r || !allowed.has(r.status))continue;
      const k=key(r.channelId,r.url);if(!known.has(k))continue;
      const observation=r.observedAt === undefined ? t : Date.parse(r.observedAt);
      if(!Number.isFinite(observation) || observation>now+30000 || now-observation>maxAge || observation>t+30000)continue;
      const previous=map.get(k);
      if(!previous || observation>previous.time || (observation===previous.time && previous.result.status==='decoded-video' && r.status!=='decoded-video'))
        map.set(k,{time:observation,result:{channelId:r.channelId,url:r.url,status:r.status,observedAt:new Date(observation).toISOString()}});
    }
  }
  return {observedAt:new Date(now).toISOString(),results:[...map.values()].map(x=>x.result)};
}
if(require.main===module){
  try{
    const files=process.argv.slice(2);if(!files.length)throw Error('Kullanım: node scripts/merge-reports.js rapor1.json rapor2.json ...');
    const sources=JSON.parse(fs.readFileSync('data/playlist-checks.json','utf8')).sources;
    const reports=files.map(f=>JSON.parse(fs.readFileSync(f,'utf8')));
    const out=mergeReports(reports,sources);fs.mkdirSync('build',{recursive:true});fs.writeFileSync('build/merged-probe.json',JSON.stringify(out,null,2));
    console.log(`${out.results.length} kaynak için güncel sonuç birleştirildi.`);
  }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={mergeReports};
