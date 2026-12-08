# Ortak stokta üretim yanıtı kaybolduğunda

Taban: `ae38547137d11aaebc56ba5f75f15b9ab9a336be` (PR #69). İki levhalık sentetik atölyede ilk onay sunucuda kaydedildi, ancak HTTP yanıtı kesildi. Baz sürüm stoğu eşitledi; aynı proje yeniden hesaplanıp onaylanınca farklı kimlikle ikinci levhayı düşebildi: 2 istek, 2 işlem, 2 kayıt, stok 2→0.

Bu değişiklik, üretim isteğinin işlem kimliğini ve tam içeriğini gönderimden önce bu sekmenin `sessionStorage` alanına yazar. Kayıt sunucu, oturum hesabı ve atölye ile ayrılır; yerel stok veya maliyet defterine yazılmaz. Yazılamazsa üretim gönderilmez. Sunucudaki tamamlanmış üretim kaydının tam kimliği eşleşince geçici kayıt silinir. Yalnız stok sayısının değişmesi veya arşivde kaydın görünmemesi sonuç kanıtı değildir. Gerekirse kullanıcı aynı isteği onaylayarak tekrar yollar; eşitleme ve otomatik sorgular üretim isteği tekrar etmez.

| İzole WebKit senaryosu | Beklenen |
|---|---|
| Sunucu yazdı, yanıt koptu | Eşitleme arşiv kaydını bulur; 1 istek, 1 işlem |
| Sunucu yazdı, yanıt ve eşitleme koptu | Aynı sekmede yenileme ve hesap değişimi sonrası yalnız ilk hesap eski isteği tekrar yollayabilir; 2 istek, 1 işlem |
| Sunucuya işlem ulaşmadan yanıt 502 oldu | Aynı istek açık onayla işlenir; 2 istek, 1 işlem |
| Sunucu onayı geldi, eşitleme başarısız oldu | Güncel kayıt görülene kadar yeni üretim durur; 1 istek, 1 işlem |

Her senaryonun sonunda: stok 2→1, sürüm 5→6, 1 üretim/maliyet kaydı, 2 artık, yerel envanter değişmez. Ayrı iki profilli stok yarışında gerçek PostgreSQL kilidi ve sürüm koruması CI'da test edilir; PostgreSQL smoke testi aynı işlem kimliğine dönen yazısız tekrar yanıtını kapsar. Bu testler gerçek fiziksel iPhone, iki insanla saha kabulü veya canlı veritabanı testi değildir. Kurtarma sekme kapatılıp başka sekmeye/cihaza geçildiğinde garanti edilmez.

Tekrar: `python3 -m http.server 8765 --directory docs` ve `BEY_CLOUD_RECOVERY=snapshot|replay|not-committed|ack node tests/stage2/shared-cloud-browser.cjs` (bir senaryo seç). Baz: aynı komut, sunucuda PR #69'un `docs` içeriği, `BEY_CLOUD_RECOVERY=snapshot BEY_CLOUD_OBSERVE_BASELINE=1`.
