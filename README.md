# Türkgen TV — tamamlanmamış önizleme

Bu statik Stremio uyumlu eklentinin kanal kataloğu [Anthology](https://github.com/falsisdev/anthology) listesinin `bc4f891fb6ac0b888674cf5660d2026b3bc97ba6` sürümündeki 388 kanalına dayanır. TürkSinema, NetTV ve önceki Türkmen TV veri ve üretim yolu kaldırıldı. S1, S2 vb. kullanıcı tarafından seçilen alternatiflerdir; otomatik geçiş yoktur.

**Tüm yayınlar çalışır değildir ve proje tamamlanmamıştır.** 30 Kasım 2026'da Anthology listesinden seçilen 41 kanalın 44 adresi HLS playlist yanıtı verdi; bu, yayın segmentinin alınabildiği veya videonun oynadığı anlamına gelmez. Geri kalan 347 kanalın bu sürümde kaynağı yoktur. S1 ve S2 aynı sağlayıcının farklı varyantları olabilir; bağımsız yedek değildir. Adresler, yetkiler ve bölgesel koşullar değişebilir. Nuvio cihazında uyum ve oynatma denenmedi. Tarayıcıdaki TRT 1, TGRT Haber ve Beyaz TV HLS oynatma denemesi ağın bağlantıyı kapatması nedeniyle başarısız oldu; bu, söz konusu yayınların kullanıcının ağında da bozuk olduğunu göstermez.

`data/playlist-checks.json` yalnız bireysel playlist gözlemlerini içerir. `addon/` bu gözlemlerle oluşturulan **statik** anlık görüntüdür ve kendiliğinden güncellenmez. Daha fazla kaynak eklenmeden önce her URL için kanal eşleşmesi, erişim izni ve oynatma kontrolü yapılmalıdır; kişisel hesap bilgileri veya kalıcı olmayan yetkilendirme tokenları eklenmemelidir.

## Kontrol ve derleme

Node.js 22 ile `npm test`, ardından `npm run build` kullanın. Testler gerçek video testi değildir. FFmpeg kurulu ve yayın sunucularına erişimi olan bir ortamda `npm run probe`, listedeki her adresten kısa süreli video karesi çözmeye çalışıp `build/probe.json` üretir. Başarısız sonuçlar bölge/ağ kaynaklı olabilir. `PROBE_REPORT=build/probe.json npm run build` sadece o denemede video karesi çözülen adresleri ekler; hiçbir adres başarılı değilse önceki çıktı korunur. Kısa FFmpeg kontrolü bile sürekli çalışma veya Nuvio cihazındaki oynatma garantisi değildir.

GitHub Actions dosyası bu kontrolü ve Pages dağıtımını planlar, ama **Pages etkin değil** ve zamanlanmış workflow yalnız varsayılan dalda çalışır; bu daldaki statik bağlantıyı otomatik güncellemez. Henüz uzak iş akışı çalıştırılmadı.

Kanal verilerinin kaynağı [Anthology](https://github.com/falsisdev/anthology), lisansı `vendor/anthology/LICENSE` (GPL-3.0). Yayınların erişim ve kullanım hakları ilgili sağlayıcılara bağlıdır.
