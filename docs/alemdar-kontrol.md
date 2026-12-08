# Alemdar Sport kontrolü

Anthology'nin `bc4f891fb6ac0b888674cf5660d2026b3bc97ba6` sürümünde çözücü, site üzerindeki `/channel.php?id=...` sayfasından `flotfUrl` içindeki HLS adresini okumayı ve CDN şablonunu diğer kanal ID'leriyle kullanmayı deniyor. Bu turda sitenin ana sayfası HTTP 500 sonucu verdi; önceki kanal sayfası isteği de HTTP 500 ile sonuçlanmıştı. Güncel şablon çıkarılamadı.

Envanterde Anthology'den gelen 26 kanal-adres eşlemesi, 18 benzersiz Alemdar adresi içeriyordu. TRT Spor, TRT Spor Yıldız, A Spor; beIN 1–5 ve Max 1–2; S Sport 1–2; Tivibu 1–4 ve Spor Smart 1–2 için 18 adres ayrı ayrı denendi. Sayfa getirme aracının bu adreslerin her biri için döndürdüğü sonuç HTTP 500 oldu; bu kodun kaynak sunucudan mı aracıdan mı geldiği belli değil.

FFmpeg 9.0.2 ile 18 benzersiz adresin her biri, kaydedilmiş Origin/Referer başlıklarıyla normal ve standart dışı HLS segment uzantılarına izin veren denemeyle iki kez sınandı: **0 video karesi, 18 sonuçsuz adres**. Her iki denemedeki hata genel `connection-or-io` sınıfındaydı. Çalışma ortamının ağ erişimi kısıtlı olduğundan, bu sonuçlar başka bir ağdaki erişim hakkında kesin hüküm değildir.

Anthology'deki aynı `ssport1` adresi S Sport yanında yedi ayrı S Sport Plus kanalına da atanmıştı. Bu kanalların gerçekten aynı yayın olduğunu doğrulayan kanıt olmadığından, Plus kanal eşlemeleri araştırma envanterinden çıkarıldı; S Sport adayı kaldı. Tivibu genel ve Tivibu 1 eşlemesinin de aynı adrese işaret ettiği görüldü; bunların doğru kanal kimlikleri de henüz doğrulanmadı. Kısa bir video testi tek başına kanal eşleşmesi veya cihaz uyumluluğunu kanıtlamaz.

Eklentinin yayın çıktısına yeni adres eklenmedi: güncel çıktıda 388 kanal ve 0 yayın bulunuyor. İnceleme testleri `npm test` ile çalıştırılabilir. Türkiye'de yayınlara ulaşan bir ortamdan güncel `npm run probe` raporu sonraki kontrol için kullanılabilir; rapor taze olmalı, hassas bilgiler paylaşılmamalıdır.
