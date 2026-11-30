# Tarayıcı ve reklam engelleme denemesi — 30 Kasım 2026

- Playwright ile Chromium çalıştırıldı. Gerekli NSS/NSPR kütüphaneleri,
  kullanılan Chromium paketinin beraberindeki arşivden çıkarıldı.
- Ghostery Playwright reklam engelleyicisi ve EasyList'in ağ engelleme
  kuralları kullanıldı. Yerel örnek sayfada normal bir betik çalıştı,
  reklam örneği ise engellendi. Bu, her reklamın engelleneceği anlamına gelmez.
- Anthology yapılandırmasındaki Taraftarium, Arda/Selçuk, Alemdar, Mahsun,
  Papaz ve Kool adresleri Chromium'da denenince her biri
  `net::ERR_CONNECTION_CLOSED` hatası verdi. Çalışma ortamının dış ağ
  kısıtlaması yüzünden hiçbir sayfa açılmadı; yayın oynatılmadı ve yeni
  yayın adresi kaydedilmedi. Bu sonuç sitelerin kendilerinin kapalı olduğunu
  kanıtlamaz.
- `scripts/capture-stream.js`, kaynaklara erişimi olan bir bilgisayarda
  isteğe bağlı olarak denenebilir. Kurulumu ve sınırları ana README'dedir.
