const {test}=require('node:test');const assert=require('node:assert/strict');
const {safeUrl,channelMap,assignSources}=require('../scripts/build-addon');
const channels=[{id:'TRT1.tr',name:'TRT 1'},{id:'ATV.tr',name:'ATV'}];
const source=(id,url)=>({channelId:id,url,check:'hls-playlist-only'});
test('accept checked sources only; deduplicate and keep channel IDs',()=>{const m=assignSources(channels,[source('TRT1.tr','https://example.com/a.m3u8'),source('TRT1.tr','https://example.com/a.m3u8'),source('other','https://example.com/b.m3u8'),{channelId:'ATV.tr',url:'https://example.com/c.m3u8'}]);assert.equal(m.size,1);assert.equal(m.get('TRT1.tr').length,1);});
test('filter by matching decoded-video report',()=>{let a=source('TRT1.tr','https://example.com/a.m3u8'),b=source('ATV.tr','https://example.com/b.m3u8');let m=assignSources(channels,[a,b],[{...a,status:'decoded-video'},{...b,status:'inconclusive'}]);assert.equal(m.size,1);assert.ok(m.has('TRT1.tr'));});
test('reject credentials, tokens and non HTTP URLs',()=>{for(const u of ['https://u:p@example.com/a.m3u8','https://example.com/a.m3u8?token=x','file:///x'])assert.equal(safeUrl(u),false);});
test('reject duplicate/unsafe IDs',()=>{assert.throws(()=>channelMap([...channels,channels[0]]));assert.throws(()=>channelMap([{id:'../../foo',name:'foo'}]));});
test('probe counts decoded frames and does not claim an empty result',async()=>{
  const fs=require('node:fs'),os=require('node:os'),path=require('node:path');const {probe}=require('../scripts/probe-streams');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'turkgen-test-'));const executable=path.join(dir,'ffmpeg');const old=process.env.PATH;
  try {process.env.PATH=dir;fs.writeFileSync(executable,'#!/bin/sh\nprintf "frame=1\\n"\n',{mode:0o755});assert.equal((await probe({channelId:'x',url:'https://example.com/a.m3u8'},1000)).status,'decoded-video');fs.writeFileSync(executable,'#!/bin/sh\nexit 0\n',{mode:0o755});assert.equal((await probe({channelId:'x',url:'https://example.com/a.m3u8'},1000)).status,'inconclusive');}finally{process.env.PATH=old;fs.rmSync(dir,{recursive:true,force:true});}
});
