# PDF paylaşımı: hata ve iptalde doğru davranış

Taban: PR #71 (`48397edf072d479b6beec946e2b3f2c9dcd44d92`). Üstteki plan PDF düğmesinde paylaşım isteği eşzamansız hata dönerse eski sürüm uyarı gösteriyor fakat dosyayı indirmiyordu. Düzeltme, plan PDF ve kaydedilmiş üretim arşivi PDF'sine aynı çıkış davranışını verir.

| Tarayıcıdan gelen sonuç | Plan PDF | Arşiv PDF |
|---|---|---|
| Paylaşım API'si dosyayı kabul eder | 1 paylaşım, 0 indirme | 1 paylaşım, 0 indirme |
| Kişi paylaşımı iptal eder | 1 deneme, 0 indirme | 1 deneme, 0 indirme |
| Paylaşım isteği hata döndürür | 1 deneme, 1 PDF indirmesi | 1 deneme, 1 PDF indirmesi |
| Dosya paylaşımı desteklenmez | 0 paylaşım, 1 PDF indirmesi | 0 paylaşım, 1 PDF indirmesi |
| Paylaşım desteği kontrolü hata döndürür | 0 paylaşım, 1 PDF indirmesi | 0 paylaşım, 1 PDF indirmesi |

[iPhone 13 profilli WebKit testi](local-production-browser.cjs) 10 akışta gerçek uygulama düğmelerini, oluşturulan PDF'nin dosya adını/türünü ve `%PDF-` başlangıcını, tarayıcıdaki indirme olaylarını ve yerel stok/maliyet defterinin aynı kalmasını denetler. Paylaşım API yanıtları sentetiktir; iOS'un gerçek paylaşım ekranı, kullanıcı hareketi izni ve Dosyalar'a kaydetme bu sonuçla geçmiş sayılmaz. [Gerçek iPhone kontrol listesi](../SAFARI-UAT-CHECKLIST.md) ayrı.

Tekrar: loopback HTTP ile `docs/` dizinini sun ve `node tests/stage2/local-production-browser.cjs` çalıştır. Tabanı doğrulamak için PR #71 kaynak dosyalarını sun ve `BEY_PDF_OBSERVE_BASELINE=1` ekle.
