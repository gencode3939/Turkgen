# Turkgen Canlı TV

Anthology'nin canlı TV kanal listesi ve mevcut yayın kayıtları temel alınarak hazırlanmış,
Nuvio'nun **Eklentiler / Addons** bölümüne eklenebilen statik katalog + yayın
eklentisi. Ayrı uygulama, panel, AI anahtarı veya yerel sunucu gerektirmez.
Film/dizi sağlayıcıları dahil değildir.

## Nuvio kurulumu

Turkgen'in mevcut daldan sunulan **statik anlık görüntü** adresi:

```text
https://raw.githubusercontent.com/gencode3939/Turkgen/arena/c0207d86-turkgen/addon/manifest.json
```

Nuvio'da **Eklentiler / Addons → Eklenti ekle** bölümüne girin. Bu adres bir
Stremio uyumlu addon manifestidir; **Pluginler → Depo Ekle** bölümü için
olan JavaScript plugin manifesti değildir. Kod, katalog ve yayınlar bu dalda
`addon/` altında sunulur. Bu görüntü otomatik güncellenmez; geçici bağlantılar
süresi dolduğunda çalışmayabilir. Tüm kanallarda veya tüm bölgelerde oynatma
garantisi yoktur. Gerçek oynatmayı kullandığınız cihaz ve ağda kontrol edin.

Otomatik yayın için planlanan GitHub Pages adresi:
`https://gencode3939.github.io/Turkgen/manifest.json`. Pages etkinleştirilip
başarılı dağıtım yapılmadan bu adres kullanılamaz.

Yayınlama tamamlanana kadar upstream Anthology'nin mevcut eklentisi kullanılabilir:
`https://falsisdev.github.io/anthology/stremio/manifest.json`.
Bu üçüncü taraf adresi Turkgen'e ait değildir.

## Yayınlama ve güncelleme

1. Değişiklikleri deponun varsayılan dalına alın.
2. GitHub deposunda **Settings → Pages → Build and deployment → Source**
   seçeneğini **GitHub Actions** yapın.
3. **Actions → Canlı TV eklentisini yayınla → Run workflow** ile çalıştırın ve
   `github-pages` dağıtımının başarılı olduğundan emin olun. Ardından yukarıdaki
   adresi Nuvio'ya ekleyin.

Pages iş akışı, etkinleştirildikten ve varsayılan dala alındıktan sonra her altı saatte bir çalışır; yukarıdaki ham GitHub anlık görüntüsünü otomatik güncellemez. Her çalışmada
Anthology'nin güncel `main` listesini ve Kool'un Türkiye kanal kataloğunu alır.
Kanalları kesin kimliklerle eşleştirir, eşleşmeyen yeni Türkiye kanallarını
kataloğa ekler ve Kool'un yayın çözümleme servisinden doğrudan HLS adayları
ister. Kool kataloğu erişilemezse Anthology'nin kayıtlı Kool kataloğuna döner.
Kaynaklar aynı kanal için birleştirilir; eşleşmeyen veya çözülmeyen yer
tutucular yayın adresi gibi gösterilmez. Derleme sonucu `kool-raporu.json`
kaç adayın çözümlendiğini gösterir; bu sayı başarılı oynatma sayısı değildir.

Bu **sunucusuz** yöntemde yayın kullanıcı cihazından kaynağa doğrudan bağlanır;
bölgesel veya ağ engelini aşmaz. GitHub Pages geçici URL'leri en fazla altı
saatlik aralıklarla yeniler, her oynatmada yeniden çözüm yapamaz. Süresi dolan,
cihaz veya IP'ye bağlı olan ya da kısıtlı bir adrese yönelen akışlar
çalışmayabilir. Tüm bölgelerde VPN'siz oynatma garanti edilemez. Çerez veya
Authorization başlıkları kaydedilmez; ancak yayın URL'lerinin kendisi geçici
imzalar içerebilir ve eklenti yayımlandığında herkes tarafından görülebilir.

Dağıtımdan önce, her benzersiz doğrudan `.m3u8` adresine en fazla **bir GET
isteği** gönderilir. Yönlendirme izlenmez; kontrol, HLS listesi başlangıcındaki
etiketlerle sınırlıdır, video parçaları indirilmez. Başka sayfa adresini sorgu
parametresi olarak alan proxy bağlantıları ve `.m3u8` dışı adresler atlanır.
Sonuçlar `kontrol-raporu.json` dosyasındadır; raporda adres veya token yazılmaz.
HLS listesi alınması oynatmayı **kanıtlamaz**; hatalar ve yönlendirmeler
belirsizdir, bu yüzden adresler silinmez. Kontrol bir sonraki çalışmada tekrarlanır.

`data/site-updates.json` iki kaynağın gözlemlenen yeni site adresini içerir.
Bunlar yayın adresi değildir; yalnız `kaynaklar.json` içinde gösterilir, yayın
listesine eklenmez. Kayıt yedi gün sonra veya upstream adresi değişirse devreden
çıkar. Güncel test kapsamı ve kısıtları `docs/kontrol-notlari.md` dosyasındadır.

**Önemli sınırlar:** Yeni siteyi internette bağımsız aramaz; kaynakların kendi
katalog ve çözümleme servislerine bağlıdır. Site sayfalarını incelemez. Bu nedenle tüm kanalların çalışması garanti edilemez. Bağlantılar
süresi dolmuş olabilir, coğrafi kısıtlamalar veya yetkilendirme isteyebilir.
GitHub Actions/Pages etkinleştirilmediyse veya iş akışı başarısızsa adres
güncellenmez. Reklamlar kaldırılmaz, DRM aşılmaz. Yalnızca erişim yetkiniz olan
yayınları kullanın.

## Ham bağlantının güncellenmesi

`addon/`, Pages erişimi yokken kurulum bağlantısının çalışabilmesi için Git'te
tutulan üretilmiş statik çıktıdır. Kaynaklardan yeniden üretmek için Kool
yenilemesi ve `ADDON_OUT=addon` ile derleme yapıp bu dala commit/push gerekir.
Canlı kaynaklara erişim olmadan oluşan görüntü Kool akışlarını yenileyemez;
GitHub Actions/Pages dağıtımı bu dosyaları bu dala otomatik yazmaz.

## Geliştirme ve test

Katalog derleme ve birim testleri için Node.js 20 veya üzeri yeterlidir;
isteğe bağlı tarayıcı aracı için npm paketleri ve Chromium gerekir:

```sh
node --test test/*.test.js
node scripts/build-addon.js
```

İkinci komut kayıtlı Anthology anlık görüntüsünden `build/addon/` klasörünü
üretir. Güncel upstream kayıtlarıyla üretmek için Anthology deposunu ayrı bir
dizine indirin; ardından erişim izni olan bir ağdan kontrolü çalıştırabilirsiniz:

```sh
ANTHOLOGY_DIR=/path/to/anthology node scripts/refresh-kool.js
ANTHOLOGY_DIR=/path/to/anthology node scripts/build-addon.js
node scripts/check-streams.js
```

## Reklam engelleyerek isteğe bağlı tarayıcı denemesi

Bu araç, ayrı bir ağ erişimi olan bilgisayarda **tek bir kanalı** dener; tüm
kanalları otomatik keşfetmez. Yalnız Anthology'deki kaynaklara ait, kullanma
hakkınız olan sayfaları açın. Çerez veya hesap bilgilerini eklentiye taşımaz.

```sh
npm ci
npx playwright install chromium  # Linux'ta ayrıca sistem kütüphaneleri gerekebilir
mkdir -p build
curl -fsSL https://raw.githubusercontent.com/easylist/easylist/master/easylist/easylist_general_block.txt -o build/easylist.txt
npm run capture -- --id tv:TRT1.tr --url 'https://SITE_ADRESI' --filters build/easylist.txt
node scripts/build-addon.js
```

`--url` alanına kanalın gerçek kaynak sayfasını yazın. Araç Ghostery ve
EasyList'in ağ filtreleriyle sayfayı açar; bir video ilerler ve tek bir HLS
playlist yanıtı görülürse adres `build/captured-streams.json` dosyasına
kaydedilir. Birden çok aday veya oynatma başarısızlığı durumunda kayıt yapılmaz.
Tek HLS yanıtı ve ilerleyen video, ikisinin ilişkili olduğunu veya Nuvio'da
oynayacağını kesin olarak kanıtlamaz. DRM, giriş gereksinimleri, oynatıcı
etkileşimleri, coğrafi engeller veya token süresi nedeniyle başarısız olabilir.
Reklam engelleyici tüm reklamları kaldırmaz ve yayın içine gömülü reklamları
kesmez. Kayıtlı adresin sorgusunda gizli veya kısa ömürlü token bulunabilir;
`build/` Git'e alınmaz. Derleme bu dosyayı varsa okur; Pages iş akışı ise bu
**yerel dosyayı görmez** ve otomatik olarak yayınlamaz. Adresleri paylaşmadan
önce izin ve gizlilik durumunu kontrol edin.

Bu ortamda Chromium gerekli kütüphanelerle başlatıldı ve Ghostery bir yerel
örnek sayfada sınandı. Ancak yayın sitelerine ağ bağlantısı kapatıldığı için
tarayıcıyla gerçek oynatma testi gerçekleştirilemedi. Ayrıntılar
`docs/tarayici-denemesi.md` dosyasındadır.

Kaynak ve lisans notları `vendor/anthology-live/README.md` içindedir. Bu depoda
upstream'in GPL-3.0 lisans dosyası korunmuştur; upstream `package.json` içindeki
MIT bildirimi ile arasındaki farklılık ayrıca belirtilmiştir.
