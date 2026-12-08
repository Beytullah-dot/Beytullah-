# Beythaus Cut — plan kalitesini geliştirme

**8 Aralık 2026, taban `05ed0f3447b0b547e0dcd48444c714e37dbda006`.** Geçerli bir plan bulmak ve en iyi planı kanıtlamak farklı hedeflerdir. İlk tam plan korunur; farklı fiziksel levha dizileri kalan zaman içinde aynı hedefe göre karşılaştırılır.

## Ek arama: farklı stok açma sıraları

Önceki aday araması ve bütçesi aynen önce çalışır. Ardından süre ve iş boyutu uygunsa, başlangıçta daha küçük levhayı öne alan alan sıralaması ayrıca denenir. Malzeme gruplarında farklı stok tercihleri ve yerleştirme başlangıçları da denenir. Her aday iki fiziksel doğrulayıcıdan geçer. Kullanıcının seçtiği levha/maliyet hedefi değişmez; eşitlikte en büyük kullanılabilir tek artık tercih edilir. İlk adayın yayımlanması ek aramayı beklemez. Modele veya stok miktarlarına dokunulmaz. Arama durursa mevcut doğrulanmış plan korunur.

## Tanı ve hedef regresyonu

- 168 parçalık kıt stok örneği (930124): taban 16 levha ve maliyet hedefinde 29.698 sentetik fiyat birimi. İlk deney 15 levha ve 28.012 birim gösterdi; eski uzun referans 15 levha ve 28.048 birimdi. 15 levha, bağımsız aramada bulunmuş eski referansı yakalamaktır. Bu ilk sürümde alt sınır 14'tü; PR #74 ile iki aday stok şekli de elendi ve 15 levha daha sonra ürün içinde kanıtlandı.
- 930122 maliyet hedefinde taban 21.262, hedef referans 20.942. Yeni CI deneyi iki örneğin iki hedefini de fiziksel olarak denetler ve hedef değerleri kontrol eder.
- `tests/stage2/alternate-stock-order.cjs` iki hedef örneğini çalıştırır. `BEY_BASELINE_ROOT=/path/to/base BEY_STOCK_MATRIX=1 node tests/stage2/alternate-stock-order.cjs results.json` aynı makinede iki hedefi ve önceki iki tohum kümesinin dışında dondurulmuş 12 yeni örneği karşılaştırır. Yeni örnekler referans optimum değil, bağımsız fiziksel tanıkla mümkün olduğu doğrulanan işlerdir. Önceki 40×2 ticari kabul dağılımı ayrı bir regresyondur.

## Tek levha elemesi: 930124

15 parçalık sabit yönlü `front18` grubu iyimser alanda tek levhaya sığar görünüyor. Geometri kanıtı her iki stok şekli (2800×2100 ve 3660×1830 mm) için tüm giyotin ağaçlarının daha geniş bir modelini tüketip tek levhayı eler. Model yalnız kullanılmayan alt ağaçları atar, parça ve kerfi 0,01 mm kadar veya kesir sınırında daha fazla küçültür, stoğu en az 0,01 mm büyütür ve yaprak kenarlarındaki talaş kısıtını kaldırır. İki dolu alt ağacın arasındaki kerf korunur. Yaprak izinleri yalnız gevşetilir; aynısı diğer stok uygunluğunda da geçerli. Sığma sonucu üretim planı değildir. Tamamlanmayan arama, otomatik malzeme ataması veya belirsiz fiyat yeni bir kesin sonuç üretmez.

Diğer dört grubun güvenli minimumları toplam 13, bu grubun minimumu 2. Birlikte **15 levha**, bağımsız fiziksel olarak doğrulanmış 15 levhalık plana eşit. İki en ucuz kullanılabilir birimin adetli toplamı bu testte maliyet alt sınırını **25.335 → 27.955** yapar; 28.012 birimlik mevcut maliyet planında **en çok 57 birim** iyileştirme alanı kalır (alt sınırın yaklaşık %0,20 üstü). Bu, maliyetin veya en büyük artığın optimum olduğunun ispatı değildir.

- Yerel deterministik kapı: `node tests/stage2/single-board-shape-bound.cjs`. 220 bağımsız küçük kesim-pozisyonu oracle örneği: 83 tek levhada mümkün, 137 tek levhada fiziksel olarak elenir, sıfır yanlış eleme. Kesirli kerf, trim, döndürme, alternatif/tükenmiş stok, süre/iş/durum sınırı, otomatik atama ve bilinmeyen fiyat kapsanır.
- İlave bağımsız sayım: `g++ -O3 -std=c++17 tests/stage2/indexed-board-oracle.cc -o /tmp/bey-indexed && node tests/stage2/single-board-shape-bound.cjs /tmp/bey-indexed`. İki stokta ayrı ayrı 32.767 indeksli alt küme (çoğaltma sıkıştırması yok); 31.590 ve 32.761 alt kümede iyimser zarf var, tam parça kümesinde iki stok için de yok.
- Matris: PR #73 tabanıyla aynı ortamda `node tests/stage2/commercial-portfolio.cjs <çıktı.json>`; yeni ilk-plan tohumları `BEY_BASELINE_ROOT=<önceki kaynak> node tests/stage2/single-board-proof-holdout.cjs <çıktı.json>`. Optimum etiketi kapalı/başarısız aramada değiştirilmez; UI ilk planı kanıt Worker'ını beklemez.

## Sınırlı maliyet takası: 930101

Önceki taban [PR #74](https://github.com/Beytullah-dot/Beytullah-/pull/74). 930101'deki eski referans 24.557, önceki ürün sonucu 25.408 sentetik birim. Sabit yönlü panel grubunda 3 aynı büyük levha varsa motor, 2 büyük levhayı tutup kalan biri yerine maliyeti daha düşük iki küçük stok kullanmayı dener. Uzun parçalar büyük levhalarda birer boy şeridine alınır; diğerleri yandaki şeritlere ve küçük levhalara kesim payıyla yerleştirilir. Stok adetleri, kalınlık, fiyat ve dönüş izinleri gevşetilmez. Her tam aday fiziksel kesim ağacını ve bağımsız denetimi geçer. Limitte önceki plan kalır; bu arama bir optimumluk ispatı değildir.

- 145 parçalık 930101: aynı girdiyi alan Worker 25.408 yerine 23.813 sentetik birime ulaştı (%6,28); maliyet seçildiğinde 13 yerine 14 levha kullanıldı. Yalnız değişen 23 parçalık grup 7.860→6.265. Eski referansın bir yerleşim planı ürün koduna girmez.
- Yalnız maliyet modu, fiyatı bilinen mevcut tam planda denenir. Mevcut ilk aday ve önceki arama sırası değişmez, 2,55 s iç arama / 2,9 s UI sınırının kalan kısmı kullanılır. Aynı maliyette kullanılabilir en büyük tek artık korunur. En az levha hedefinde bu takas yok.
- Yerel kapı: `node tests/stage2/anchored-stock-exchange.cjs`. Karşılaştırma: PR #74 ve aday için `node tests/stage2/commercial-portfolio.cjs sonuç.json`; yeni 12 iş için `BEY_BASELINE_ROOT=<PR74> BEY_HOLDOUT_START=934700 node tests/stage2/single-board-proof-holdout.cjs sonuç.json`. Sentetik ölçümdür, gerçek fiyat/atölye kabulü değildir.
- Sırada: kalan maliyet farklarını son ürün matrisiyle yeniden sırala. Bir tasarruf yalnız bağımsız fiziksel doğrulamadan geçtiğinde ve iki hedefin regresyonu korununca yayımlanır.

## Aynı adette daha ucuz levha: 930104

[PR #75](https://github.com/Beytullah-dot/Beytullah-/pull/75) tabanında ana grup aramasından sonra, yalnız maliyet modunda ve tam fiyatlı geçerli plan üzerinde benzer alanlı panel stoklarından en çok iki daha ucuz levha seçilir. Yeni desenler ham parça ölçülerinden üretilir. Kota gerçek stok yazımı değildir: sonuçta özgün stok satırları geri konur ve aday hem üretim denetiminden hem bağımsız kesim tekrarından geçer. Levha sayısı sabit, izinler ve ilk plan değişmez. Bir malzeme grubunda en çok iki aday kota, kota başına en çok 24 tur, mevcut 2,55 s sınırında toplam en çok 200 ms ek deneme vardır. Süre dolarsa yalnız daha önce tamamlanmış aday denetlenir; yoksa önceki geçerli plan kalır. Bu yaklaşım maliyet optimumluğunu ispatlamaz.

- 930104, 208 parçalı sentetik iş: 146 parçalı gövdede 10 levhanın 2'si daha ucuz türle değiştirilerek grup maliyeti 23.580 → 23.004. Ön yüz grubunun bağımsız kota deneyi 4.182 → 3.910; ürün Worker'ı bu ikinci değişimi yalnız süre varsa kabul eder.
- `node tests/stage2/stock-quota-repack.cjs`: gerçek giyotin kesimler, orijinal stok/kota ayrımı, tükenen veya bilinmeyen fiyatlı stok, kalınlık ve zaman aşımı. Sabit 40×2 karşılaştırması: `node tests/stage2/commercial-portfolio.cjs sonuç.json`. Yeni 12 sentetik iş: `BEY_BASELINE_ROOT=<PR75> BEY_HOLDOUT_START=935100 node tests/stage2/single-board-proof-holdout.cjs sonuç.json`.
- Sırada: kalan referans farklarında, ilave bir küçük levha tamamen kaldırılabiliyor mu? Mevcut ilk plan ve süre değişmeden karşılaştır. Sentetik referans matematiksel alt sınır değildir.
