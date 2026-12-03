# Spor yayınları kontrolü — 30 Kasım 2026

Bu kayıt, yaklaşık 21:00–21:06 UTC arasında sayfa/playlist okuyucusuyla yapılan sınırlı gözlemleri özetler. Sonraki kullanıcı isteği üzerine, aşağıda önceki kontrolde eklenmediği belirtilen bazı spor adresleri de daha sonra doğrulanmamış aday etiketiyle statik eklentiye eklenmiştir; kontrol sonuçları değişmemiştir. Playlist yanıtı, video segmentinin indirildiğini veya çözüldüğünü, doğru içeriğin göründüğünü, izleme hakkını ya da kullanıcı cihazında oynatmayı kanıtlamaz. Bu ortamda yayın sunucularına doğrudan erişim kısıtlıdır; FFmpeg kurulu değildir. Video segmenti denemelerinde okuyucu hata verdi. Aşağıdaki sonuçlar başka ağlarda farklı olabilir.

## Anthology'deki dinamik spor sağlayıcıları

| Kaynak / kanal | Gözlem | Karar |
| --- | --- | --- |
| Taraftarium API: beIN Sports 1–5, Max 1–2, S Sport 1–2 | Kanal sorguları HLS adresi içeren JSON döndürdü. beIN 1, 2, 3, Max 1 ve S Sport 1–2 için örnek HLS istekleri bu ortamda HTTP 500 ile sonuçlandı. | Oynatma ve kanal kimliği doğrulanamadı; yeni adres eklenmedi. |
| Taraftarium: TRT Spor, A Spor, TRT 1 | Kanal sorguları HLS adresi içeren JSON döndürdü. TRT Spor HLS isteği HTTP 500 döndürdü; A Spor ve TRT 1'in Taraftarium HLS adresleri bu turda denenmedi. | Yeni adres eklenmedi; A Spor ve TRT Spor için mevcut ayrı adaylar var. |
| Selçuk / Arda: beIN Sports 1, S Sport | Yönlendirilen kanal sayfaları oyuncu gösterdi, tarayıcı oynatma desteği hakkında uyarı çıktı; doğrudan çalışan HLS çıkarılamadı. | Eklenmedi. |
| Mahsun: beIN Sports 1–5, S Sport 1–2, Tivibu Spor | Anthology'nin eski doğrudan CDN adaylarının istekleri başarısız oldu. Güncel siteye yönlendirme görüldü ancak eski kanal ID sorgusu geçersiz yanıt verdi. | Eklenmedi. |
| Alemdar: beIN Sports 1 | Anthology'deki eski CDN adresi bu ortamda HTTP 500 döndürdü. | Eklenmedi. |
| Papaz | Önceki ana sayfa denemesi HTTP 500 verdi; kanal bazlı HLS bu turda doğrulanmadı. | Eklenmedi. |

Bu sonuçlar, listelenen bütün kanal adreslerinin tek tek oynatma testinden geçtiği anlamına gelmez. Türkiye bölge sınırı, referer, istemci veya ağ koşulları sonucu etkileyebilir. Bazı sitelerin adresleri ve yanıtları hızla değişir.

## Önceden eklenmiş spor kategorisi adayları

Ana HLS playlisti bu kontrolde yanıt veren mevcut adaylar: TRT Spor, TRT Spor Yıldız, A Spor, HT Spor, TV8,5, FB TV, TJK TV, Tay TV, Real Madrid TV, Red Bull TV ve Sport Fishing TV. A Spor, FB TV, TJK TV, Tay TV ve Real Madrid TV için medya playlisti de yanıt verdi. FB TV ve A Spor örnek segmentlerini okuma denemesi HTTP 500 verdi; bu testle video çözülemedi.

TJK TV medya playlistindeki segment adlarında eski tarihli görünen sayısal değerler ve Tay TV playlistinde kontrol saatinden önceki program zamanları gözlendi. Yanıtın önbellekten gelmesi veya yayının gecikmeli olması mümkündür; bu adaylar yalnızca playlist gözlemi olarak tutulmalı ve taze segment/oynatma testiyle ayrıca kontrol edilmelidir. Mevcut statik eklenti bu denemede değiştirilmedi.

## Diğer aramalar

Sports TV'nin kanal alan adındaki iki HLS aday isteği HTTP 500; GS TV için bulunan eski CDN adayı ve CBC Sport için bir aday istek ise başarısız oldu. Bu sonuçlar yayınların her yerde bozuk olduğunu kanıtlamaz. Doğrulanmış yeni spor yayını bulunmadığından bu incelemede yeni yayın eklenmedi.

## Tekrar denemesi: Anthology Kool API (21:07–21:10 UTC)

Anthology'nin `kool_engine.js` ve `kool_catalog.js` dosyalarındaki kanal kimlikleri ve `/live/resolve` yolu kullanılarak aşağıdaki örnekler sorgulandı. API'nin `live: true` alanı veya kanal adı tek başına oynatma kanıtı değildir. Kool'un yayın lisansı bu kontrolle doğrulanmadı.

| Kanal / havuz varyantı | API yanıtı | Dönen adrese HLS isteği |
| --- | --- | --- |
| beIN Sports 1 H265 / 1 | URL içeren JSON | Playlist yanıtı |
| beIN Sports 2 UHD / 1 | URL içeren JSON | Playlist yanıtı |
| beIN Sports 3 UHD / 1 | URL içeren JSON | İstek başarısız |
| beIN Sports 3 / 7 | URL içeren JSON | Playlist yanıtı; tek segment listelenmiş |
| beIN Sports 4 UHD / 1 | URL içeren JSON | Playlist yanıtı |
| beIN Sports 5 FHD / 1 | URL içeren JSON | İstek başarısız |
| beIN Sports 5 / 6 | URL içeren JSON | Playlist yanıtı |
| S Sport 1 UHD / 1 | URL içeren JSON | Playlist yanıtı |
| S Sport 2 UHD / 1 | URL içeren JSON | İstek başarısız |
| S Sport 2 HD / 7 | URL içeren JSON | Playlist yanıtı; iki segment listelenmiş |
| Tivibu Spor 1 FHD / 1 | URL içeren JSON | Playlist yanıtı |
| beIN Sports Haber HD / 1 | URL içeren JSON | Playlist yanıtı |
| İdman TV HD / 1 | URL içeren JSON | Playlist yanıtı |

beIN 1 ve beIN 2 örneklerinde tekrar API çağrısı farklı, uzun ve anlamı belirsiz yol bileşenlerine sahip adresler üretti. Bunların erişim yetkisi veya süre sınırlaması taşıyıp taşımadığı ve paylaşım izni bilinmiyor; statik GitHub çıktısına yazılmadı. Kool `/live/play` için bu turdaki sayfa okuyucu denemesi başarısız oldu; bunun video oynatıcısındaki davranışı gösterdiği varsayılamaz. API JSON'u doğrudan video playlisti değildir ve statik eklenti, oyuncu isteği sırasında onu kendi başına çözüp yeni URL üretemez.

beIN 1 ve beIN 2 playlistlerinde listelenen örnek video segmentlerini okuma girişimleri HTTP 500 döndürdü; görüntü/kare ve kanal kimliği doğrulanamadı. Bu nedenle bu adaylar eklentiye eklenmedi. Diğer kanallar ve havuzlar bu tabloda yer almadıkları için denenmiş sayılmamalıdır.
