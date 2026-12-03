#!/usr/bin/env node
// Only a decoded video frame is a positive result; a network failure is inconclusive.
const fs=require('node:fs');
const {spawn}=require('node:child_process');
const {safeUrl,safeHeaders,loadSources}=require('./build-addon');
// Store only broad categories, never raw stderr or media URLs from errors.
function classifyError(stderr, timedOut=false) {
  if (timedOut) return 'timeout';
  if (/unrecognized option|option .* not found|error parsing options/i.test(stderr)) return 'unsupported-option';
  if (/allowed_segment_extensions|extension.*not allowed/i.test(stderr)) return 'segment-extension';
  if (/http error 403|server returned 403|forbidden/i.test(stderr)) return 'http-403';
  if (/http error 404|server returned 404|not found/i.test(stderr)) return 'http-404';
  if (/connection|network|tls|ssl|timed out|end of file|i\/o error|input\/output error|could not resolve|temporary failure/i.test(stderr)) return 'connection-or-io';
  if (/invalid data|decoder|codec|no video|stream map/i.test(stderr)) return 'media-or-codec';
  return 'unknown';
}
function probe(source, timeout=15000, options={}) {return new Promise(resolve=>{
  if(!safeUrl(source.url))return resolve({...source,status:'invalid-url'});
  let out='',err='',done=false,timedOut=false;
  const headers=safeHeaders(source.headers);
  const headerArgs=Object.keys(headers).length?['-headers',Object.entries(headers).map(([key,value])=>`${key}: ${value}\r\n`).join('')]:[];
  // Some providers use nonstandard extensions for HLS segments. Retry with a
  // relaxed extension check but never allow local-file or arbitrary protocols.
  const extensionArgs=options.relaxedExtensions?['-allowed_extensions','ALL','-extension_picky','0']:[];
  const proc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-rw_timeout','10000000','-protocol_whitelist','http,https,tcp,tls,crypto,data',...extensionArgs,...headerArgs,'-i',source.url,'-map','0:v:0','-t','2','-f','null','-','-progress','pipe:1'],{stdio:['ignore','pipe','pipe']});
  const timer=setTimeout(()=>{timedOut=true;proc.kill('SIGKILL');},timeout);
  proc.stdout.on('data',data=>{out=(out+data).slice(-10000);});
  proc.stderr.on('data',data=>{err=(err+data).slice(-10000);});
  const finish=(status,reason)=>{if(done)return;done=true;clearTimeout(timer);resolve({channelId:source.channelId,url:source.url,status,...(reason?{reason}:{})});};
  proc.on('error',()=>finish('tool-unavailable','tool-unavailable'));
  proc.on('close',code=>{const ok=code===0 && /(?:^|\n)frame=\s*[1-9]\d*/.test(out);finish(ok?'decoded-video':'inconclusive',ok?null:classifyError(err,timedOut));});
});}
async function probeWithRetry(source, attempt=(src,options)=>probe(src,15000,options)) {
 let result, attempts=0;const attemptDetails=[];
 do {
   result=await attempt(source,{relaxedExtensions:attempts===1});
   attemptDetails.push({status:result.status,...(result.reason?{reason:result.reason}:{})});
   attempts++;
 } while (attempts<2 && result.status==='inconclusive');
 return {channelId:source.channelId,url:source.url,status:result.status,attempts,attemptDetails,observedAt:new Date().toISOString()};
}
async function run(){
 const source=loadSources();
 const timeout=process.env.PROBE_TIMEOUT_MS===undefined ? 15000 : Number(process.env.PROBE_TIMEOUT_MS);
 if(!Number.isInteger(timeout) || timeout<1000 || timeout>30000) throw Error('PROBE_TIMEOUT_MS 1000 ile 30000 arasında bir tam sayı olmalı');
 const results=new Array(source.length);let next=0;
 await Promise.all(Array.from({length:6},async()=>{for(;;){const i=next++;if(i>=source.length)return;results[i]=await probeWithRetry(source[i],(s,options)=>probe(s,timeout,options));}}));
 fs.mkdirSync('build',{recursive:true});fs.writeFileSync('build/probe.json',JSON.stringify({observedAt:new Date().toISOString(),results},null,2));
 console.log(`${results.filter(r=>r.status==='decoded-video').length}/${results.length} adres video karesi çözdü; diğer sonuçlar kesin başarısızlık değildir.`);
 if(results.some(r=>r.status==='tool-unavailable'))process.exitCode=1;
}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={probe,probeWithRetry,classifyError};
