# Fiziksel kesim koruması: izole PostgreSQL geçiş provası

Temel sürüm: PR #70, `09e3ef755d98c6fcfd68aa75b2c36487473f88ee`. Üçüncü migration dosyası bu çalışmada **değiştirilmedi** ve canlı Supabase'e uygulanmadı. CI, ilk iki migration ile başlayan ayrı bir `beythaus_guard_rehearsal` veritabanı kullanır. Kimlikler ve stoklar tamamen sentetiktir.

| Kontrol | Yerel PostgreSQL 17.12 sonucu |
|---|---|
| Geçiş öncesi üretim kaydı | 3→2 levha, bir artık, tek arşiv satırı ve 63,50 test maliyeti. |
| Üçüncü migration uygulanınca | Sekiz tablo kapsamındaki tarihi satırların bütün alanları aynı; tam bir açık tetikleyici; iki iç fonksiyonu anonim ve üye doğrudan çağıramaz. |
| Eski onayın tekrarı ve fiziksel olarak geçersiz yeni plan | Eski makbuz aynı; geçersiz plan reddedildi. Stok, artık, arşiv ve işlem kayıtlarının alanlarında değişiklik yok. |
| Geçerli yeni plan | 2→1 levha, sürüm 2→3; tam bir yeni arşiv satırı ve bir artık. |
| İşlem içi geri alma ve yeniden uygulama | Eski satırlar değişmedi; yarım şema kalmadı; tekrar tek tetikleyici kurdu. Prova sonundaki dış geri alma test verilerini de kaldırdı. |
| Üretim tablosu yazma kilidi altındayken | Ayrı oturum migration'ı 450 ms kilit bütçesiyle denedi; `55P03` ile durdu. Tetikleyici veya iki fonksiyondan hiçbiri yarım kalmadı. |

Tekrar: [.github/workflows/cut-validation.yml](../.github/workflows/cut-validation.yml) içindeki izole adımlar; [geçiş testi](cloud-guard-rollout.sql) ve [kilit testi](cloud-guard-lock.cjs). Bu rapor sentetik Auth ve PostgreSQL sonuçlarını kanıtlar; gerçek Supabase altyapısı, canlı yük, kullanıcı testi, yedek geri yüklemesi veya önceden **commit edilmiş bir canlı değişikliğin** geri alındığı anlamına gelmez.

## Canlı geçişte açık koşullar

1. Canlı değişiklik ayrı bir yetkilendirme gerektirir. Önce gerçek veriye dokunmadan mevcut migration geçmişi, güvenlik erişimleri ve yedek/geri yükleme olanağı sorumlu kişi tarafından doğrulanmalı.
2. Ayrı test ortamında fiziksel iPhone ve ikinci hesapla temsilî üretim denenmeli. Üretim devam ederken canlı tabloya kilit bindirilmemeli; kesinti penceresi ve kısa kilit/işlem zaman aşımı önceden kararlaştırılmalı.
3. Uygulamaya izin verilirse yetkili operatör tek işlem içinde ilerlemeli; kilit alınamazsa, eski kayıt değişirse veya geçerli plan reddedilirse commit etmeden durmalı. Başarılı commit sonrasında sorun çıkarsa hiçbir canlı kayıt silinmeden, ayrı onayla gözden geçirilmiş geri dönüş planı gerekir. İzole savepoint provası bu son adımın yerine geçmez.
