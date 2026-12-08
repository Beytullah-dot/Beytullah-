# Beythaus Cut — plan kalitesini geliştirme

**8 Aralık 2026, taban `05ed0f3447b0b547e0dcd48444c714e37dbda006`.** Geçerli bir plan bulmak ve en iyi planı kanıtlamak farklı hedeflerdir. İlk tam plan korunur; farklı fiziksel levha dizileri kalan zaman içinde aynı hedefe göre karşılaştırılır.

## Ek arama: farklı stok açma sıraları

Önceki aday araması ve bütçesi aynen önce çalışır. Ardından süre ve iş boyutu uygunsa, başlangıçta daha küçük levhayı öne alan alan sıralaması ayrıca denenir. Malzeme gruplarında farklı stok tercihleri ve yerleştirme başlangıçları da denenir. Her aday iki fiziksel doğrulayıcıdan geçer. Kullanıcının seçtiği levha/maliyet hedefi değişmez; eşitlikte en büyük kullanılabilir tek artık tercih edilir. İlk adayın yayımlanması ek aramayı beklemez. Modele veya stok miktarlarına dokunulmaz. Arama durursa mevcut doğrulanmış plan korunur.

## Tanı ve hedef regresyonu

- 168 parçalık kıt stok örneği (930124): taban 16 levha ve maliyet hedefinde 29.698 sentetik fiyat birimi. İlk deney 15 levha ve 28.012 birim gösterdi; eski uzun referans 15 levha ve 28.048 birimdi. 15 levha, bağımsız aramada bulunmuş eski referansı yakalamaktır. Ürünün güvenli sayım alt sınırı 14 olduğundan kanıtlı optimum etiketi henüz verilmez.
- 930122 maliyet hedefinde taban 21.262, hedef referans 20.942. Yeni CI deneyi iki örneğin iki hedefini de fiziksel olarak denetler ve hedef değerleri kontrol eder.
- `tests/stage2/alternate-stock-order.cjs` iki hedef örneğini çalıştırır. `BEY_BASELINE_ROOT=/path/to/base BEY_STOCK_MATRIX=1 node tests/stage2/alternate-stock-order.cjs results.json` aynı makinede iki hedefi ve önceki iki tohum kümesinin dışında dondurulmuş 12 yeni örneği karşılaştırır. Yeni örnekler referans optimum değil, bağımsız fiziksel tanıkla mümkün olduğu doğrulanan işlerdir. Önceki 40×2 ticari kabul dağılımı ayrı bir regresyondur.

## Sıradaki en küçük kanıt

930124 girişinde bütün grupların toplam kanıt sınırı 14, çalışma planı 15. Kalan bir levhalık fark 15 parçalı `panel|front18` grubundadır: ürün alt sınırı 1, doğrulanmış yerleşim 2. Geçici bağımsız araştırmada, 4 mm kerf ile bu grubu **daha serbest** bir giyotin ağaç modelinde tek 2800×2100 veya 3660×1830 levhaya sığdıran şekil bulunmadı. Bunu ürün kanıtına çevirmeden önce normalleştirilmiş veriyi arşivden doğrudan kullanarak yeniden üret; tüm yasal stok ve dönüşleri kapsayan bağımsız oracle, muhafazakâr tam sayı boyutları, süre/kaynak kesilmesinde UNKNOWN ve kesirli kerf testleri zorunlu. Başarı, tüm projelerde optimum garantisi değildir. Kalan maliyet farkları bu sayım kanıtından ayrı ele alınır.
