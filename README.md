# Türkgen TV — video testi odaklı önizleme

Bu statik Stremio uyumlu eklentinin kanal kataloğu [Anthology](https://github.com/falsisdev/anthology) listesinin `bc4f891fb6ac0b888674cf5660d2026b3bc97ba6` sürümündeki 388 kanalına dayanır. Spor ve diğer canlı TV kanalları için mevcut adayları S1, S2 vb. şeklinde sunar; alternatifler kullanıcı tarafından seçilir, otomatik geçiş yoktur. Simge, Türkgen için yapay zekâyla oluşturulmuştur. TürkSinema, NetTV ve önceki Türkmen TV veri ve üretim yolu kaldırıldı.

**Bu sürümde doğrulanmış yayın bulunamadı.** 186 adres iki kez denendi; tümü bu ortamda sonuçsuz kaldı. Bu nedenle 388 kanal listelenir, ancak şu an eklentide **hiç yayın seçeneği yoktur**. Ağ hatası, kaynağın her yerde çalışmadığı anlamına gelmez. Bir playlist yanıtı veya kısa video testi, doğru kanalın görüntülendiğini ya da cihazda sürekli oynayacağını tek başına kanıtlamaz.

Kullanıcının isteğiyle doğrulanmamış adresler eklenti çıktısından çıkarıldı. `data/playlist-checks.json` ve `data/sports-candidates.json` geçmiş araştırma/tekrar kontrol envanteridir; bunlar oynatıcıya kaynak olarak sunulmaz. FFmpeg'in kısa video testi olumlu kaynaklar yalnızca güncel raporla derlemeye alınır. S1, S2 vb. kullanıcı tarafından seçilen alternatiflerdir; otomatik geçiş veya bağımsız yedek garantisi yoktur. Bazı kaynak başlıkları `behaviorHints.proxyHeaders.request` ile aktarılır; oynatıcı bunları desteklemeyebilir. `addon/` statik anlık görüntüdür ve kendiliğinden güncellenmez.

## Kontrol ve derleme

Node.js 22 ile `npm test` kullanın; eklenti derlemesi için güncel bir video raporu gereklidir. Testler gerçek video testi değildir. FFmpeg kurulu ve yayın sunucularına erişimi olan bir ortamda `npm run probe`, listedeki her adresten kısa süreli video karesi çözmeye çalışıp `build/probe.json` üretir. Sonuçsuz ağ denemesi bir kez tekrarlanır; ikinci denemede alışılmadık HLS segment uzantıları da kabul edilir, ancak protokoller HTTP(S) ve gerekli ağ protokolleriyle sınırlıdır. Bu alternatif kontrol `extension_picky` seçeneğini destekleyen güncel bir FFmpeg gerektirir; daha eski sürümlerde sonuçsuz kalabilir. Her sonuç gözlem zamanı ve deneme sayısıyla kaydedilir; her denemede yalnız genel hata kategorisi tutulur, ham FFmpeg hatası kaydedilmez. Bu kategoriler kesin teşhis değildir. Kaynak başlıkları filtrelenerek FFmpeg'e aktarılır. Başarısız sonuçlar bölge/ağ kaynaklı olabilir. `PROBE_REPORT=build/probe.json npm run build` sadece o denemede video karesi çözülen adresleri ekler; hiçbir adres başarılı değilse önceki çıktı korunur; yalnız açıkça `ALLOW_EMPTY=1` verilirse boş kaynak listesi oluşturulur. Kısa FFmpeg kontrolü bile sürekli çalışma, doğru kanal görüntüsü veya Nuvio cihazındaki oynatma garantisi değildir. `npm run merge-reports -- rapor1.json rapor2.json` güvenilir kaynaklardan gelen son altı saatlik raporları bilinen kanal/adres çiftleriyle eşleştirir ve en son sonucu `build/merged-probe.json` dosyasına yazar. `PROBE_REPORT=build/merged-probe.json npm run build` ile yalnız olumlu sonuçlar yayınlanır. Eşit zamanlı çelişkilerde temkinli sonuç seçilir; erişim hatası kesin olarak kaynağın bozuk olduğunu göstermez. Kaynağı bilinmeyen raporlara güvenmeyin.

GitHub Actions dosyası bu kontrolü ve Pages dağıtımını planlar, ama **Pages etkin değil** ve zamanlanmış workflow yalnız varsayılan dalda çalışır; bu daldaki statik bağlantıyı otomatik güncellemez. Henüz uzak iş akışı çalıştırılmadı.

Kanal verilerinin kaynağı [Anthology](https://github.com/falsisdev/anthology), lisansı `vendor/anthology/LICENSE` (GPL-3.0). Yayınların erişim ve kullanım hakları ilgili sağlayıcılara bağlıdır.

Bu dalda workflow elle başlatılmak istendiğinde GitHub workflow API 404 döndürdü; test işlemi uzakta çalıştırılmadı. Bölge engeli ekranına yönlenen TLC/DMAX adayları eklenmedi.

## 30 Kasım 2026: sağlayıcı incelemesi

Anthology adreslerinden yönlenen Mahsun ve Selçuk sayfaları açıldı; eski Mahsun kanal ID denemesi geçersiz yanıt verdi ve Selçuk'ta doğrudan oynatılabilir adres doğrulanamadı. Taraftarium API yanıt verdi ancak örnek yayın adresleri bu ortamda HTTP 500 döndürdü; oynatıcı da manifest hatası bildirdi ve site Türkiye bölge kısıtı belirtiyor. Alemdar ve Papaz sayfalarına erişim denemeleri HTTP 500 ile sonuçlandı. Bunlar yayınların başka bir ağda kesinlikle çalışmadığını kanıtlamaz. Önceki sürümde kullanıcı isteğiyle bu adaylar eklenmişti; son temiz sürümden tekrar çıkarıldılar.

FB TV için Anthology kanal kimliği korunarak, [Fenerbahçe'nin resmi canlı sayfasında](https://www.fenerbahce.org/fbtv) görülen doğrudan HLS adresi eklendi. Anthology'deki diğer adayın HTTPS sürümü de ana ve medya playlisti yanıtı verdiği için alternatif olarak eklendi; aynı altyapıya dayanabileceğinden bağımsız yedek olduğu varsayılmamalıdır. Segment ve görüntü oynatımı doğrulanamadı. 30 Kasım 2026'da FFmpeg 9 ile tüm 186 aday için ikişer, en fazla beşer saniyelik deneme yapıldı; 186 sonuç da sonuçsuz kaldı. FB TV'nin doğrudan bağlantısında TLS bağlantısı kapandı; bu ortamın ağ kısıtları sonucu etkilemiş olabilir. Bu nedenle kaynaklar yalnızca adaydır, çalışıyor garantisi değildir.

Spor sağlayıcıları için geçmiş kontrolün ayrıntıları: [spor kontrol raporu](docs/spor-kontrol-2026-11-30.md).

Önceki kontrolde Anthology'nin Taraftarium API'sinden dönen beIN Sports 1–5, S Sport 1–2, TRT Spor ve A Spor adresleri HLS playlisti yanıtladı; bu 9 adres araştırma verisinde playlist yanıtlı olarak kaydedildi. API kaynak adreslerini değiştirmemişti. Video karesi doğrulanamadığından bu adresler son temiz eklentide gösterilmiyor. Segmentler alışılmadık `.avif` uzantılıdır; gerçek video içeriği, kalite ve oynatıcı desteği doğrulanamadı. beIN Sports Max 1–2 playlist denemeleri sonuçsuz kaldı. İkinci FFmpeg yöntemi, yalnızca yerel olarak üretilmiş örnek bir HLS yayınıyla başarılı oldu; gerçek 186 adresin iki denemesi de bu ortamda sonuçsuz kaldı.

Spor sağlayıcılarının en son tekrar denemesi: [spor yeniden deneme raporu](docs/spor-yeniden-deneme.md).

## Son temizlik

Erişim kısıtlı ortamda 186 aday için iki denemenin hiçbiri video karesi üretemedi. Sonuçlar “kesin bozuk” olarak sınıflandırılmadı; kullanıcı isteğiyle tamamı oynatıcı seçeneklerinden çıkarıldı. Güvenilir ve erişimi olan bir ortamda `npm run probe` ve ardından `PROBE_REPORT=build/probe.json ADDON_OUT=addon npm run build` çalıştırıldığında yalnız olumlu, altı saatten yeni sonuçlar eklenir. Rapor dışarıdan sağlanıyorsa kaynağına güvenilmelidir. Bu teslimat boş olduğundan şu anda video açmaz.
