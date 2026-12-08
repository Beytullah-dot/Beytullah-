# Ortak atölye: eşzamanlı üretim ve iptal akışı

8 Aralık 2026. Karşılaştırılan canlı taban:
`95ffb0b4dacefe373f107566d6f349a7f6bc5ebe` (PR #68).

Test, WebKit'te iki ayrı tarayıcı profiliyle uygulamanın kendi giriş ekranını,
kesim Worker'ını, onay düğmesini ve stok ekranını çalıştırır. İki oturum da
yalnız sentetik verilidir. API yanıtları test tarafından üretilir; gerçek
Supabase, e-posta, hesap ve stok trafiği engellenir. Ayrı
`tests/cloud-production-race.cjs` testi izole PostgreSQL kilitleme ve sürüm
kontrolünün kanıtıdır; bu tarayıcı senaryosu sunucu güvenlik testi değildir.

| Durum | Doğrulanmış davranış |
|---|---|
| İki profil aynı son levhayı aynı sürümle onayladı | 2 istek, 1 kabul, 1 eski-sürüm reddi. Stok 1→0, sürüm 5→6, 2 yeni artık ve tek üretim kaydı. |
| Eski-sürüm reddinden sonra stok alındı | İki profil de güncel stoğu gördü. Reddedilen plan geçersizleşti; görünür uyarı yeniden hesaplama istedi. Eşitleme yeni bir üretim isteği göndermedi. |
| İlk eşitleme de başarısız | Eski onay düğmesi kapalı kaldı. Açık uyarı önce eşitleme istedi; elle eşitleme iki profili aynı stokta buluşturdu. |
| İptal sonrası ek maliyet yeniden girildi | Henüz gönderilmemiş taslak iptal edildi. Yeni işlemde eklenen 12,50 sentetik birim ve açıklama sunucu isteğinde yer aldı. |
| Yerel moda dönüldü | Her profil kendi yerel stokuna döndü; ortak stok ve kayıtlar yerel kopyanın üzerine yazılmadı. |

Önceki sürümü aynı senaryo ile çalıştırınca yeniden eşitleme çakışma
uyarısını görünmez yapıyordu; iptalden sonra girilen 12,50 birim yerine
eski 0,00 birim gönderiliyordu. Düzeltmeler yalnız istemcide; sunucu
şeması ve gerçek veriler değişmedi. Gönderilmiş bir isteğin kimliği
yalnız yeni bir onay dialogu iptal edildi diye atılmaz. Yanıtı kaybolan
başarılı üretim ile kesin reddedilmiş üretimin ayrımı, ayrı test
senaryosudur.

## Tekrar

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory docs
# Başka bir terminalden:
node tests/stage2/shared-cloud-browser.cjs
BEY_CLOUD_REFRESH_FAILURE=1 node tests/stage2/shared-cloud-browser.cjs
# Önceki uygulama içeriğini sunarken:
BEY_CLOUD_OBSERVE_BASELINE=1 node tests/stage2/shared-cloud-browser.cjs
```

GitHub WebKit işi `shared-cloud-browser-evidence` adıyla iki JSON
çıktısını kaydeder. Gerçek iPhone/Safari, gerçek iki kullanıcı ve canlı
Supabase saha kabulü açık kalır.
