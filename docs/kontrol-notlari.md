# Kaynak kontrolü — 30 Kasım 2026

Web sayfası getirme aracıyla, ekli Anthology listesindeki TRT 1 (ana ve yedek),
ATV, Kanal D, Show TV, TV8, TRT Türk, TRT World, TRT Spor, A Spor ve Kanal 7
adreslerinden HLS biçiminde playlist yanıtı alındı. TRT 2 için istek başarısız
oldu. Bu kontrol medya parçalarını veya görüntü/sesi oynatmayı sınamaz; diğer
kanallar da bu denemede tek tek doğrulanmış değildir. Yanıtlar coğrafyaya,
zamana, başlıklara ve erişim iznine göre değişebilir.

Anthology'nin `selcuksporkral2.cc` adresi web aracında
`selcuksporizle4.online` adresine, `mahsunsports58.xyz` ise `mahsunsports.xyz`
adresine yönlendi. Bu gözlemler `data/site-updates.json` içinde süre sınırlı
kayıtlardır; sitelerin kendileri video akışı değildir. Taraftarium sayfası
Türkiye dışındaki oynatıcıya manifest yükleme hatası gösterdi. Alemdar ve
Papaz sayfaları alınamadı; Kool sayfası göründü ancak yayın çıkarılamadı.
Hiçbir yeni site adresi doğrudan yayın URL'si olarak eklenmedi.

Çalışma ortamı, Playwright/Chromium'dan bu yayın sunucularına bağlantıyı
kapatmaktadır. Dolayısıyla bu rapor Nuvio'da gerçek oynatma testi değildir.

## Kool doğrudan erişim denemesi

30 Kasım 2026'da web aracı üzerinden Kool Türkiye kataloğu alındı ve TRT 1
varyantı için Kool çözümleme servisi bir HLS adresi döndürdü. Bu adresin HLS
playlist yanıtı da alındı; medya parçaları ve Nuvio'da oynatma sınanmadı.
Bu tek örnek diğer kanallar, kullanıcı ağları veya ülkeleri için erişim
garantisi değildir. Geçici adres rapora kaydedilmedi.
