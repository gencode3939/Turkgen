# Spor yayınları: yeniden deneme

Mahsun Sports'un giriş sayfası 63 numaralı alan adına bağlantı veriyor. O sayfada oynatıcı açıldı ancak “Geçersiz veya eksik id parametresi” görüldü. Anthology'nin eski Mahsun beIN 1 ve S Sport 1 playlist adaylarına yapılan istekler başarısız oldu. Mahsun AMP sayfasında kanal isimlerinin listelenmesi, bunların oynadığını veya doğrudan yayın adresi olduğunu kanıtlamaz.

Taraftarium API beIN 1 için daha önce kaydedilmiş playlist adresini verdi; playlist yanıtı segment adları içeriyordu. Taraftarium sayfası `manifestLoadError` gösterdi. Selçuk kanal sayfası görüntülendi ancak oynatıcı destek uyarısı verdi. Alemdar ve Papaz sayfa denemeleri HTTP 500 ile sonuçlandı. Kool çözümleyicisi adres döndürdü; bu adresin içerik, süre ve erişim koşulları doğrulanmadı ve statik eklentiye eklenmedi.

Yeniden çalıştırılan FFmpeg kontrolü, spor kanalları da dahil **186 adayın her birini iki kez** denedi; video karesi çözülen adres bulunamadı. İlk ve ikinci denemelerin tümü `connection-or-io` genel hata kategorisine düştü. Bu sınıflandırma kesin neden belirlemez ve kaynakların başka ağlarda bozuk olduğunu kanıtlamaz. İlk deneme normal, ikinci deneme standart dışı segment uzantılarına izin vererek yapıldı. Ağ kısıtları nedeniyle doğru kanal ve gerçek oynatma doğrulanamadı.

GitHub deposunun varsayılan dalındaki workflow listesi boş ve Pages etkin değil; uzaktan kontrol veya otomatik dağıtımın çalıştığı varsayılmamalıdır. Statik eklentide doğrulanmış kaynak sayısı bu denemede hâlâ sıfırdır. Hiçbir kaynak çalışıyor diye yeniden eklenmedi.
