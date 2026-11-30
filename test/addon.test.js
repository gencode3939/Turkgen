const {test} = require('node:test');
const assert = require('node:assert/strict');
const {parsePlaylist,mergeNetTv,excludeObservedFailures,safeUrl} = require('../scripts/build-addon');
const playlist = `#EXTM3U
#EXTINF:-1 tvg-id="Foo.tr@HD" tvg-logo="https://example.com/logo.png" group-title="News",Foo (720p)
https://example.com/1.m3u8
#EXTINF:-1 tvg-id="Foo.tr@SD",Foo (1080p)
https://example.com/2.m3u8
#EXTINF:-1 tvg-id="Foo.tr@SD",Foo
https://example.com/2.m3u8
#EXTINF:-1 tvg-id="Bar.de@SD",Foreign
https://example.com/de.m3u8
#EXTINF:-1 tvg-id="Empty.tr@SD",Empty
https://example.com/player
#EXTINF:-1 tvg-id="Bad.tr@SD",Bad
https://example.com/live.m3u8?token=secret
`;
test('only Turkish direct candidates, grouped and deduplicated',()=>{const c=parsePlaylist(playlist);assert.equal(c.length,1);assert.equal(c[0].name,'Foo');assert.deepEqual(c[0].urls,['https://example.com/1.m3u8','https://example.com/2.m3u8']);});
test('URL credentials and token parameters are rejected',()=>{assert.equal(safeUrl('https://x:pw@example.com/live.m3u8'),false);assert.equal(safeUrl('https://example.com/a?password=xx'),false);assert.equal(safeUrl('file:///tmp/x'),false);});
test('rejects invalid playlist',()=>assert.throws(()=>parsePlaylist('<html/>')));
test('an entry without a URL cannot inherit the next entry URL',()=>{let c=parsePlaylist('#EXTM3U\n#EXTINF:-1 tvg-id="A.tr",A\n#EXTINF:-1 tvg-id="B.tr",B\nhttps://example.com/b.m3u8');assert.equal(c.length,1);assert.equal(c[0].id,'B.tr');});

test('NetTV adds unique matching alternatives only',()=>{const c=parsePlaylist(playlist);mergeNetTv(c,`#EXTM3U
#EXTINF:-1 group-title="ULUSAL",Foo
https://example.com/3.m3u8
#EXTINF:-1 group-title="Vavoo Almanya",Foo
https://example.com/de.m3u8`);assert.equal(c[0].urls.length,3);assert.equal(c[0].providers[2],'NetTV');});

test('temporary exclusion expires and keeps providers aligned',()=>{let c=parsePlaylist(playlist);let x=[{url:'https://example.com/1.m3u8',observedAt:'2026-11-30T00:00:00Z',expiresAt:'2026-12-01T00:00:00Z'}];let a=excludeObservedFailures(c,x,Date.parse('2026-11-30T12:00:00Z'));assert.deepEqual(a[0].urls,['https://example.com/2.m3u8']);assert.deepEqual(a[0].providers,['SeyirTURK']);c=parsePlaylist(playlist);assert.equal(excludeObservedFailures(c,x,Date.parse('2026-12-01T12:00:00Z'))[0].urls.length,2);});
