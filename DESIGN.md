# DESIGN.md — 2027 × MANIFEST: TOZ PEMBE DREAMHOUSE

## 1. Visual Theme & Atmosphere
**Concept:** **Manifest × Toz Pembe (Y2K Pop Dreamhouse & Şeker Pembe Stüdyo)** — kullanıcının paylaştığı *Manifest - Toz Pembe* set fotoğrafından birebir esinlenen aydınlık, tatlı, ferah ve jilet gibi okunabilir canlı parti arenası.

- **Referans Set Detayları:** Toz pembe peluş duvarlar ve zemin, parlak şeker pembe spiral merdiven, sağda fıstık yeşili dev iPod/MP3 çalar ve hoparlör duvarı, solda sıvı krom şişme koltuk, arkada yuvarlak kafes cam pencereler ve kalp detaylı parlak **"Toz Pembe"** logosu.
- **Okunabilirlik Önceliği:** Aşırı süslü/karmaşık fontlar yerine yuvarlak, açık formlu, her cihazda ve TikTok canlı yayın kamerasında uzaktan bile zahmetsizce okunan tipografi ve yüksek kontrastlı koyu vişne (`#240B18`) mürekkep.

---

## 2. Color Palette & Contrast Roles

| Token | Hex | Kullanım Rolü & Kontrast |
|---|---|---|
| `--bg-blush` | `#FCE9F2` | Ana zemin (Yumuşak Toz Pembe stüdyo) |
| `--bg-blush-deep` | `#F7D1E3` | Arka plan derinliği, yumuşak gradient vinyet |
| `--surface-porcelain` | `#FFF9FC` | Birincil kartlar (Süt beyazı / Porselen pembe) |
| `--surface-candy` | `#FDF0F6` | İkincil kart alanları, bilgi kutuları |
| `--surface-chrome` | `#EEF2F7` | Sıvı krom / gümüş şeritler ve VIP rozet çerçeveleri |
| `--ink-berry` | `#240B18` | Ana metin & başlıklar (`~14.8:1` kontrast) |
| `--ink-plum` | `#5F2F48` | İkincil açıklamalar (`~7.4:1` kontrast) |
| `--ink-muted` | `#7D4B65` | Yardımcı ipuçları ve etiketler (`~5.1:1` kontrast) |
| `--accent-bubblegum` | `#C91868` | Birincil CTA, aktif sekme (`#FFFFFF` ile `5.6:1` kontrast) |
| `--accent-pink-bright` | `#EC5298` | Dekoratif vurgular, kenar parıltısı, ikon aksanı |
| `--accent-ipod-lime` | `#C5DF3A` | İkonik Toz Pembe iPod Fıstık Yeşili (`#1A2603` ile `11:1` kontrast) |
| `--accent-star-gold` | `#F5C43D` | 1. sıra & Y2K 4-köşeli yıldız (`✦`) vurgusu |
| `--accent-ruby` | `#C81E3D` | Panik / Temizle / Kritik uyarı (`#FFFFFF` ile `5.8:1` kontrast) |
| `--status-emerald` | `#0C7A4D` | Onay & Doğru cevap metni (`#FFF9FC` üzerinde `5.2:1`) |

---

## 3. Typography (Okunabilirlik & `latin-ext` Tam Uyum)

- **Başlıklar:** `'Outfit'`, sans-serif — temiz geometrik, yüksek x-height, yuvarlak ve samimi (`600, 700, 800`), sıfır gereksiz süsleme.
- **Gövde & Kontroller:** `'Nunito'`, sans-serif — yumuşak, tatlı, göz yormayan ve küçük ekranlarda bile yüksek okunabilirlik (`500, 600, 700, 800`).
- **Skorbord & Geri Sayım:** `'JetBrains Mono'`, monospace (`tabular-nums`) — saniye ve puan değişimlerinde sıfır titreme.

---

## 4. Signature Toz Pembe Motifs & Components
1. **Toz Pembe Stüdyo Arka Planı (`AuroraStage`):** Yumuşak toz pembe tuval üzerinde fotoğraftaki yuvarlak kafes pencere siluetleri, fıstık yeşili + şeker pembesi düşük opaklıklı pastel ışık huzmeleri ve yüzen minik Y2K 4-köşeli yıldızlar (`✦`).
2. **Özel "Toz Pembe ♥" Marka Logosu (`TopBar`):** Kalp detaylı, şeker pembe parlak rozetli `2027 × TOZ PEMBE` logosu, canlı oyuncu sayacı, fıstık yeşili/beyaz stadyum geri sayımı, ses toggle'ı ve Ece için kontrol + Panik kalkanı.
3. **Resimli VIP Sahne Girişi (`JoinScreen`):** Resmi `toz-pembe-stage.jpg` görselini sıvı krom çerçeveli bir Y2K poster/bilet kartı olarak sunan davetkâr giriş ekranı.
4. **iPod & Dreamhouse Lobi (`LobbyView`):** Fotoğraftaki dev fıstık yeşili iPod'dan ilham alan **"Gecenin Ana Sahnesi" (Now Playing Sahne Kartı)** + altında tatlı pastel bento oyun destesi ve VIP hayran kartları.
5. **Görsel Podyum & Yayın Sahnesi:** Porselen beyazı kartlar üzerinde yüksek kontrastlı koyu vişne sorular, dokunsal şeker pembe & fıstık yeşili seçenek butonları, büyük Emoji Şifresi ızgarası ve Gece Yarısı Paniği geri sayım halkası.
