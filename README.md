# 3B İsimli Gül Buketi Animasyonu

Siyah zemin üzerinde dikey (`9:16` / `1080×1920`) olarak açılan, seçilen ismin yan yana tekrarından oluşan 3B gül buketi ve farklı 3B şekil / çerçeve animasyonu. Harici kütüphane veya CDN gerektirmez; doğrudan tarayıcıda ve **GitHub Pages** üzerinde çalışır.

## Özellikler
- **Yan Yana Bütün İsim (`Sude Sude Sude`):** Tüm güller, yapraklar, saplar, buket ambalajı, kurdele, cipso ve iç çerçeve gülleri girilen isimle oluşturulur.
- **7 Farklı 3B Şekil:** Gül Buketi, 3B Kalp, Kelebek, Yıldız, Sonsuzluk (∞), Taç, Gül Küresi.
- **9 Farklı İç Çerçeve:** Kutu (Dikdörtgen), Kalp, Çelenk (Daire), Oval, Elmas, Kemer, Yıldız, Kelebek, Sonsuzluk.
- **Kelebek Çerçevesi Özel Finali (+5 sn → 20 sn):** 15. saniyeden sonra güller tam bir kelebeğe dönüşür, kanat çırpar ve altın yıldız tozu iziyle uçup gider.
- **Çift Çizim Motoru:** Varsayılan **WebGL (WebGL2/WebGL1 instanced quads)** ve optimize edilmiş **Canvas 2D** modu arasında geçiş.
- **Video İndirme:** `MediaRecorder` ile doğrudan tarayıcıdan 15 sn (Kelebek çerçevesinde 20 sn) dikey MP4/WebM video kaydı.

## Klasör Yapısı
```text
sude-gul/
├── index.html             # Ana sayfa ve kontrol arayüzü
├── README.md              # Proje açıklaması
├── .gitignore
├── css/
│   └── style.css          # Sayfa ve kontrol çubuğu stilleri
└── js/
    ├── config.js          # Sabitler, renk paletleri, matematik ve sıralama yardımcıları
    ├── atlas.js           # Tek power-of-two kelime atlası, statik efekt ve metin önbellekleri
    ├── shapes3d.js        # 7 farklı 3B dış şekil oluşturucu
    ├── frames2d.js        # 9 farklı iç gül çerçevesi ve kelebek dönüşüm/uçuş görselleri
    ├── renderer-webgl.js  # WebGL2/WebGL1 instanced-quad çizici
    ├── renderer-2d.js     # Optimize Canvas 2D çizici, geçiş efekti ve iç sahne/kelebek finali
    ├── recorder.js        # 15 sn / 20 sn video kaydı ve indirme
    └── app.js             # Arayüz olayları, URL parametreleri ve animasyon döngüsü
```

## GitHub'a Yükleme ve GitHub Pages ile Yayınlama
1. GitHub'da yeni bir depo (repository) oluşturun (ör. `sude-gul`).
2. Bu klasörde aşağıdaki komutları çalıştırın:
   ```bash
   git remote add origin https://github.com/<kullanici-adin>/sude-gul.git
   git branch -M main
   git push -u origin main
   ```
3. Canlı site olarak yayınlamak için GitHub depo ayarlarından **Settings → Pages → Build and deployment → Source: Deploy from a branch (`main` / `/ (root)`)** seçin.

## URL Parametreleri (İsteğe Bağlı)
- `?shape=heart` (`bouquet`, `heart`, `butterfly`, `star`, `infinity`, `crown`, `dome`)
- `?frame=butterfly` (`rect`, `heart`, `circle`, `oval`, `diamond`, `arch`, `star`, `butterfly`, `infinity`)
- `?mode=webgl` veya `?mode=2d`
- `?fps` (FPS göstergesini açar)
- `?t=9.4` (animasyonu belirli saniyede dondurur)
