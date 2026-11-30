#!/usr/bin/env node
// Only a decoded video frame is a positive result; a network failure is inconclusive.
const fs=require('node:fs');
const {spawn}=require('node:child_process');
const {safeUrl,safeHeaders,loadSources}=require('./build-addon');
function probe(source, timeout=25000) {return new Promise(resolve=>{
  if(!safeUrl(source.url))return resolve({...source,status:'invalid-url'});
  let out='',done=false;
  const headers=safeHeaders(source.headers);
  const headerArgs=Object.keys(headers).length?['-headers',Object.entries(headers).map(([key,value])=>`${key}: ${value}\r\n`).join('')]:[];
  const proc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-rw_timeout','10000000',...headerArgs,'-i',source.url,'-map','0:v:0','-t','2','-f','null','-','-progress','pipe:1'],{stdio:['ignore','pipe','ignore']});
  const timer=setTimeout(()=>proc.kill('SIGKILL'),timeout);
  proc.stdout.on('data',data=>{out=(out+data).slice(-10000);});
  const finish=status=>{if(done)return;done=true;clearTimeout(timer);resolve({channelId:source.channelId,url:source.url,status});};
  proc.on('error',()=>finish('tool-unavailable'));
  proc.on('close',code=>finish(code===0 && /(?:^|\n)frame=\s*[1-9]\d*/.test(out)?'decoded-video':'inconclusive'));
});}
async function run(){
 const source=loadSources();
 const results=new Array(source.length);let next=0;
 await Promise.all(Array.from({length:4},async()=>{for(;;){const i=next++;if(i>=source.length)return;results[i]=await probe(source[i]);}}));
 fs.mkdirSync('build',{recursive:true});fs.writeFileSync('build/probe.json',JSON.stringify({observedAt:new Date().toISOString(),results},null,2));
 console.log(`${results.filter(r=>r.status==='decoded-video').length}/${results.length} adres video karesi çözdü; diğer sonuçlar kesin başarısızlık değildir.`);
 if(results.some(r=>r.status==='tool-unavailable'))process.exitCode=1;
}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={probe};
