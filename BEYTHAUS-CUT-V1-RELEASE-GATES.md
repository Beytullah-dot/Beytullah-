# Beythaus Cut v1 — teslim ve saha kapıları

8 Aralık 2026. Hedef, her girdi için kanıtlı optimum değil; üzerinde anlaşılmış kapsamda fiziksel olarak uygulanabilir, ölçülü ve güvenli üretim. Dayanaklar: [motor kabulü](BEYTHAUS-CUT-ENGINE-CAPACITY-ACCEPTANCE.md), [yol haritası](BEYTHAUS-CUT-RELEASE-ROADMAP.md) ve [devir kaydı](BEYTHAUS-CUT-HANDOFF.md).

| Kapı | Durum | Kanıt / sınır |
|---|---|---|
| A. Kesim motoru | **Geçti: sabit ticari örneklem** | [40 sentetik proje, iki hedef](tests/stage2/results/commercial-acceptance-20261207.json): 80/80 tam ve fiziksel; 39/40 projede levha referansına eşit veya daha iyi; maliyet referansına p95 fark %1,70. Genel optimum garantisi yok; önceki 12 yeni zor sentetik iş tam çözülemedi. |
| B. Ölçek, mobil ve çevrimdışı çalışma | **Geçti: izole tarayıcı** | 400 parça / 25 levha örneği, asenkron hesap ve iptal, önceki yanıtın reddi ve çevrimdışı yeni hesap. [WebKit CI](https://github.com/Beytullah-dot/Beytullah-/actions/runs/47989301717). 25 levha giriş tavanı değildir. Fiziksel iPhone ölçümü açık. |
| C. Ortak stok ve sunucuda fiziksel denetim | **Geçti: izole PostgreSQL ve sentetik API** | [İki hesap simülasyonu](tests/stage2/SHARED-CLOUD-RESULTS.md), [kesinti sonrası kurtarma](tests/stage2/CLOUD-PRODUCTION-RECOVERY.md), [şema geçişi ve geri alma provası](tests/CLOUD-GUARD-ROLLOUT.md). Canlı sunucuya yeni koruma yüklenmedi; iki gerçek kullanıcı kabulü açık. |
| D. Yerel üretim, arşiv PDF ve yayın | **Geçti: izole üretim/PDF ve canlı dosya kontrolü** | [Yerel üretim zinciri](tests/stage2/LOCAL-PRODUCTION-RESULTS.md): iptalde veya depolama hatasında kayıt yok; onayda tek stok düşümü, tek maliyet ve arşiv PDF. [PR #70 Pages](https://github.com/Beytullah-dot/Beytullah-/actions/runs/47989301181): altı canlı dosya aynı commit ile bayt düzeyinde eşleşti. [PDF paylaşım regresyonu](tests/stage2/PDF-SHARE-RESULTS.md): plan ve arşivde toplam 10 tarayıcı senaryosu. Gerçek iOS paylaşım ekranı ve Dosyalar'a kaydetme ayrı açık. |
| E. Gerçek saha kabulü | **Açık; otomatik test bunun yerine geçmez** | [iPhone/iki kullanıcı kontrol listesi](tests/SAFARI-UAT-CHECKLIST.md). Fiziksel iPhone Safari’de indirme, paylaşım ve çevrimdışı geri dönüş; iki gerçek hesapla ayrı test ortamında son levha çakışması; canlı sunucu değişikliği için uygun yetki ve güvenli geçiş kararı. |

İlk saha adımı stok riski taşımaz: fiziksel iPhone’da yerel örnek bir proje açıp plan PDF’sini Dosyalar’a kaydet, paylaşımı bir kez iptal et ve dosyayı yeniden aç. Ortak stok üretim testleri yalnız ayrı test atölyesinde, gerçek üretim stoğu ve kayıtlarına dokunmadan yapılır. Canlı veritabanı değişikliğinin onayı bu belgeyle verilmiş sayılmaz.

**Teslim sınırı:** Motorun ticari örneklemi ve izole uygulama kapıları mühendislik kabulünü oluşturur. Yeni bir dış adım olmadan gerçek cihaz/saha kabulü veya canlı şema kurulumu geçilmiş sayılamaz. Bunlar tamamlanmadan koşulsuz üretim onayı verilmez.
