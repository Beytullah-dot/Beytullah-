# Beythaus Cut — Devamlılık / teknik handoff

> **Tek giriş belgesi.** Yeni bir sohbet veya geliştirme oturumunda önce bu dosyayı ve `AGENTS.md`'yi oku. Bu belge **geçmiş PR günlüğü değildir**; güncel ürün sözleşmesi, doğrulanmış teknik durum, açık riskler ve sonraki adımdır.
>
> **Durum kesiti:** 7 Aralık 2026, Türkiye. [PR #62](https://github.com/Beytullah-dot/Beytullah-/pull/62) normal merge ile `201bb6c5c535ba62b3676531362ddd31564b3cae` olarak yayımlandı. [Pages yayını başarılı](https://github.com/Beytullah-dot/Beytullah-/actions/runs/47720929043); canlı HTML, önbellek yöneticisi, ilk hesap, motor ve kanıt Worker dosyaları doğrulanan Git içeriğiyle bayt düzeyinde eşleşti. [Kabul raporu](./tests/stage2/results/commercial-acceptance-20261207.json) bu motor yayınını kapsar. Canlı Supabase verileri ve migration bu çalışmada değiştirilmedi.
>
> **Depo:** https://github.com/Beytullah-dot/Beytullah- · **Canlı uygulama:** https://beytullah-dot.github.io/Beytullah-/ · **Yayın:** `master` → `docs/` · **Supabase:** `pdqgpupdqgrxejvjpdzs`.

**Günlük motor deneyi (7 Aralık):** [20–25 levha stres paketi](./tests/stage2/scarcity/README.md). 6 geliştirme + 6 holdout ayrı donduruldu, ayrıca 9/10 yapraklı çok tekrarlı desen ve 6/7 yapraklı kontrol için 4 ayrı proje var. Önceki 40 ticari proje yalnız regresyon kapısıdır. Aday, yalnız yüksek tekrar ve yeterli grup büyüklüğünde fiziksel desen derinliğini 8'den 10'a çıkarır. Ondalıklı kerfte genişletilmiş alanlar ortak tamsayı ızgarasında hesaplanır; çelişkili alt sınır ekrana taşınmaz. [PR #65](https://github.com/Beytullah-dot/Beytullah-/pull/65) ve [ölçüm](./tests/stage2/scarcity/results-20261207.json): 20 levhalık ayrı iki projede 140→160 ve 162→190 yerleşen parça, iki amaçta da tam plan. Genel holdout 0/12→0/12; karma ve çok farklı ölçülü stres ailesi açık. 3,2 mm kerfte fiziksel tanığa aykırı 21 levha alt sınırı 20 olarak düzeldi. GitHub kabulü/yayını için PR ve aynı SHA kontrolleri otoritedir. Sonraki deney: karma ve az tekrar eden zor işlerde mevcut bütçede grup bazında aday üretimi ve sınırlı stok örtüsü; gerçek Supabase, Auth ve üretim kayıtları kapsam dışı.

**8 Aralık motor adımı:** Doğrulanmış taban [PR #65](https://github.com/Beytullah-dot/Beytullah-/pull/65), `b6d865152b0edcab5568fc00e9a010b1223b6c19`; [Pages](https://github.com/Beytullah-dot/Beytullah-/actions/runs/47763552458) ve altı canlı dosya eşliği geçti. Karma kıt stokta mevcut geometrik adaylar çoğunlukla doğru olsa da dar şablon listesi ve açgözlü stok seçimi, farklı malzeme gruplarında parçaları açıkta bıraktı. Yeni aday yalnız yakın doluluklu gruplarda gerçek kenar kırpması içeren adayları genişletir ve önceki arama başarısızsa sınırlı desen örtüsü dener. [PR #66](https://github.com/Beytullah-dot/Beytullah-/pull/66) ve [aynı girdide ölçümler](./tests/stage2/scarcity/MIXED-COVER-RESULTS.md): 25 levhalık sentetik iş ilk Worker'da 144/157→157/157 (levha), 140/157→157/157 (maliyet). Genel holdout 0/12→0/12, ayrı aktarım deneyi 2/8→2/8. Mevcut ticari 40'ın regresyonu ve aynı commit CI/Pages kapısı ayrı doğrulanır. Başarısız arama imkânsızlık veya optimumluk kanıtı değildir. Sonraki açık: karma otomatikte kapasite duyarlı malzeme ataması, ardından v1 yerel/PDF ve saha kabul kapıları.

**8 Aralık karma otomatik:** [PR #66](https://github.com/Beytullah-dot/Beytullah-/pull/66) canlı taban `bbfc998c616df69e0233c4ed3a9fca3def0845cc`, [Pages](https://github.com/Beytullah-dot/Beytullah-/actions/runs/47957835546) ve altı canlı dosya doğrulandı. [Yeni aday ölçümleri](./tests/stage2/scarcity/AUTOMATIC-BALANCE-RESULTS.md): fiyat sırasındaki ilk dağılım mevcut stok alanını aşıyorsa, motor artık toplam stok alanını dikkate alan en çok dört dağılımı önce dener. Gerçek stok, kimlik, geometri ve fiyat doğrulaması değişmez. Kontrollü 20 levhalık işte iki hedef de 45/80 parçadan 80/80'e geçti; genel karma otomatik stres sınıfı ayrı raporlanır. Sonraki v1 adımı: yerel üretim tamamlama → stok/artık/maliyet → arşiv PDF zincirini izole tarayıcıda tek akış olarak; gerçek cihaz/ortak kullanıcı kabulünü ayrı doğrula. Gerçek Supabase verisi ve migration kapsam dışında.

**8 Aralık yerel üretim kabulü:** [PR #67](https://github.com/Beytullah-dot/Beytullah-/pull/67) canlı taban `c908059187e3618550a018f2bd6f3daf3f05926e`; [Pages](https://github.com/Beytullah-dot/Beytullah-/actions/runs/47964821187) ve altı dosya doğrulandı. [Yeni izole WebKit zinciri](./tests/stage2/LOCAL-PRODUCTION-RESULTS.md) hesaplama/iptal/depolama hatasında stok yazılmadığını, onayla 2→1 stok ve 1 eski/4 yeni artığı, tek maliyet kaydını, tekrar onay engelini, eski proje önbelleğine rağmen yenilemede doğru stoğu ve arşiv PDF'sini doğruladı. Arşiv PDF'de stok başlığı ve çizimi aynı sayfaya alınarak sahadaki yanlış levha okuma riski azaltıldı. Sırada v1 devri için kalan gerçek cihaz/Web Share, izole iki kullanıcı entegrasyonu ve canlı sunucu guard geçişine ait mevcut kanıtları ayrı kabul listesine bağlamak; gerçek Supabase stokları, Auth ve migration'a dokunma.

**8 Aralık ortak atölye:** [PR #68](https://github.com/Beytullah-dot/Beytullah-/pull/68) canlı taban `95ffb0b4dacefe373f107566d6f349a7f6bc5ebe`; [Pages](https://github.com/Beytullah-dot/Beytullah-/actions/runs/47973520684) ve altı dosya eşliği doğrulandı. [İki profilli WebKit senaryosu](./tests/stage2/SHARED-CLOUD-RESULTS.md) sentetik API'de son levhaya iki onaydan yalnız birini kabul eder; güncel stoğa döner, eski planı devre dışı bırakır, ikinci üretim yazmaz ve iki profilin kendi yerel kopyasını korur. Stok çakışma uyarısı artık eşitlemede kaybolmaz; onay iptali sonrası girilen yeni ek maliyet kullanılır. Sonraki v1 adımı: sunucu üretimi kaydettiği hâlde yanıt ulaşmadığında istemci davranışını izole test et ve gerekirse tek işlem kimliğiyle güvenli toparlamayı kapat. Gerçek iPhone/ortak kullanıcı saha testi ve canlı sunucu guard geçişi ayrı açık kapılar; canlı stok, Auth ve migration değiştirilmez.

## 1. Projenin amacı ve kabulün anlamı

Beythaus Cut; panel ve masif ahşap için **iki boyutlu, fiziksel giyotin kesim** optimizasyonu, ortak stok/raf/QR envanteri, malzeme maliyet kaydı, kesim PDF'si ve tamamlanmış üretim arşivi sunan mevcut web/PWA uygulamasıdır. Aynı projeyi geliştir; **bağımsız demo/proje veya yeni yayın adresi oluşturma**.

- 23 Kasım kullanıcı kararıyla zorunlu kapı **bağımsız fiziksel geçerlilik**, ana hedef **süre bütçesi içinde güvenli alt sınıra göre düşük fark**, küçük gruplarda tamamlanan kesin çözüm ise **hedefe özgü optimum etiketi** olur. Öncelik levha sayısı veya maliyet, eşitlikte tek parça halinde en büyük kullanılabilir artıktır.
- Kullanıcı kararı: ticari iş ailelerinde güvenilir kabul eşiği **ölçülerek** sağlanırsa motor geliştirmesi %100 tamamlanabilir. Sonsuz exact araştırma zorunlu değildir. Bunun için `BEYTHAUS-CUT-ENGINE-CAPACITY-ACCEPTANCE.md` bağlayıcı kabul çerçevesidir.
- **Parça sayısına keyfî kullanıcı giriş tavanı koyma.** `N=sum(qty)` fiziksel parça adedi; `K` ölçü/malzeme/yön/rotasyon çeşitliliğidir. Hız ve kanıtlanabilirlik N, K, stok sınıfları, kısıtlar, amaç ve kaynak bütçesine bağlıdır. Ölçülmüş belirli sınıf eşiği evrensel garanti değildir.
- **Motorun onaylı ticari başlangıç kabulü tamamlandı ve yayımlandı.** Bu, tüm geometriler için optimumluk veya bütün ürün v1 için saha kabulü değildir. V1'de fiziksel iPhone Safari, iki gerçek kullanıcıyla uçtan uca ortak çalışma ve canlı sunucu fiziksel guard geçişi açık.
- Motor geliştirme tamamlanması, ürün v1 kabulünden **ayrı** bir karar. Fiziksel yapıcı başarı, seçili hedefte küresel kanıt, ürün hazır oluşu ve mobil performansı birbirine karıştırma.

## 2. Değişmez ürün kararları

### Malzeme, parça, stok ve yön

- Panel ve masif **aynı 2D motoru** kullanır. Panelde dekor/renk, masifte ağaç türü ayrışabilir. Parça boy/en/adet/kalınlık/etiket/yön/döndürme izni ve stok boy/en/adet/malzeme/kalınlık/fiyat/raf-göz desteklenir.
- **Masifte kalınlık makinesi, planyalama veya kalınlık eksiltme hesabı yok.** Masif parça/stoğun kalınlık uygunluğu korunur.
- **Yön düğmesi yalnız parçada:** boş = serbest; `=` = parçanın boy ekseni stokun **en** eksenine paralel (90°); `Ⅱ` = stokun **boy** eksenine paralel (0°). Stokta yeni bir yön düğmesi yoktur. Eski stok `grain` verisi korunabilir fakat yeni kesim kısıtı yapılmaz. Kare parçada da yön ve dönüş bilgisi kaybolmaz.
- Döndürme izni, malzeme, kalınlık, kerf, kenar payı (trim), stok sayısı ve gerçek kesim geometrisi birlikte uygulanır.
- **Stok modları:** tek tip, karma otomatik ve karma özel. Karma otomatikte kullanıcı malzeme grubu **ve tekil stok** düzeyinde dahil/hariç seçer; yasaklanmış stok sessizce kullanılamaz. Karma özelde eşlemeyi kullanıcı belirler.
- Projeler aynı **atölye envanterini** paylaşır; proje başına ayrı fiziksel stok yaratılıp iki kez tüketilemez. Kullanılabilir artık parçalar tekrar stok adayıdır.

### Optimizasyonun fiziksel ve matematiksel sözleşmesi

- **Üretim planı yalnız tam kenarlı giyotin**: her kesim, o andaki aktif alt levhanın bir kenarından karşı kenarına uzanır. Sırf çakışmasız serbest dikdörtgen yerleşimi üretilebilir plan değildir.
- Mevcut arayüz brüt alan/fire veya kayıtlı maliyet önceliği seçtirir. Yeni ürün sözleşmesi levha sayısı veya maliyet önceliği ve eşitlikte en büyük tek kullanılabilir artığı tanımlar. Arayüz ve ortak aday havuzu geçişi Aşama 4–5 kapsamında bekler. `count`, `area` ve `cost` ayrı ölçülür.
- Üretime çıkarılan her **tam** plan gerçek stok/kerf/trim/yön ve tam kesim ağacının fiziksel denetiminden geçmelidir. Eksik/kısmi sonuç üretim talimatı olamaz.
- Hedeflenen tam-plan ürün dili **“Kanıtlı optimum” / “Alt sınırın %X üstünde”** olur. Başlangıçta en fazla 8 parçalı küçük grupta tamamlanan genel fiziksel exact çözüm optimum etiketi sağlayabilir. Tam plan yoksa veya maliyet fiyatı eksikse açıklayıcı durum mesajı gerekir. UNKNOWN teknik kayıtta kalır. Bu dilin üretime uygulanması Aşama 5 kapsamındadır. Fark `(U-L)/L` paydasıyla hesaplanır.
- İki/üç aşamalı veya full-span **özel sınıf** exact ispatlarını genel 2D giyotin küresel optimumluğuna yükseltme. Bağımsız geometrik oracle bir optimumluk ispatı değil, fiziksel uygunluk denetimidir. Bilinmeyen fiyat **0 TL değildir**; uygun maliyet karşılaştırması/kanıtı yoksa `unknown-price` göster.
- **Kaynak bütçesi** (zaman, durum, yerel arama derinliği, bellek) kullanıcı için keyfî toplam parça giriş limiti değildir. Kaynak tükendiğinde geçerli mevcut planı tut, kanıtın yokluğunu doğru belirt.

### Envanter, maliyet, arşiv ve arayüz

- Panel fiyatı **₺/adet**, masif **₺/m³**, fiyat **stok satırına özel**. Sadece kayıtlı malzeme fiyatı ve isteğe bağlı açıklamalı ek maliyet; **satış fiyatı, kâr ve marj hesabı yok**. Artık parçanın kayıt değeri ile tüketilen malzeme maliyeti ayrılır.
- **Hesaplama veya plan onayı stok düşmez.** Yalnız kullanıcı tarafından tamamlandığı **açıkça bildirilen fiziksel üretim** atomik envanter tüketimi yapar. Kullanılan tam stok azalır, tekil artık tüketilir, yeni artık kimliği/malzeme/ölçü/raf/göz/kaynak/kayıt değeriyle oluşur. Tekrar tamamlamada `operation_id` idempotensi korunur.
- Üretim/kesim anının değişmez veri fotoğrafı, stok hareketi ve maliyet arşivlenir; PDF arşiv fotoğrafından yeniden üretilebilir. PDF üzerinde ölçü, kesim sırası, kerf, parçalar ve artıklar yer almalıdır.
- Navigasyon: **Kesim Planı**, **Stok Envanteri**, **Maliyet Kayıtları**, **Hesap Ayarları**; Proje Ayarları Kesim Planı içinde. Projelerim doğrudan listeyi açar; arama isteğe bağlıdır. Proje kopyalama/isimlendirme ve dosya/iCloud Drive yedeği korunur.
- Yerel ve bulut envanterini **sessizce birleştirme veya birbirinin üstüne yazma**. Yerelden buluta aktarım açık kullanıcı onayı gerektirir; buluta geçince yerel kayıtlar silinmez. Sunucuda ölçüler mm; görüntü birimi cm/mm olabilir.

## 3. Mevcut mimari: nerede çalışılacak?

| Katman | Kaynak |
|---|---|
| Ana uygulama ve ilk hesap akışı | `docs/index.html`, `docs/mobile-ux.js` |
| Kesim motoru | `docs/engine/cutting-engine.js` |
| Kıt stok / şekil tabanlı giyotin kurtarma | `docs/engine/guillotine-block-repair.js` |
| Şerit/çok aşamalı fiziki desenler | `docs/engine/mixed-strip-patterns.js`, `guillotine-pattern-cover.js`, `two-stage-strip-exact.js`, `three-stage-nested-exact.js` |
| Malzeme seçimi / yön politikası | `docs/engine/material-policy.js`, `material-allocator.js` |
| Seçili amaca özgü alt sınır ve optimumluk | `docs/engine/optimality-certificate.js`, `docs/optimality-worker.js` |
| Üretim fiziksel doğrulaması / arşiv | `docs/engine/production-audit.js`, `production-archive.js` |
| Arka plan aramaları | `docs/constructive-worker.js`, `docs/optimization-worker.js`, `docs/guillotine-exact.js`, `docs/economic-exact.js` |
| Bulut | `docs/cloud-inventory.js`, `supabase/migrations/` |
| Bağımsız testler / CI | `tests/optimization-oracle.cjs`, `tests/engine-harness.cjs`, `tests/`, `.github/workflows/` |
| Ayrıntılı teknik mimari / bulut davranışı | `docs/ENGINE-ARCHITECTURE.md`, `docs/BULUT-SENKRONIZASYON.md` |

**Taslakta ilk hesap:** Normal ve karma otomatik ilk hesap `docs/initial-plan-worker.js` içinde; seçili hedef için ortak fiziksel aday havuzu, süre sınırı, iptal ve eski yanıt reddi var. Aşırı tekrarlı seri kesim yolu ayrıdır. Mobil saha gecikmesi henüz ölçülmedi.

## 4. Son doğrulanmış motor kanıtı — PR #58

**Kod birleştirme:** [PR #58](https://github.com/Beytullah-dot/Beytullah-/pull/58), motoru içeren doğrulanmış `master` kod SHA `27d0513c155d87128e18b8718aeb034aea427153`. Ayrıntı ve çalışma sınırlamaları: `MOTOR-TIGHT-STOCK-SHAPE-REPAIR-RESULTS.md`.

- Yeni `stockShapeCover`, stok boyutları/adetleri ve parça şekil çokluklarından iç içe **gerçek tam kenarlı** kesim deseni kurar; somut parça kimliklerini desen sonrasında yerleştirir. Birleştirilmiş aday **tüm parçaları** kapsıyorsa ve denetimden geçiyorsa kullanılır.
- Sparse cardinality aramasında ara parça-adedi sınıfı boş diye ilerlemeyi kesen genel hata düzeltildi (örn. iki üç-yapraklı alt ağaçtan altı-yapraklı ağaç).
- **PR #57'den kalan aynı, bilerek zorlaştırılmış 30 fiziksel mümkün sentetik hedef-vaka:** önce iyileştirilmiş UI **15/30**, yeni UI **30/30 tam**. N=10/25/50/100/200 için yeni sonuç sırasıyla **6/6, 6/6, 6/6, 6/6, 6/6**.
- Bu **30/30** tam planda ilgili üç hedefe dağılan **10 count + 10 area + 10 cost = 30 hedefe özgü küresel LB=UB sertifikası**, hem üretim fiziki auditi hem bağımsız kesim ağacı oracle denetimi geçti. **Oracle ikinci bağımsız matematik optimumluk kanıtı değildir.**
- Aynı kampanyanın **30 alan-yetersiz negatif** örneğinde yanlış “tam” **0/30**. Fiziksel olarak farklı **12 mümkün holdout** hedef-vakada yeni UI **12/12 tam/çift audit**, unenhanced baseline **3/12**, 12 boş-stok negatifte yanlış tam **0**; holdout için ayrıca küresel optimumluk iddiası yok.
- İzole Linux Node 22'de 60 hedef-vaka ilk iyileştirilmiş hesap: **p50 122,1 ms**, **p95 704,2 ms**, **maksimum 1.387,2 ms**, süreç peak RSS **137,4 MiB** (Node/audit dahil). **Gerçek iPhone/Safari veya ticari SLA ölçümü değildir.**
- Daha geniş **105 sentetik hedef-vaka** kapasite araştırmasında ana üretim motoru **105/105 fiziksel tam/çift audit**, seçili amaca özgü **60/105 küresel sertifikalı**; araştırma yapıcı Worker **69/105 tam**. Seçilmiş ailelerdir, ticari rastgele örneklem değil. Bkz. `tests/MOTOR-CAPACITY-MATRIX-RESULTS.md` ve `tests/motor-capacity-matrix.cjs`.
- Eski 16 örnekli canlı Worker araştırmasında **14 tam/2 UNKNOWN** vardı; bu ayrı kampanyayı 105 veya 60 vakalık matrislerle birleştirip başarı yüzdesi üretme.
- **Sonuç:** seçilmiş sentetik örneklerde güçlü iyileşme; bütün müşteri işleri için `N≤200`, genel optimumluk, asla UNKNOWN üretmeme veya motor %100 kabul garantisi **YOK**.

### PR #58 sonrası gerçek `master` doğrulaması

22 Kasım 2026'da **aynı SHA `27d0513…`** için:
- [Optimizer Verification — SUCCESS](https://github.com/Beytullah-dot/Beytullah-/actions/runs/45047021749)
- [Geometry Tests — SUCCESS](https://github.com/Beytullah-dot/Beytullah-/actions/runs/45047021957)
- [Automated iPhone WebKit smoke — SUCCESS](https://github.com/Beytullah-dot/Beytullah-/actions/runs/45047021691) — **gerçek cihaz testi değil**
- [Pages build/deployment — SUCCESS](https://github.com/Beytullah-dot/Beytullah-/actions/runs/45047021119)

**Bu linkler tarihli kanıttır; başka HEAD'in CI sonucu yerine geçmez.** Bu dosyanın dokümantasyon PR'ı sonrasında yeni `master` CI/Pages ayrıca kontrol edilmelidir.

## 5. Supabase — canlı durum ve güvenlik sınırı

**22 Kasım 2026 salt-okunur yeniden doğrulama:** proje `pdqgpupdqgrxejvjpdzs` **ACTIVE_HEALTHY**; veritabanı migration geçmişinde **yalnız** `20261118212836 beythaus_cloud_inventory_initial` ve `20261119202121 full_stock_atomic_production_v2` var.

- İlk iki migration ile ortak bulut stok, sürüm kontrollü kayıt ve `beythaus_cloud_production_v2` üzerinden atomik üretim işlemi bulunur. Çok kiracılı yetki, RPC üyelik denetimi, RLS/`SECURITY DEFINER` ve eşzamanlı stok sürümü sınırları kritik.
- Repodaki `supabase/migrations/20261122_000003_server_physical_cut_guard.sql` **CANLI SUPABASE'E UYGULANMADI**. İzole PostgreSQL testleri bu guard'ın bazı gerçek motor payload'larını kabul ettiğini ve sahte çıktıları/rollback'i reddettiğini gösterir; bu **genel üretim güvenlik kabulü değildir**.
- Mevcut canlı server üretim yolunun tam kesim ağacını bağımsız, yetkili fiziksel tanık üzerinden doğruladığı varsayılamaz; istemciden gelen üretim kesim verisi güvenilmeyen girdidir. Tam stok/üretim/maliyet bütünlüğü için **sunucu otoriteli fiziksel denetim ve atomik concurrency** kabulü açık.
- Gerçek kullanıcıların **stok adedi, artık kimliği, Auth, finans, arşiv, üretim kayıtları** üzerinde test için yazma/silme yok. Migration'ı, geriye dönük veri değişimini veya geniş yetkiyi güvenli hazırlık ve gerekli açık onay olmadan canlıda çalıştırma. Service-role anahtarı, parola veya gerçek kişi verisi GitHub'da bulunmamalı.

## 6. Güncel çalışma sırası ve açık kabul kapıları

23 Kasım kullanıcı talimatı önceki Worker önceliğinin yerini aldı. Her aşama sonunda ölçüm ve riskleri raporlayıp dur. Yeni aşama için bulgu/öneri onayı al.

0. **Ticari ölçüm** — Onaylanan zarf 100–260 parça, 25–90 tip, 3–7 grup. 20 geliştirme ve 40 kabul tohumu. Yeni kaynak `tests/commercial-stage0/`, sonuç `tests/MOTOR-APARTMENT-STAGE0-RESULTS.md`. İlk eşikler onaylandı. Üreteç, bağımsız fiziksel tanık, güvenli alan örtüsü alt sınırı ve süre bütçeli referans araması test katmanındadır. Ölçülen örneklem 129–225 parça, 28–65 tip, 3–5 gruptur. Uç değerler ve gerçek atölye dağılımı açıktır.
   **Aşama 0 ölçüm sonucu** — 40 kabul projesinde iki hedefte de 40/40 tam plan. Bilinen en iyi levha sayısıyla eşit 37/40; kalan üçünde 1 fazla levha. Bilinen en iyi maliyete p95 uzaklık %5,88. Güvenli alt sınır farkı p95 levhada %21,43, maliyette %27,64. İlk geçerli plan p95 yaklaşık 0,42 saniye; kısa koşu en yüksek RSS 71,3 MiB, uzun koşu 225,2 MiB. Geçerlilik, süre ve bellek kapıları örneklemde geçti. İki kalite kapısı iki hedefte de kaldı. 300 kaydedilmiş plan tekrar bağımsız denetlendi. Yanlış optimum etiketi bu deneyde ölçülmedi. Gerçek iPhone ve zarf uçları açık. Aşama 1 kullanıcı tarafından 24 Kasımda onaylandı. Bağımsız doğrulayıcı ilk ayrı commit faf2a96 olarak hazırlandı. Motor ve operatör ayarı geliştirme dalında kodlandı; kapasite regresyonunun 60 s sınırı ve yönlü büyük oracle kapsamı nedeniyle Aşama 1 durduruldu, kabul/yayın yok. Ayrıntı: tests/stage1/RESULTS.md.
1. **B1 dar artık** — Parça yanındaki `0 < artık < kerf` son kesim davranışını yerleşim/audit/exact katmanlarında tutarlı ele al. Kullanıcının bağımsız paketindeki `relaxed` oracle bu fiziğe izin verir, kesim tekrarı ise hâlâ taşmayı reddeder. Bağımsız doğrulayıcı da ayrı testlerle güncellenmelidir. Eski alt sınırların tümünü yeni fiziksel modelde yeniden değerlendir.
2. **B2/B5 az tip, çok kopya** — Çarpanlı DP/Pareto veya güçlü sezgisel ile partLimit ve gereksiz düğüm tüketimini ele al.
3. **B3 küçük iş kurtarma** — En fazla 8 parçalı tam alt küme DP son fallback.
4. **B4 aday havuzu** — Bütün hedeflerin adaylarını seçili hedefe göre değerlendir.
5. **Dil/Worker sadeleştirme** — Kanıt kapsamı, kullanıcı dili, ana optimize yükünün Worker'a taşınması. İptal, geç sonuç, değişen proje/hedef ve bellek regresyonlarını doğrula.

**Aşama 0 onayı Aşama 1 uygulamasına geçiş onayı değildir.** Üretim motoru kodu hâlâ `27d0513…` sürümüdür. `tests/commercial-stage0/results/campaign.json.gz` sentetik girdileri, fiziksel tanıkları ve seçilen planları içerir. B1 geliştirme dalında kısmen uygulandı; tamamlanmış/yayınlanmış sayılmaz. B2–B6 başlamadı. Aşama 0 koşucusunun boş bounds aktarımı bulundu; düzeltilmiş önce/sonra ölçümü Stage1 raporundadır.

Ürün v1 bulut güvenliği: izole PostgreSQL 17.12 üzerinde iki ayrı kimlik ve eşzamanlı bağlantı aynı fiziksel stok için yarıştı. Bir RPC işlemi tamamladı; ikincisi satır kilidini bekledi ve güncel olmayan sürümle 40001 aldı. Tek stok hareketi, tek üretim kaydı ve tek fiziksel artık kaldı. Test: `tests/cloud-production-race.cjs`; tam sunucu fiziksel guard ve gerçek motor payload zinciri aynı izole veritabanında geçti. Canlı sunucu guard migration, gerçek iPhone Safari ve iki gerçek kullanıcıyla kontrollü saha kabulü hâlâ açık; izole iki bağlantı saha kabulü değildir. Gerçek Supabase stok/Auth/üretim verileri bu çalışma kapsamı dışındadır. Canlı migration için önceki güvenlik sınırları geçerlidir.

Plan ve paket kabul ölçütleri `BEYTHAUS-CUT-RELEASE-ROADMAP.md` ve `BEYTHAUS-CUT-V1-CHECKPOINT-20261122.md` içindedir. Yeni kullanıcı kararları çelişen eski sıralamadan önceliklidir.

## 7. Yeni sohbette çalıştırılacak kısa kontrol listesi

1. GitHub'da **son `master` HEAD**, açık PR, workflow/CI ve **gerçek Pages deployment** durumunu oku; eski SHA'yı bugünkü gerçek kabul etme.
2. `AGENTS.md`, bu handoff, kapasite kabul sözleşmesi ve roadmap'i oku; ilgili motor/Worker/SQL/test **gerçek kaynak dosyalarını** kontrol et. İkinci el eski handoff notlarını kodun yerine geçirme.
3. Supabase işi varsa **proje ve migration geçmişini salt-okunur** kontrol et, canlı stok/kimlik/finansal/üretim verisini gereksiz okumadan ve **değiştirmeden** ilerle.
4. Kapsamı açık küçük PR aç; kodun kendisini ve **bağımsız fiziksel oracle** testlerini kullan. Test/kapsam sonuçlarının **hangi commit, iş ailesi, amaç ve makine** için geçerli olduğunu kaydet.
5. CI geçmeden veya bilinçli açıklanmış istisna olmadan başarılı ilan etme. Merge sonrası **yeni master** CI ve Pages'i yeniden doğrula. Gerçek iPhone'u WebKit otomasyonu, ticari SLA'yı Node ölçümü sayma.
6. İş bitiminde **yalnız bu belgenin durum kesiti, son kanıt, açık risk ve sıradaki görev** alanlarını güncelle; yeni harfli tarihçe, uzun terminal çıktısı, tekrar eden CI link yığınları ekleme. Ayrıntılı ölçüm için `tests/*-RESULTS.md` veya tekil rapor aç. Sohbet uzarsa bu dosyanın yolunu, güncel SHA'yı ve sıradaki işi içeren kısa devam promptu ver.

**Rutin geliştirme yetkisi:** Kullanıcının `BEYTHAUS-CUT-RELEASE-ROADMAP.md` kapsamındaki talimatıyla güvenli kod, test, dokümantasyon, PR, CI ve merge işlemleri için her adımda tekrar onay isteme. Bu yetki canlı veri silme/değiştirme, Auth/RLS gevşetme, hassas migrasyon uygulama, finansal işlem veya gerçek stok tüketimine uzanmaz.

## 8. Geçmiş kayıt ve kanıt indeksi (tekrar yerine bağlantı)

- **Önceki tam A–AF gelişim günlüğü**, bu sadeleştirmeden **önceki sabit commit'te** arşiv olarak durur: [27d0513… sürümündeki eski handoff](https://github.com/Beytullah-dot/Beytullah-/blob/27d0513c155d87128e18b8718aeb034aea427153/BEYTHAUS-CUT-HANDOFF.md). **Geçmiş silinmedi**, sadece etkin devir belgesinden çıkarıldı.
- [PR #58](https://github.com/Beytullah-dot/Beytullah-/pull/58) ve `MOTOR-TIGHT-STOCK-SHAPE-REPAIR-RESULTS.md`: yeni stok-şekli kurtarma, 60+12 hedef-vaka; [PR #57](https://github.com/Beytullah-dot/Beytullah-/pull/57) ve `tests/MOTOR-COMMERCIAL-TIGHT-STOCK-RESULTS.md`: önceki kıt stok baseline.
- [PR #56](https://github.com/Beytullah-dot/Beytullah-/pull/56) ve `tests/MOTOR-CAPACITY-MATRIX-RESULTS.md`: 105 hedef-vaka / optimumluk kapasitesi; özel sınıf araştırma kaynakları `tests/` içindedir.
- [PR #49](https://github.com/Beytullah-dot/Beytullah-/pull/49)–[#53](https://github.com/Beytullah-dot/Beytullah-/pull/53): yapıcı Worker, seçili karma otomatik fallback, Linux ölçek/UNKNOWN ve izole SQL guard/gerçek motor payload.
- `docs/ENGINE-ARCHITECTURE.md`, `docs/BULUT-SENKRONIZASYON.md`, `tests/README.md`: kod sözleşmesi, bulut ve bağımsız testlerin ayrıntıları.

**Güncel oturum:** Aşama 0 test ve ölçüm çalışması [PR #60](https://github.com/Beytullah-dot/Beytullah-/pull/60) içinde tutulur. Sonuçlar ve kalan kabul açıkları `tests/MOTOR-APARTMENT-STAGE0-RESULTS.md` dosyasındadır. Motor tamamlanma veya ürün v1 kabulü ilan edilmedi.

**25 Kasım — güncel durum.** PR #61 normal merge commit `50e7803d8976d34d14422eb2b3b501f3a3581f6a` ile master'a alındı. Son PR commit'inde dört workflow başarılı. Aşama 2 geliştirmesi kullanıcı tarafından onaylandı. Dar artık geometrisi yalnız `allowNarrowScrapCuts` ile seçilir. Ayrı `enableMultiplicitySolver` anahtarı varsayılan kapalıdır. Açma kararı Aşama 2 kapanışında kullanıcıya aittir.

**Aşama 2 geliştirme dalı.** İlk kontrol noktası ayrı bir araştırma Worker'ıdır. Mevcut tarayıcı akışı eski çözücüyü kullanır. Araştırma koşucusu önce mevcut motoru ve eksik planda eski yapıcı Worker'ı çalıştırır. Elde edilen planı aday olarak korur, yeni planı iki fiziksel denetimden geçirir ve seçili hedefi karşılaştırır. Kaynak bütçeli arama optimumluk kanıtı vermez. Yeniden üretim: `CASES=3 node tests/stage2/check.cjs`. İleride tarayıcı entegrasyonunda karşılaştırma tam eski arama zincirinin son planını da kapsamalıdır. Süre aşımı, iptal, kısmi plan ve geç yanıt durumlarında mevcut sonuç korunmalıdır. Kapsamlı kapasite ve tarayıcı kabulü açıktır.

**Açık kapalı değerleri eklemesi.** Kullanıcı 0c87bf8 üzerine yalnız açık false alanları ve testleri için ayrı commit onayladı. UI varsayılanı, içe aktarma, normalleştirme, Worker mesajları ve plan anlık görüntüleri açık false taşır. Araştırma testlerinde açık mod bilinçli true kullanır. Merge ve anahtarı açma kararı kullanıcıdadır. Bağımsız ara ölçümde 24/24 kapalı çıktı eşleşmesi, 258 karşılaştırmada 168 sonlu optimum için sıfır alt sınır ihlali görüldü. Tam tarayıcı zinciri ve UI gecikme kabulü açık. 27 Kasım: b75de7b bağımsız oracle raporunda sıfır geçersiz/uyuşmazlık/alt sınır ihlali/regresyon; K2 katı %21,5 ve dar artık %59,4 en kötü boşluk, bir mümkün eksik K2 iş için tohumlar bekleniyor. Önceki yerel diff geri alınamadı; sert maxStates ve Worker dış limitReached/limitReason/limitReasons alanları mevcut kaynak üzerinden yeniden oluşturuldu; UI bağlantısı eski yapıcı/kesin/ekonomik arama zincirinin ardından çalışacak şekilde opt-in kodlandı; çift denetim ve seçili hedefte kötüleşmeme kontrolü var. Kaynak sınırı UI metni ve 12 kombinasyon + zorunlu maxStates=1 WebKit testi eklendi; İlk kaynak sınırı commit 035dc6a dört CI yeşil. UI commit 346221c ilk CI'da statik iptal sırası beklentisi ve test plan anlık kopyasındaki eksik partArea alanı nedeniyle iki kontrol kırmızı; iptal sırası korunarak ve anlık kopyaya partArea/unknownCostBins eklenerek düzeltildi, yeni CI sonucu bekleniyor. Count yalnız deneysel test hedefi; mevcut halka açık hedef düğmeleri area/cost. Yerel Chromium yürütülebilir dosyası var ancak GitHub DNS erişimi ve yerel checkout yok; gerçek iPhone kabulü açık. PR taslak kalır, merge/aktivasyon/Aşama 3 yasak.

**Aşama 2 son doğrulama:** `c2c6a40…` üzerinde 48 kapalı-anahtar planı ve 144 eski Worker yanıtı canlı master ile bire bir eşleşti; yalnız süre alanları dışarıda. Kapsam: 8 sentetik girdi × 2 dar-artık ayarı × 3 hedef. Tekrar: `git archive origin/master docs | tar -x -C <boş-dizin>`, ardından `node tests/stage2/master-parity.cjs <boş-dizin>/docs`. Bu yerel Node denetimi tam tarayıcı zincirinin yerine geçmez. `CASES=3 node tests/stage2/check.cjs` 54 karşılaştırmada sıfır test hatası ve 5 iyileşme bildirdi. Taslak, kapalı varsayılan ve üretim değiştirilmedi.

**K2 teşhis:** `tests/stage2/DIAGNOSTIC-RESULTS.md` ve üç `tests/stage2/results/diagnostic-*.json` yalnız benzer tohumlar. Kullanıcının üç hedef vakasının seed'leri bekleniyor. Stok+adet desen sıkıştırma ve stok örneği DP hazır. İlk hesap tek malzemeli 9–90 parça ve en çok 3 farklı tipte bütçeli yeni fiziksel aday deniyor; eski asenkron deney Worker anahtarı varsayılan kapalı ve geometri varsayılanı değişmedi. Kullanıcının 7 Aralık genel yetkisi güvenli geliştirmeyi ve doğrulanan sürümü kapsıyor; ölçülebilir kabul kapıları değişmedi. Küçük iş kurtarma şimdi en çok 8 parçalı kesin ayrık aramanın tanığını fiziksel kesim olarak geri veriyor; eski sürümde UNKNOWN kalan tamsayı ve kesirli örnek doğrulandı. Ortak amaç aday havuzu ve bağımsız malzeme grupları için yeniden birleştirme, En az levha hedefi, güvenli seçili-hedef etiketi ve ilk hesap Worker taslakta eklendi. Başlangıç kabul ölçümü: `node tests/stage2/commercial-portfolio.cjs <çıktı.json>`. Yerel Playwright WebKit iPhone 13 profili iptal/eski yanıt, stok koruma ve 400 parçalık 25 levha senaryosunu geçti (tek ölçüm 1.602 sn); bu fiziksel iPhone saha testi değildir. Ticari stok alt sınırı için uyumlu stok alt kümeleri, kerf genişletilmiş alan ve sıkı boyut ölçekleri eklendi; bilinmeyen fiyat/süre aşımı optimum olarak gösterilmez. Son yeşil mühendislik tabanı: `ac6bfff` (dört CI başarılı, master/Pages değişmedi). Taslak sonraki adayda her malzeme grubu için doğrulanmış stoğu azaltma/değiştirme araması ve tek eksende parça adedini hesaba katan güvenli boyut sıkılaştırması var. Kampanya dondurulmuş fiziksel tanık ve referansları yeniden oynatır; UI Worker süresi, yanlış optimum çelişkisi, ürünün gerçekten döndürdüğü alt sınır ve bağımsız uzun referans eşikleri ayrı ölçülür. Karma sabit gruplar artık pilot çözümlerini ayrı arayıp en iyi denetlenmiş grupları birleştiriyor; proje düzeyinde aynı kerf, stok ve hedef kuralları geçerli. Gerçek HTTP bağlantısı kesildikten sonra PWA önbelleğinden yeni bir çevrimdışı hesap WebKit otomasyonunda başarıyla doğrulandı; 400 parça / 25 levha WebKit ölçümü 1.598 sn ve stok değişmedi. **Ticari motor kabulü:** [40 sabit projenin iki hedefte bağımsız tekrarı](./tests/stage2/results/commercial-acceptance-20261207.json), kaynak `8f4450f`: 80/80 tam ve fiziksel, çelişen optimum etiketi 0 (12 etiket bağımsız daha iyi fiziksel planla çürütülmedi); levha referansına 39/40 eşit veya daha iyi ve kalan bir levha fazla. Maliyet referans farkı p95 %1,70. Ürün alt sınırına medyan/p95 levha %6,25/%14,29, maliyet %8,24/%17,25. İlk tam aday p95 0,82 sn altında, en kötü 1,75 sn altında, ekrana çıkış modeli p95 en çok 1,87 sn, RSS 165,01 MiB. Onaylı ticari başlangıç eşikleri bu örneklemde geçti. Yayın ve canlı içerik eşliği yukarıda doğrulandı; 129–225 parçalık sentetik örneklem gerçek atölye verisi veya tüm 100–260 zarf/uçlar için garanti değildir. Gerçek cihaz ve iki kullanıcıyla üretim kabulü ayrıdır. Gerçek üretim stoklarında test yapılmaz.
