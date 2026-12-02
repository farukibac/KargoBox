# KargoBox

KargoBox, İşletme ve Dijital Dönüşüm dersi için hazırlanmış bir CRM, ERP ve karar destek prototipidir. Projede kullanılan şirket, akıllı kargo dolapları ve teslimat teknolojileri geliştiren hayali bir lojistik teknolojileri işletmesidir.

## Modüller

| Ekran | Görevi |
| --- | --- |
| Ana Panel | Satış, gider, faaliyet kârı, personel, stok ve operasyon sonuçları |
| İnsan Kaynakları | Çalışan kaydı, izin talepleri, performans ve maaş bilgileri |
| Pazarlama | Kampanyalar, müşteri kazanımı, dönüşüm ve yatırım getirisi |
| Satış ve CRM | Müşteriler, satış Kanban’ı, çok kalemli teklifler ve satış onayı |
| Ürün ve Stok | Yerel SVG katalog, tedarikçiler, satın alma ve stok hareketleri |
| Operasyon ve Lojistik | Sipariş hazırlığı, sevkiyat, teslimat ve yeniden planlama |
| Finans | Tahakkuk, nakit, kısmi ödeme, maaş ödemesi ve bütçe |
| Yönetim | Departman performansı, görevler, onaylar ve bildirimler |
| Raporlar | Filtreli şirket ve departman raporları, CSV ve tarayıcıdan PDF |
| Ayarlar | Şirket ve demo kullanıcı profili, görünüm, yedekler ve Sunum Rehberi |

Bir kampanyadan gelen potansiyel müşteri CRM satış hattına girer. Satış onayı tek sipariş açar, stoku azaltır ve gelir ile ürün maliyetini kaydeder. Operasyon teslimatı siparişi kapatır ve lojistik giderini kaydeder. Satın alma teslimi stoku artırır ve tedarikçi borcu açar. Tahsilat ve ödeme yalnızca nakit kayıtlarını günceller. Ana Panel ve Finans aynı defterden hesaplanır. Yönetim ve Raporlar bu kayıtlardan uyarılar ve göstergeler üretir.

## Teknolojiler

React, Vite, React Router DOM, Lucide React, Recharts, CSS ve tarayıcı LocalStorage. Ürün görselleri yerel SVG, yazı tipleri sistem fontlarıdır. Çalışma sırasında İnternet bağlantısı veya harici API gerekmez.

## Kurulum ve çalıştırma

Node.js ve npm kurulu olmalıdır. İlk bağımlılık kurulumu için İnternet erişimi veya dolu npm önbelleği gerekir. Bağımlılıklar kuruluysa bu adım atlanabilir.

```sh
npm ci
npm run dev
```

Geliştirme sunucusunun terminalde gösterdiği adresi açın. Üretim sürümünü yerelde doğrulamak için:

```sh
npm run lint
npm run build
npm run preview
```

Varsayılan üretim önizlemesi `http://localhost:4173`, geliştirme sunucusu genellikle `http://localhost:5173` adresindedir. LocalStorage tarayıcı kökenine bağlı olduğu için bu adreslerin verileri ayrıdır. Sunumda hangi adresi kullanacaksanız verileri o adreste hazırlayın veya JSON yedeğini orada geri yükleyin.

## Sunum senaryosu

Ayarlar → **Sunum Rehberi** güncel ürün, stok, fiyat, kampanya ve çalışanlardan 13 adım önerir. İşlemler formlarda kullanıcı tarafından onaylanır.

1. Ana Panel’deki göstergelerle başlayın, İnsan Kaynakları çalışanlarını ve Yönetim görevlerini gösterin.
2. **Akıllı Dolap Lansmanı** kampanyasından **Sunum Lojistik** için potansiyel müşteri oluşturun. Rehberdeki boş demo e-posta adresini kullanın.
3. CRM kartını ilerletin. Satış temsilcisi seçip **KargoBox Smart S** için iki adet, indirimsiz, onaylı teklif hazırlayın ve satışı tamamlayın.
4. Başlangıç verisinde birim fiyat ₺14.900 ve birim maliyet ₺9.500’dür. Satış ₺29.800 gelir, ₺19.000 satılan ürün maliyeti, iki adet stok çıkışı ve bir sipariş oluşturur. Rehber, katalog değişmişse ekrandaki güncel tutarları gösterir.
5. Siparişi sırayla hazırlayıp sevkiyat oluşturun ve teslimatı tamamlayın. Örnek lojistik gideri ₺450’dir. Stok sabit kalır. Finans ekranında gelir, ürün maliyeti, lojistik gideri ve açık alacağı gösterin.
6. Raporları süzün ve Yönetim İçgörüleri bölümünde sayısal dayanakla önerilen aksiyonu gösterin.

## Yedekleme ve geri yükleme

- **Ayarlar → Veri Yönetimi → JSON yedeği indir** ile tüm departmanları ve ayarları dışa aktarın.
- Geri yüklemede uygulamanın ürettiği güncel biçimdeki JSON’u seçin. Doğrulamadan sonra mevcut veriyi önce indirme seçeneğini kullanabilir ve `GERİ YÜKLE` yazarak işlemi onaylayabilirsiniz.
- Başlangıç demosuna dönmek için `DEMO SIFIRLA` yazıp onaylayın. Geri yükleme ve sıfırlama yalnızca KargoBox’un LocalStorage anahtarına yazılır.
- JSON dosyaları profil ve müşteri bilgisi içerebilir. Sunum için hayali veri kullanın.

## Bilinen sınırlamalar

LocalStorage, tek tarayıcı ve kökene bağlı yerel depolamadır. Bu prototip gerçek kimlik doğrulama, yetki, sunucu veritabanı veya kurumsal çok kullanıcılı erişim sağlamaz. Yönetim İçgörüleri açık kurallar ve eşikler kullanır. Makine öğrenmesi veya üretken yapay zekâ içermez.

Finans faaliyet kârını kayıtlı maliyet ve faaliyet giderinden hesaplar. Vergi ve faiz modellenmez. 30 başlangıç demo satışında maliyet, örnek olarak satış gelirinin %58’idir. Bu kayıtlar etiketlidir. Geçmiş kanıtı olmayan kullanıcı satışlarına maliyet yazılmaz. Eski miktar ve teslim tarihi eksikleri ilgili miktar ve teslimat performansı hesaplarına girmez.

Teslimat takip numaraları ve adresleri demodur. Tarayıcı yazdırma arayüzünde **PDF olarak kaydet** seçilerek filtreli rapor dışa aktarılır. Gerçek kargo takibi, banka veya ödeme ağı entegrasyonu yoktur.
