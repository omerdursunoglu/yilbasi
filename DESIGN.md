# DESIGN.md — 2027 × MANIFEST (VIP Kulüp & Y2K Pop Sahnesi)

## 1. Visual Theme & Atmosphere
**Concept:** **VIP Kulüp & Y2K Pop Sahnesi — 2027** (Spotify Wrapped + VIP Sahne Arkası Bileti + Modern Parti Arcade).

Bu arayüz, Ece'nin 31 Aralık 2026 TikTok canlı yayınında iPad üzerinden kameraya çevireceği ana sahne ve izleyicilerin kendi telefonlarından (TikTok in-app WebView / iOS Safari / Android Chrome) aynı anda oynayacağı canlı parti arenası için tasarlanmıştır.

- **Kamerada Okunabilirlik:** Stüdyo ışığı ve telefon kamerası karşısında parlamayan derin obsidyen yüzeyler üzerinde yüksek kontrastlı sıcak fildişi metinler ve büyük editoryal başlıklar.
- **Atmosfer:** Kulüp sahne arkası VIP bileti, analog-dijital stadyum skorbordu, sıvı krom parıltıları ve şampanya altını vurgular.
- **Canlı Arka Plan:** Düz veya yapay mor-pembe mesh gradientler yerine sayfa arkasında `%12–18` opaklıkta akışkan koyu altın/asit-limon ışık huzmesi ve ince plak/film dokusu.

### Kesin Yasaklar ("AI Slop" Anti-Desenleri)
- Koyu mor, indigo veya pembe mesh gradient arka planlar (`#090612`, `#9D4EDD`, `#FF2E93` vb.) **kullanılmaz**.
- Birbirinin kopyası eşit boyutlu 2×3 veya 3×2 kutu ızgaraları **kullanılmaz**.
- Kartların tepesinde anlamsız kategori hap rozetleri (`BİLGİ`, `SOSYAL`, `TREND`) ve her kartın altında tekrar eden mat gri `"Bu Oyunu Başlat"` butonları **kullanılmaz**.
- Standart Inter / Roboto / sistem varsayılanı tipografi **kullanılmaz**.

---

## 2. Color Palette & Semantic Roles

| Token | Hex | Kullanım Rolü |
|---|---|---|
| `--bg-obsidian` | `#08080A` | Ana sahne zemini (Plak Siyahı / Derin Obsidyen) |
| `--surface-carbon` | `#111115` | Birincil kart ve panel yüzeyi (Dokulu Karbon) |
| `--surface-stage` | `#18181F` | Öne çıkan sahne kartları, giriş alanları ve aktif paneller |
| `--surface-elevated` | `#22222B` | İkincil butonlar, hover yüzeyleri ve kontroller |
| `--ink-ivory` | `#F8F5EE` | Ana metin ve başlıklar (Sıcak Fildişi / Krem) |
| `--ink-stone` | `#B8B4AC` | İkincil açıklamalar ve etiketler |
| `--ink-muted` | `#9A958E` | Yardımcı ipuçları ve pasif bilgiler |
| `--accent-champagne` | `#F4C95D` | Birincil vurgu: Yılbaşı, kazanma, 1. sıra, Hero CTA |
| `--accent-chrome` | `#E6E2D8` | Sıvı krom parıltısı, VIP bilet kenarlıkları |
| `--accent-acid` | `#C8FF00` | İkincil vurgu: Aktif seçimler, canlı ibareler, mikro enerji |
| `--accent-ruby` | `#FF2E54` | Kritik uyarı: Yalnızca Panik/Temizle butonu, son 5 sn sayacı, bomba/hata |
| `--status-mint` | `#22E58B` | Doğru cevap, onay ve başarılı bağlantı |
| `--rank-silver` | `#D4D8E0` | Podyum 2. sıra |
| `--rank-bronze` | `#D98A4E` | Podyum 3. sıra |

---

## 3. Typography & Hierarchy (`latin-ext` Tam Uyumlu)

Türkçe karakterler (`ğ, ü, ş, ı, İ, ö, ç`) tüm ağırlıklarda eksiksiz desteklenir:

- **Display / Sahne Başlıkları:** `'Syne'`, `'Unbounded'`, sans-serif — cesur ağırlıklar (`700`, `800`), sıkı harf aralığı (`letter-spacing: -0.03em`).
- **Gövde & Kontroller:** `'Plus Jakarta Sans'`, sans-serif — net, okunaklı, 14–16px arası temel okuma boyutu.
- **Sayısal / Skorbord / Geri Sayım:** `'JetBrains Mono'`, monospace — `font-variant-numeric: tabular-nums` ile saniye ve puan güncellemelerinde sıfır titreme.

---

## 4. Layout & Component Architecture

### A. Tek Satır Üst Komut Şeridi (`TopBar`)
- **Sol:** `2027 × MANIFEST` tipografik VIP logo + canlı oyuncu sayacı (`● N Kişi Sahnede`).
- **Orta:** Dijital stadyum skorbordu stilinde `2027 GERİ SAYIMI` (Gün / Saat / Dakika / Saniye kutucukları, `NumberTicker` animasyonu ile).
- **Sağ:** Web Audio API **Ses Aç/Kapa** düğmesi, moderatör için **Moderatör Çekmecesi** aç/kapa butonu ve her an tek dokunuşla erişilebilen yakut kırmızısı **`PANİK / TEMİZLE`** kalkan butonu.

### B. Asimetrik Bento Lobi (`LobbyView`)
1. **VIP Sahne Kartları (Oyuncular):** Düz metin listesi yerine her oyuncuya baş harflerinden ve özel renk/geometri imzasından oluşan VIP sahne kartı. Ece (moderatör) yanında altın taç. Tek tıkla `"Davet Linkini Kopyala"` aksiyonu.
2. **Gecenin Ana Sahnesi (Hero Spotlight Kartı):** Moderatörün seçtiği veya üzerine geldiği oyun üstte geniş sahne kartına çıkar. `BorderBeam` + `Spotlight/3D Tilt` efektiyle öne çıkar, oyun açıklaması ve tek büyük şampanya-altını **`SAHNEYİ BAŞLAT`** butonu (moderatör için) yer alır.
3. **Oyun Destesi (Asimetrik Bento / Yatay Akış):** Kalan oyunlar her birine özel minimal çizgili büyük ikonlar ve kendine özgü vurgu çizgisiyle sunulur. Kartın tamamı tıklanabilir; kartlarda kategori hap rozetleri ve tekrar eden gri butonlar yoktur.

### C. Görsel Podyum ve Canlı Sıralama (`LeaderboardPanel` & `PodiumView`)
- **İlk 3 Podyumu:** 1. Altın (`#F4C95D`), 2. Gümüş (`#D4D8E0`), 3. Bronz (`#D98A4E`) görsel podyum blokları.
- **Akıcı Sekme Anahtarı:** Framer Motion `layoutId` yay animasyonlu `Aktif Oyun` / `Genel (F1 En İyi 3)` geçişi.
- Puan değişimlerinde `NumberTicker` animasyonu.

### D. Oyun İçi Yayın Sahnesi Modu (`games/*`)
- **Süre Enerji Barı (`RoundTimerBar`):** Ekranın tepesinde akıcı renk değiştiren enerji barı (şampanya altınından son 5 saniyede yakut kırmızısına).
- **Yüksek Kontrastlı Tipografi:** Soru ve senaryolar kameradan uzak mesafede okunabilecek ölçekte merkezde.
- **Dokunsal Seçenek Kartları:** Mobil başparmak için en az `56px` yükseklik, `active:scale-[0.97]` fiziksel tepki ve anında ses geri bildirimi.
- **Özel Sahne Mekanikleri:**
  - *Emoji Şifresi:* Büyük, dokunmatik dostu özel emoji seçici ızgarası ve sahne vitrini.
  - *Gece Yarısı Paniği:* Ekranda nabız gibi atan dinamik **"Sıcak Patates / Geri Sayım" halkası** ve harf/kategori stadyum göstergesi.

---

## 5. Micro-Interactions, Motion & Audio (`soundEngine.ts`)
- **React-Bits & MagicUI Desenleri:** `AuroraStage` (düşük opaklıklı akışkan ışık huzmesi + grain), `NumberTicker` (puan ve geri sayım rakamları), `BorderBeam` (aktif/hero sahne çerçevesi), `SpotlightTiltCard` (fare/dokunmatik takipli 3D derinlik ve ışık).
- **Web Audio API Ses Motoru (`client/src/lib/soundEngine.ts`):** Harici ses dosyası olmadan sentezlenen hafif sesler:
  - `playPop()`: Buton/seçenek tıklamalarında tok pop.
  - `playChime()`: Doğru cevap, onay ve kabulde kristal chime.
  - `playTick(urgent)`: Son 5 saniyede kalp atışı / tik sesi.
  - `playCelebration()`: 00:00 ve podyumda kutlama akoru + konfeti.
  - Üst bardaki ses toggle'ı ile tüm cihaz içi sesler tek dokunuşta susturulabilir (varsayılan açık, tarayıcı etkileşim politikasına tam uyumlu).

---

## 6. Responsive & Verification Matrix
- **iPhone / TikTok WebView (`390×844`, `100dvh`):** Tek sütun akıcı düzen, sıfır yatay taşma (`overflow-x: hidden`), başparmak dostu `>= 44px` dokunma hedefleri.
- **iPad Canlı Yayın Ekranı (`820×1180`):** İki sütunlu dengeli sahne + canlı sıralama, moderatör çekmecesi ve anlık panik kalkanı.
- **Masaüstü (`1440×900`):** Geniş asimetrik bento lobi ve sabit sağ podyum/sıralama sütunu.
