# 20–25 levhalık kıt stok stres paketi

Bu paket, [önceki ticari kabulün](../results/commercial-acceptance-20261207.json) yerine geçmez. **12 yeni sentetik proje:** 6 geliştirme, 6 ayrı holdout. Her iki kümede ikişer tek tip, karma özel ve karma otomatik proje; her modda hem çok tekrar eden hem daha çeşitli ölçüler. Levha ve kayıtlı maliyet ayrı çalıştırılır. Önceki 40 kabul tohumu burada kullanılmaz.

## Girdi ve fiziksel tanık

- 20–25 levha gerekir: her proje için 20 veya daha yüksek bağımsız tamsayılı stok-alanı alt sınırı ve en fazla 25 levhalık tam, çift denetimli bir fiziksel plan var. **Yalnızca mevcut stok adedini sayarak 20–25 demiyoruz.**
- 2800×2100 ve 3660×1830 mm panel, her malzeme için bir küçük sınırlı artık; 18/8 mm kalınlık (tek tipte 18 mm), 3/3,2/4 mm kerf, 5/10 mm trim. Serbest, enine ve boyuna parçalar var. Alternatif stok satırı olduğu halde iyi yerleşim için alan çok sıkı.
- Her levha için 5–10 parçalı, birden çok eksene dallanan fiziksel ağaç; bazılarında 60–120 mm artık. Testere payı her kesimde yer ayrılarak modellenir. Geometriler kabin/cephe ölçeğinde fakat ağaçtan türetilen, yüksek doluluklu **yapay stres örnekleridir**, gerçek atölye dağılımı veya alışılmış dolap siparişi değildir.
- Levha eşleşmesi ve tanık ağaçları yalnız ölçüm sürücüsünde kalır. Motor levha tanığından bağımsız kimlik ve satır sırasıyla normalize parça ve izinli stok listesini alır. Karma otomatikte dekor atamasını bizzat Worker yapar; sürücü özgün parça kimliği/ölçü/yön ile izinli stok kapsamının değişmediğini doğrular. Stok dışlama arayüzü bu Node koşusunda test edilmez; test, Worker'a ulaşan izinli listeyi ve denetçilerin yasak stoklu planı reddettiğini kontrol eder.
- [Dondurulmuş SHA-256 manifest](manifest.json) normalize girdileri sabitler. Referans; çift denetimden geçmiş yapıcı tanık ve grup başına 24 bağımsız kurucu deneme, hedef ve en büyük tek artıkla sıralanır. Bu 60 saniyelik bir arama veya evrensel optimum iddiası değildir. Otomatik modda bağımsız alt sınır dekoru gevşetir, kalınlığı gevşetmez; sabit dekorlu tanık yalnız üst sınırdır.
- Dışlanan stok ya da yetersiz stoklu tanık iki denetçi tarafından reddedilir. Geçerlilik için üretim denetçisi ve üretim motorundan bağımsız fiziksel kesim tekrarı kullanılır. Tam plan yoksa p95 tam-plan süresine gizlice başarı eklenmez: sonuç ve metrik `null`, yerleşen azami parça ve süreç süresi ayrı kalır. Kanıt denetimi, yayımlanabilir tam plana ait Worker alt sınırını etkin referans ve plan değeriyle karşılaştırır; eksik plan “kanıtlı” sayılmaz.

## Tekrar çalıştırma

```sh
node tests/stage2/scarcity/run.cjs --check-fixtures
BEY_SCARCITY_SPLIT=development node tests/stage2/scarcity/run.cjs development.json
BEY_SCARCITY_SPLIT=holdout node tests/stage2/scarcity/run.cjs holdout.json
```

Sabit aday seçildikten sonra holdout ile karşılaştır. Holdout'u algoritma ayarı için, ticari başlangıç 40'ını da yeni eğitim için kullanma. İlk hesapta kullanıcı arayüzündeki 2,9 sn (tek tip/karma özel) ve 4,7 sn (karma otomatik) teslim pencereleri taklit edilir; Node Worker mantığını çalıştırır, tarayıcı mesaj aktarımı, render, sonraki yapıcı Worker ve gerçek iPhone bu sonuca dahil değildir. Her hedef ayrı süreç, tepe RSS ilk Worker çalışması sonuna kadar (Node ve üretim denetimi dahil). Ölçüm öncesi kaynak SHA ve sonuç raporundaki Node/sistem bilgisiyle yeniden üretilebilir.

## Desen derinliğini izole eden ikinci küme

[Ayrı kilitli dört tek tip proje](depth-manifest.json): iki yeni 9/10 yapraklı yüksek tekrar vakası ve iki 6/7 yapraklı kontrol. Bu dar ailede kırpılan artık yok; karşılaştırmanın hedefi doğrudan desen derinliğidir. Her iki stok ebatı ve iki amaç koşulur. Fiziksel tanık ve bağımsız alan tabanı levha ve maliyette eşit. Önceki 12 projenin ve eski ticari 40'ın paydasına eklenmez.

```sh
node tests/stage2/scarcity/depth-verify.cjs --check-fixtures
node tests/stage2/scarcity/depth-verify.cjs depth.json
```

CI iki kümenin girdi kilidini ve fiziksel tanıklarını kontrol eder. Tam zamanlı karşılaştırmalar ayrıca çalıştırılır; rastlantısal CI hız gecikmesi, senaryoyu fiziksel olarak imkânsız saydırmaz.

## 7 Aralık karşılaştırması

[Ölçümler, kaynak kimlikleri ve vaka sonuçları](results-20261207.json).

| Ayrı örneklem | İlk Worker: önce → aday |
| --- | --- |
| Geliştirme (6 × 2 amaç) | 0/12 → 2/12 tam. 461207: 140/160 → 160/160 parça, 20 levhada, iki amaçta. |
| Genel holdout (6 × 2 amaç) | 0/12 → 0/12 tam. Karma ve çeşitliliği yüksek stres sınıfı açık. |
| Yeni 9/10 yapraklı hedefli kontrol (2 × 2 amaç) | 0/4 → 2/4 tam. 869003: 162/190 → 190/190 parça, 20 levhada. Diğer proje eksik. |
| 6/7 yapraklı kontrol (2 × 2 amaç) | 4/4 → 4/4 tam; levha/maliyet aynı. |

Tam adaylarda iki denetim geçti ve referansa aykırı kanıt yok. Dar geliştirme: en az 96 fiziksel parçalı, en fazla 24 ölçü/özellik sınıfı olan bir malzeme grubunda desen derinliği 8 yerine 10'a kadar denenir; süre, durum ve birleşim bütçeleri sabit. Genel kıt stok başarı iddiası yok. 461207 ve 869003 için 20 levha ve 35.050 sentetik maliyet eşit bağımsız alt/üst sınırla doğrulandı.

869003'ün fiziksel tanığını doğrudan kanıt Worker'ına vermek, eski genişletilmiş alan hesabında 20 levha/35.050 yerine 21/35.395 alt sınırını yeniden üretti. 3,2 mm kerfte parçaların toplamı ile aynı alanın levha başına toplamı arasında yaklaşık 0,00000021 mm² kayan nokta farkı oluşuyordu. Ortak güvenli tamsayı ızgarası bu farkı kaldırır. Desteklenmeyen hassasiyet veya taşmada bu isteğe bağlı sıkı sınır atlanır; çelişkili sınır sonuç olarak dönmez.
