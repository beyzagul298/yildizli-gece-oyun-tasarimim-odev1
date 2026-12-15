# Yıldızlı Gece

## Proje açıklaması
Yıldızlı Gece, aynı renkten blokları eşleştirerek Vincent van Gogh'un
**"Yıldızlı Gece" (1889)** tablosunu boyadığınız bir eşleştirme (match-3) oyunudur.
Üstte renkli bloklardan oluşan bir ızgara, altta ise boş bir tuval bulunur.
Aynı renkten 3 blok yan yana veya alt alta geldiğinde bloklar patlar ve tuvale
fırça darbeleri düşer. 40 hamle içinde tabloyu tamamlamak hedeflenir.

## Özellikler
- 6x5 blok ızgarası, 5 renk (renk körlüğüne yardımcı olması için her rengin sembolü de var)
- Dokunup komşuya dokunarak veya parmakla kaydırarak blok değiştirme
- Blokların düşmesiyle oluşan zincirleme eşleşmeler (cascade)
- Her patlayan blokla boyanan, kodla çizilmiş 24x16 piksel "Yıldızlı Gece" tablosu
- Eşleşme yapmayan hamle sayılmaz; hamle kalmazsa bloklar otomatik karışır
- Puan: boyanan yüzde (en fazla 500) + tamamlama bonusu (200) + artan her hamle için 20
- Supabase ile ortak skor tablosu (internet yoksa telefonda yerel skor)

## Kullanılan teknolojiler
- React Native (Expo) ve Expo Go
- JavaScript
- Supabase (PostgreSQL, RPC fonksiyonları)
- AsyncStorage (yerel skor yedeği), expo-haptics (titreşim)

## Veritabanı yapısı
Tablo ve fonksiyonlar `skorlar.sql` dosyasındadır.

**`skorlar` tablosu**

| Sütun  | Tür         | Açıklama                    |
|--------|-------------|-----------------------------|
| id     | bigint      | Otomatik artan birincil anahtar |
| oyun   | text        | Oyun kodu (`yildizli-gece`) |
| oyuncu | text        | Oyuncu adı                  |
| puan   | int         | Oyunun sonundaki puan       |
| zaman  | timestamptz | Kayıt zamanı                |

**Fonksiyonlar**
- `skor_kaydet(p_oyun, p_oyuncu, p_puan)`: skoru doğrulayıp kaydeder, sırayı döndürür
- `skor_listesi(p_oyun)`: en yüksek 10 skoru döndürür

Tabloda Row Level Security açıktır; tabloya doğrudan erişilemez, sadece bu iki fonksiyon kullanılır.

## Kurulum ve çalıştırma
1. Supabase'de yeni bir proje oluşturun ve **SQL Düzenleyici**'de `skorlar.sql` dosyasını çalıştırın.
2. [snack.expo.dev](https://snack.expo.dev) adresini açın ve `App.js` içindeki her şeyi bu depodaki `App.js` ile değiştirin.
3. `App.js` içindeki şu iki satırı kendi Supabase bilgilerinizle doldurun
   (Proje Ayarları > API Anahtarları; sadece **publishable/anon** anahtarı kullanın):
   ```js
   const SUPABASE_URL = 'https://PROJE-KIMLIGINIZ.supabase.co';
   const SUPABASE_KEY = 'sb_publishable_...';
   ```
4. Telefonunuza **Expo Go** uygulamasını kurun, Snack'teki QR kodu okutun.

## Dosya yapısı
```
App.js              Oyunun tamamı (arayüz, oyun mantığı, Supabase bağlantısı)
skorlar.sql         Supabase tablo ve fonksiyonları
README.md           Bu dosya
oyun-ekrani.jpeg    Ekran görüntüsü
sonuc-ekrani.jpeg   Ekran görüntüsü
supabase-skorlar.png Ekran görüntüsü
```

## Ekran görüntüleri
![Oyun ekranı](oyun-ekrani.jpeg)
![Sonuç ekranı](sonuc-ekrani.jpeg)
![Supabase skor tablosu](supabase-skorlar.png)

## Hazırlayan
Ad Soyad: BEYZA GÜL DAVARCI
Öğrenci No: 26905006
