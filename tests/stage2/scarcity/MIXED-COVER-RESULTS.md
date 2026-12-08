# Karma kıt stok: sınırlı fiziksel desen örtüsü

8 Aralık 2026. Kaynak taban `b6d86515`, üretim adayı `1efb1e26`. Girdiler ve iki ayrı test kümesi [önceki pakette](README.md) donduruldu. [Tam sonuçlar](mixed-cover-results-20261208.json).

- **Kök neden:** 25 levhalık sentetik 461269 işinde arkalık/kapak desenleri, eski şablon aday listesindeki %2,5 kırpma sınırını aşıyordu. Gövde için mevcut fiziksel adayları sadece en dolu olandan seçmek, 8 parçayı son uygun levhada bir araya getiremedi. Fiziksel plan mevcuttu; stok yokluğu veya imkânsızlık değildi.
- **Düzeltme:** Önce aynı dar liste ve aynı sıralama. Yalnız talep alanı kullanılabilir stok alanının en az %90'ıysa gerçek, tam kenarlı dış kırpma aday listesi %5'e kadar genişler. Ardından gerekirse en az seçeneği kalan şekilden başlayarak eldeki fiziksel desenlerden tam bir birleşim aranır. Her yaprak gerçek parça kimliğini, her levha izinli stok kimliği ve miktarını korur. Üretim ve bağımsız kesim ağacı denetimleri tam sonucu tekrar doğrular.
- **Sınırlar:** Yalnız belirli aday listesi için arama, aynı onarım süre penceresinde; en çok 3.500 düğüm ve 220.000 aday denetimi, en fazla 180 parçalık ve 72 şekil sınıflı onarım grubu. Bulunamaması imkânsızlık, bulunması tek başına optimumluk değildir. Parametreler motorun işlem bütçesidir, kullanıcı girdi sınırı değildir.
- **Ölçüm:** 461269 ilk Worker'da iki hedefte de eksikten 157/157'ye geçti. 25 levha, 40.910 sentetik birim; bağımsız fiziksel tanık ve güvenli tamsayılı stok alanı alt sınırıyla aynı. İki amaçta da ilk tam aday 2,23 saniyenin altında. 6 geliştirme projesi × iki amaç **2/12 → 4/12 tam**, 6 genel holdout × iki amaç **0/12 → 0/12 tam**. Karma otomatik ve pek çok farklı ölçülü zor iş hâlâ açık; kısmi plan sayıları çalışma süresine bağlı değişebiliyor.
- **Ayrı aktarım deneyi:** Daha önce denenmemiş dört 20–25 levhalık karma özel proje, her biri iki amaçta. Normalize girdi özeti adaydan önce kaydedildi; **2/8 → 2/8 tam** ve önceki başarılı projenin hedef değerleri aynı. Bu deney aday seçmek için kullanılmadı.
- **Negatif kontrol:** 25 levhalık vakada bir stok türü sıfırlanınca bağımsız alan sınırı bile yetmedi; iki hedefteki geçerli pozitife karşı, bu kontrol tam plan üretmedi. Geçersiz sunulan plan ve çelişkili kanıt yok.

Koşum (Node; gerçek iPhone ölçümü değil):

```sh
node tests/stage2/scarcity/mixed-cover.cjs
node tests/stage2/scarcity/run.cjs comparison.json
BEY_SRC=/path/to/base-checkout/docs node tests/stage2/scarcity/run.cjs baseline.json
```
