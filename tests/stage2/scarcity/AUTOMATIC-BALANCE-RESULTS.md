# Karma otomatik: malzeme kapasitesine göre ilk adaylar

8 Aralık 2026. Taban: `bbfc998c616df69e0233c4ed3a9fca3def0845cc` (PR #66).

Önceki arama en ucuz uygun malzemenin sırasını izleyerek ilk adayları
üretiyordu. Büyük atama uzayında yalnız son birkaç satır değiştiği için,
bir malzeme grubu fiziksel stok alanının %152–180'iyle yüklenirken başka
izinli stok boş kalabiliyordu. Bu, stok yokluğu değil, aday sırası sorunuydu.

- Yalnız ilk fiyat-tabanlı eşleme bir grubun kullanılabilir stok alanını
  aşıyorsa, büyük alanlı ve esnek olmayan satırlar öncelikli en çok dört dengeli
  dağılım eski sıranın önüne eklenir; yinelenen adaylar ikinci kez koşulmaz.
- Kullanılabilir alan geometrik bir sıralama ipucudur. Uygun malzeme,
  kalınlık, döndürme, yön, adet ve fiziksel giyotin kuralları aynen uygulanır.
  Bu aşama hiçbir malzemeyi imkânsız olarak etiketlemez ve optimum kanıtlamaz.
- Aynı parçanın adet satırı ayrı malzemelere bölünmez. Stok tanımı ve fiyatı
  değişmez; fiyatı bilinmeyen stok sıfır maliyetle kabul edilmez.
  Ürün yalnız gerçek izinli stokla kesilebilen adayları mevcut doğrulayıcılarla denetler.

## Analitik kontrollere ait sonuçlar

Aynı işte iki 18 mm izinli malzeme ve levha başına 4 fiziksel kare
(2 × 2 tam kenarlı giyotin, testere payı 4 mm). Daha ucuz bir 8 mm satır ve
izin dışı satır kullanılmadı. Testler Node üzerinden gerçek ilk Worker'ı
çağırır; gerçek cihaz testleri değildir.

| Test | Önce | Sonra |
|---|---:|---:|
| 4 levha, iki amaç | 13/16 parça; eksik | 16/16 parça; 4 levha |
| 20 levha, iki amaç | 45/80 parça; eksik | 80/80 parça; 20 levha |

Her tam sonuç üretim denetçisi ve bağımsız kesim ağacı tekrarıyla geçti.
Adetli satır ve bilinmeyen fiyat kontrolleri geçti; fiziksel stok
eksiltildiğinde tam plan çıkmadı. Eksik planın maliyeti, tam planla kıyaslanmaz.

```sh
node tests/stage2/scarcity/automatic-balance.cjs
OBSERVE_BASELINE=1 BEY_SRC=/path/to/base/docs node tests/stage2/scarcity/automatic-balance.cjs
```

## Önceden dondurulmuş çeşitli işlerde kapsam

[İki amaç ve ilk Worker kayıtları](automatic-balance-results-20261208.json).
Her iki amaç aynı yerleşen adetleri verdi. Talep ve stok değişmedi.

| Ayrı küme | Levha referansı | Yerleşen / gereken |
|---|---:|---:|
| Geliştirme 461297 | 24 | 116/186 → 162/186 |
| Geliştirme 461299 | 21 | 93/129 → 118/129 |
| Bağımsız holdout 762049 | 25 | 140/205 → 179/205 |
| Bağımsız holdout 762053 | 22 | 97/153 → 133/153 |

Bu dört daha zor projede **tam plan sayısı değişmedi**. Rakamlar eksik
parçaların azaldığını gösterir; bu planlar üretime verilmez. Otomatik
eşleme tek başına dar stokta zor geometriyi çözmez.
