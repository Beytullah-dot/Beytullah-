# Yerel üretim kaydı ve arşiv PDF kabulü

8 Aralık 2026. Karşılaştırılan canlı taban: `c908059187e3618550a018f2bd6f3daf3f05926e` (PR #67).
iPhone 13 profiliyle otomatik WebKit; yeni tarayıcı profili, yalnız
yerel test sunucusu ve sentetik envanter. PDF bağımlılığı sabit paket
sürümünden yerelde sağlanır. Dış ağ ve gerçek hesap/üretim erişimi yoktur.

| Doğrulanan davranış | Sentetik sonuç |
|---|---|
| Plan hesaplanınca ya da onay iptal edilince | Tam stok 2'de, mevcut artık kullanılabilir; üretim kaydı yok. |
| Tarayıcı asıl envanter kaydını reddedince | Tam stok, artık, maliyet ve üretim geçmişinin hiçbiri değişmedi. |
| Üretim gerçekten onaylanınca | Tam stok 2→1; eski bir artık kullanıldı, 4 yeni artık raf bilgisiyle kaydedildi. Tek üretim ve bağlantılı hareketler. |
| İkinci onay ve sayfa yenileme | Aynı işlem tekrar düşmedi. Proje önbelleğine yazım bilinçli engellense de yeniden yüklemede yetkili envanter 1 gösterdi. |
| Maliyet ve arşiv | 151,00 TL kullanılan stok değeri; 108,35 TL kayıtlı artık; 42,65 TL net malzeme, 12,50 TL ek ve 55,15 TL toplam. Açık projeyi değiştirdikten sonra arşiv PDF eski parçaları, kesim sırasını ve maliyeti korudu; dışa aktarım stok yazmadı. |

**Düzeltilen PDF sorunu:** Eski sürümde ikinci stokun başlığı ilk
sayfanın sonunda tek başına kalıyor, çizim ikinci sayfada başlıyordu.
Başlık, ölçüler ve çizim artık birlikte sayfalanır. İki A4 sayfa
önce/sonra çizildi ve görsel incelendi. Uzun parça ve kesim listeleri
yine normal şekilde sonraki sayfaya geçebilir. Eski kaynakta yeni
regresyon testi tam olarak ayrılan başlık nedeniyle kalır; düzeltilen
kaynakta geçer.

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory docs
# Başka bir terminalde (Playwright, WebKit, pdfmake ve pdf-parse kurulu):
node tests/stage2/local-production-browser.cjs
```

GitHub WebKit iş akışı, sentetik `archive.pdf` ve `evidence.json` çıktılarını
`local-production-browser-evidence` olarak saklar. Bu; fiziksel iPhone
Safari/Web Share, ortak atölyede iki gerçek kullanıcı veya canlı
Supabase server guard kurulumu için kabul kanıtı değildir.
