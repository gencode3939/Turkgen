# Türkgen TV — tamamlanmamış önizleme

Bu statik Stremio uyumlu eklentinin kanal kataloğu [Anthology](https://github.com/falsisdev/anthology) listesinin `bc4f891fb6ac0b888674cf5660d2026b3bc97ba6` sürümündeki 388 kanalına dayanır. TürkSinema, NetTV ve önceki Türkmen TV veri ve üretim yolu kaldırıldı. S1, S2 vb. kullanıcı tarafından seçilen alternatiflerdir; otomatik geçiş yoktur.

**Tüm yayınlar çalışır değildir ve proje tamamlanmamıştır.** 30 Kasım 2026'da seçilen 80 kanalın 84 adresi HLS playlist yanıtı verdi; bu, video segmentinin alınabildiği veya oynadığı anlamına gelmez. Kullanıcının isteğiyle ayrıca spor kategorisine **101 doğrulanmamış aday** eklendi; bazıları erişim hatası verdi ve hiçbirinin oynatılması doğrulanmadı. Toplam 128 kanalda 185 aday, 260 kanalda ise hiç aday yoktur. S1 ve S2 aynı sağlayıcının farklı varyantları olabilir; bağımsız yedek değildir. Adresler, yetkiler ve bölgesel koşullar değişebilir. Nuvio cihazında uyum ve oynatma denenmedi. Tarayıcıdaki TRT 1, TGRT Haber ve Beyaz TV HLS oynatma denemesi ağın bağlantıyı kapatması nedeniyle başarısız oldu; bu, söz konusu yayınların kullanıcının ağında da bozuk olduğunu göstermez.

`data/playlist-checks.json` yalnız bireysel playlist gözlemlerini, `data/sports-candidates.json` ise ayrıca doğrulanmamış spor adaylarını içerir. Eklentide bu adaylar S1, S2 vb. yanında **doğrulanmamış aday** olarak etiketlenir; eski veya erişilemeyen adresler olabilir. Bazı sağlayıcıların gönderdiği Referer, Origin ve User-Agent `behaviorHints.proxyHeaders.request` içinde aktarılır; oynatıcı bunları desteklemeyebilir. `addon/` **statik** anlık görüntüdür ve kendiliğinden güncellenmez. Kanal eşleşmesi, erişim izni ve oynatma her adres için ayrıca doğrulanmalıdır; kişisel hesap bilgileri veya kalıcı olmayan yetkilendirme tokenları eklenmemelidir. Kool API'nin değişen ve yetki içerebilen adresleri bu statik listeye alınmadı.

## Kontrol ve derleme

Node.js 22 ile `npm test`, ardından `npm run build` kullanın. Testler gerçek video testi değildir. FFmpeg kurulu ve yayın sunucularına erişimi olan bir ortamda `npm run probe`, listedeki her adresten kısa süreli video karesi çözmeye çalışıp `build/probe.json` üretir. Başarısız sonuçlar bölge/ağ kaynaklı olabilir. `PROBE_REPORT=build/probe.json npm run build` sadece o denemede video karesi çözülen adresleri ekler; hiçbir adres başarılı değilse önceki çıktı korunur. Kısa FFmpeg kontrolü bile sürekli çalışma, doğru kanal görüntüsü veya Nuvio cihazındaki oynatma garantisi değildir. `npm run merge-reports -- rapor1.json rapor2.json` güvenilir kaynaklardan gelen son altı saatlik raporları bilinen kanal/adres çiftleriyle eşleştirir ve en son sonucu `build/merged-probe.json` dosyasına yazar. `PROBE_REPORT=build/merged-probe.json npm run build` ile yalnız olumlu sonuçlar yayınlanır. Eşit zamanlı çelişkilerde temkinli sonuç seçilir; erişim hatası kesin olarak kaynağın bozuk olduğunu göstermez. Kaynağı bilinmeyen raporlara güvenmeyin.

GitHub Actions dosyası bu kontrolü ve Pages dağıtımını planlar, ama **Pages etkin değil** ve zamanlanmış workflow yalnız varsayılan dalda çalışır; bu daldaki statik bağlantıyı otomatik güncellemez. Henüz uzak iş akışı çalıştırılmadı.

Kanal verilerinin kaynağı [Anthology](https://github.com/falsisdev/anthology), lisansı `vendor/anthology/LICENSE` (GPL-3.0). Yayınların erişim ve kullanım hakları ilgili sağlayıcılara bağlıdır.

Bu dalda workflow elle başlatılmak istendiğinde GitHub workflow API 404 döndürdü; test işlemi uzakta çalıştırılmadı. Bölge engeli ekranına yönlenen TLC/DMAX adayları eklenmedi.

## 30 Kasım 2026: sağlayıcı incelemesi

Anthology adreslerinden yönlenen Mahsun ve Selçuk sayfaları açıldı; eski Mahsun kanal ID denemesi geçersiz yanıt verdi ve Selçuk'ta doğrudan oynatılabilir adres doğrulanamadı. Taraftarium API yanıt verdi ancak örnek yayın adresleri bu ortamda HTTP 500 döndürdü; oynatıcı da manifest hatası bildirdi ve site Türkiye bölge kısıtı belirtiyor. Alemdar ve Papaz sayfalarına erişim denemeleri HTTP 500 ile sonuçlandı. Bunlar yayınların başka bir ağda kesinlikle çalışmadığını kanıtlamaz. Daha sonra kullanıcı isteğiyle statik adaylar doğrulanmamış olarak ayrıca eklendi.

FB TV için Anthology kanal kimliği korunarak, [Fenerbahçe'nin resmi canlı sayfasında](https://www.fenerbahce.org/fbtv) görülen doğrudan HLS adresi eklendi. Ana ve medya playlistleri yanıt verdi; segment ve görüntü oynatımı doğrulanamadı. Bu nedenle kaynak yalnızca denenebilecek bir adaydır, çalışıyor garantisi değildir.

Spor sağlayıcıları için son kontrolün ayrıntıları: [spor kontrol raporu](docs/spor-kontrol-2026-11-30.md).
