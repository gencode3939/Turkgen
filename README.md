# Türkmen TV — kısmi önizleme

Bu statik Stremio uyumlu eklenti **TürkSinema deposundaki bütün canlı TV paketlerinin dönüştürülmüş hali değildir**. Şimdilik SeyirTURK paketinin kullandığı [Türkçe IPTV listesindeki](https://iptv-org.github.io/iptv/languages/tur.m3u) `tvg-id` değeri `.tr` ile biten, doğrudan M3U8 adresleri aday olarak eklenir. NetTV listesinden yalnızca mevcut kanallarla benzersiz, tam isim eşleşmesi olan doğrudan adresler alternatif olarak eklenir. Aynı kanalın farklı adresleri S1, S2 diye sıralanır. Bu etiketler **otomatik geçiş veya doğrulanmış oynatma anlamına gelmez**; kaynak kullanıcı tarafından seçilir. Adreslerin erişimi, video segmentleri, yayın hakları ve Nuvio cihazındaki oynatma doğrulanmadı. Bölge/istemci kısıtları, HTTPS, başlık gereksinimleri ve sağlayıcı değişiklikleri nedeniyle çalışmayabilir.

NetTV yalnız kısmen dahildir; Catcast, InatBox, RecTV, NewTVLive ve diğer paketler bu çıktıya **dahil değildir**. AileTV kişisel M3U bilgisi kullanabilir; hiçbir kişisel bilgi eklenmez. CloudStream'in `.cs3` dosyaları statik eklenti olarak doğrudan çalışmaz; bazıları dinamik çözümleme gerektirir. Anthology ve Kool kaynakları bu sürümden çıkarıldı.

## Üretim ve güncellik

Node.js 22 ile `PLAYLIST=build/tur.m3u npm run build` kullanın. Önce yukarıdaki adresi `build/tur.m3u` dosyasına indirin. NetTV alternatifleri için paket tarafından kullanılan [listeyi](https://github.com/Adnan4161/TvCanli41) `build/nettv.m3u` dosyasına indirin; bu dosya yoksa sadece SeyirTURK adayları üretilir. `npm test` oynatma değil, ayrıştırma testidir. Yayınlama iş akışı listeyi indirip altı saatte bir GitHub Pages'e dağıtmak üzere yapılandırılmıştır; **Pages etkinleştirilmedikçe ve iş akışı varsayılan dalda çalışmadıkça otomatik yayın gerçekleşmez**. Daldaki `addon/` yalnız üretildiği andaki statik anlık görüntüdür; kendi kendine yenilenmez.

Kaynak listesi: [iptv-org/iptv](https://github.com/iptv-org/iptv), [The Unlicense](https://github.com/iptv-org/iptv/blob/master/LICENSE). Sağlayıcı URL'si, TürkSinema `SeyirTURK.cs3` paketinde bulunmuştur. Bu proje kaynak dosyaları depo lisansına tabidir.

30 Kasım 2026 kontrolünde TRT 1, TGRT Haber S1/S2 ve Beyaz TV NetTV adresleri HLS playlist yanıtı verdi; Beyaz TV SeyirTURK adresi HTTP 500 döndüğü için 24 saatliğine dışlandı. Bu yalnızca sınırlı playlist kontrolüdür; video oynatma testi değildir. Dışlama kayıtları `data/temporarily-excluded.json` içindedir ve süreleri dolunca yeniden aday olabilirler.
