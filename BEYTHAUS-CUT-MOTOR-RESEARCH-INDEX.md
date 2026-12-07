# Beythaus Cut · Motor araştırma dizini ve sonraki deney

7 Aralık 2026. İncelenen sabit motor kaynağı: `7f40638915aa20d178a8fbe1aa28fc581b0e8a46` (motor yayın içeriği PR #62). Bu dosya önceki kayıtların sentezidir; üretim davranışı veya kabul eşiği değiştirmez. Arşivlerin araştırma çıktılarıdır, canlı kullanıcı işi ya da rakip testi değildir.

## Araştırma 01–17

Erken/geç prototipleri canlı motorla karıştırma. Aşağıdaki dosya adları farklı sohbetlerde saklanan arşivleri tanımlar; 01–10 ayrıca sohbet arşivi PDF'sinde derlenmiştir. Ana prototip ailesi çoğunlukla katı giyotin, 4 mm kerf/ızgara, sıfır trim ve **levha sayısı**. Süreler donanım, sayaç ve bütçe aynı olmadığında karşılaştırılabilir değildir.

| Deney | Kanıt ve çıkarım |
|---|---|
| 01 | Dokuz kurulu, tam doluluk örneğinde açgözlü yerleştirme, geri açma ve alttan yukarı bloklar. Alan sınırı ve yapıcı tanık biliniyor; temsili örneklem değil. |
| 02 | Tam genişlik şeritleri S: 30 işte 25 tam plan, bu 25 plan optimum; ortak portföy 30/30 tam, 26/30 optimum. S yalnız kendi erişebildiği aday ailesini temsil eder. |
| 03 | Tür yoğunluğu ve yön için eşli deneyler, iç içe blok, artık işi yeniden açma ve fiziksel sınırı bozmayan sanal bölme. Aynı geometriyi değiştiren eşli vakalar bağımsız atölye işleri değildir. |
| 04 | Tam doluluğa hedefli iki çocuklu bölme; pozitif fireli genel durumda başarısız deneme imkânsızlık değil. |
| 05 | Sınırlı levha yeniden paketleme ve küresel stok adayı değişimi. Bir MDF grubunda 5→4; birden çok yöntem bu aynı örneği buldu. Küçük yeniden açma penceresi her işe yetmez. |
| 06 | 18 bağlantılı sentetik daire, 60 grup: eski üretim 443 levha, araştırma 05 442, bu deney 441. Statik ve dual yaklaşım aynı tamsayılı sonucu verdi; kısıtlı LP değeri güvenli genel alt sınır sayılmaz. |
| 07 | Güvenli ağırlıklı kapasite, 16 yeni küçük grupta alan sınırını 35'ten 43'e taşıyan tam desen hesabı; 43 bağımsız optimum. Küçük iş kanıtı, ölçek çözümü değil. |
| 08 | Tam blok deseni 42 küçük projenin tamamında optimum, 12 büyük projede bütçe içinde yeni kazanç yok. Her deseni baştan sıralamak büyüdükçe kötüleşiyor. |
| 09 | Hedefe yönelik blok üretimi ve adet ortak böleni düzenli büyük ailede 12/18 optimum; tek parçayla düzeni bozan eşli altı vakada 0/6. Bölünebilirlik fırsattır, geçerlilik şartı değil. |
| 10 | Kısmi tekrar ve güvenli küçültme; sığ/düzenli sekiz yeni projede tam ve küçültülmüş arama aynı sonucu verdi. Sınırlı ağırlıkların sıkılaştırılması nihai levha alt sınırını artırmadı. |
| 11 | 42 sentetik proje/56 grup; yönde ve stokta çeşitlilik, ancak ortak üreteç ve karışan etkenler. Ticari rakip koşusu yok; portföy en iyi grup sonuçlarının çevrimdışı birleşimi. |
| 12 | İki şeritli yüksek doluluk ailesinde 42 projenin tamamı alan sınırına ulaştı. Aynı özel yöntem 48 eski pozitif-fireli grupta desen bulamadı; genel küçük altküme yöntemi onları çözdü. |
| 13 | İç içe blok üçüncü/dördüncü şeritli aileye yardımcı. %95 doluluk filtresi sezgisel; dışladığı adaylar imkânsız değildir. |
| 14 | Uygun stok zarfı, yerel fire bütçesi, ikili uyum, adet vektörü, bileşen ve dikkatli sabitleme ile güvenli küçültme. 48 yeni küçük holdout bağımsız ızgara oracle ile eşleşti. Türe göre yanlış sabitleme özellikle regresyona alındı. |
| 15 | Deseni ihtiyaç anında üretme (LCE) ve kalan stok/alan koşullu arama, ölçek ailesinde sınırlı bütçede 14/24; ek bütçe bir vaka daha çözdü. Taşınabilir imkânsızlık sertifikası yok. |
| 16 | GDC ve CFC: doğrudan veya kesim konumunu önce seçen önbellekli karar. 222 ana vakada üç yöntem aynı çözüm kapsamasında; 24 ölçek vakasında her biri 14/24. CFC ortak başarı vakalarında daha kısa tek koşu, genel üstünlük yok. İki harici CSV aynı SHA-256: `f84ac7979948…`; 782 çalışma kaydı iki kere sayılmaz. |
| 17 | Stok özelinde ikili geometrik uyum grafiği → aday küme → somut kesim ağacı → tamsayılı örtü. Eski ölçek ailesinde ek denemeyle 24/24; yeni 12 karma ağaçta eşleştirme 7/12, CFC 8/12, birleşim yine 8/12. 258 vaka portföyü: 229 optimum, 25 model içinde imkânsız, 4 çözümsüz. Sekiz eski eşli işte grafikte aynı sonuç, daha az aday ve tek koşuda 1165,50→822,26 ms. Kısıtlı desen kümesinde sonuç çıkmaması genel imkânsızlık değildir. |

## Üretim motoruyla köprü

- [Kanıt durumu](tests/MOTOR-PROOF-STATUS.md), [ölçek planı](tests/MOTOR-SCALABILITY-RESEARCH.md), [kapasite matrisi](tests/MOTOR-CAPACITY-MATRIX-RESULTS.md) ve [kıt stok](tests/MOTOR-COMMERCIAL-TIGHT-STOCK-RESULTS.md): küçük bağımsız oracle, kerf-genişletilmiş ve çok eşikli alt sınırlar; özel tam kenarlı/iki-üç aşamalı sonuçlar, genel optimum garantisi değil. Kıt stokta eski 15/30 başarısını #58 özel tanıklı ailede 30/30'a çıkardı; ayrı bir test kampanyası.
- [Aşama 1](tests/stage1/CLOSURE-RESULTS.md), [Aşama 2 teşhis](tests/stage2/DIAGNOSTIC-RESULTS.md), [canlı ticari kabul](tests/stage2/results/commercial-acceptance-20261207.json): 40 sabit sentetik proje ve iki seçili hedef, 80/80 geçerli. Araştırma 17'nin dar geometri prototipi bu kabul ölçümünün motoru değildir. Dar-artık ve deneysel arka plan anahtarı varsayılan kapalı; araştırma bulgusu kendiliğinden yayın değildir.
- Fiziksel doğruluk, alt sınır kalitesi, en iyi bilinen uygulanabilir plana uzaklık ve gerçek cihaz süresi ayrı ölçülür. Tam geometrik ağaç + güvenli alt sınıra eşit hedef küresel optimumu destekler; süre sınırı veya kısıtlı şablon araması sonuç vermezse imkânsızlık çıkmaz. Gerçek Supabase/üretim kaydı kullanılmaz.

## Yeni teşhis (07 Aralık) ve ilk iş

Sabit 40 kabul vakasından yalnızca teşhis için üç kaydı ilk Worker zinciriyle tekrar oynattım. İki kontrol, orijinal stok/kesim girdisinde planların tam olduğunu doğruladı. Bu örnekler yeni algoritma ayarı için kullanılmayacak.

- 930103: 13 levha ve 23.483 maliyet eski uzun referansla aynı. Güvenli sınır farkı yüksek olsa da bundan daha iyi plan bulunduğu sonucu çıkmaz; ayrı alt sınır araştırması.
- 930124: 16→15 levhalık fiziksel farkın tamamı 18 mm gövde grubunda (8→7). Maliyet 29.698; eski uzun referans 28.048. Var olan bağımsız grupların çevrimdışı birleştirilmesiyle doğrulanmış maliyet üst sınırı 28.012.
- 930101: motor 25.408, önceki uzun maliyet referansı 24.557. Motorun gövde planı ile referansın kapak/arkalık planları, birbirinden ayrık stok gruplarında birleştirildiğinde iki denetimle 23.813 maliyetli tam plan var. Bu **çevrimdışı üst sınır ölçümü**, motorun çevrimiçi kazancı veya küresel optimumu değil. Varlık kanıtı, grup düzeyinde yeterince çeşitli adayların değerini gösterir.

Sıra: (1) ayrı geliştirme/holdout tohumlarıyla 20–25 levhalık heterojen sıkı stok, farklı kesim ağaçları, yön, farklı pozitif kerf/trim ve gerçekçi tekrar oranı; (2) uzun referansın adaylarını bütün proje yerine ayrık malzeme grubu düzeyinde de birleştirerek daha dürüst referans üret; (3) ikili uyumu yalnız güvenli filtre ve fiziksel aday üretmek için uyumlu kapsamlarda kullan; bütçeli grup yeniden paketlemeyle eşit duvar süresinde A/B. Kazanç yoksa prototipi canlıya taşımadan kayıtla. Eski 40 sabit kabul projesini regresyon için koru, ayarlama verisi yapma.