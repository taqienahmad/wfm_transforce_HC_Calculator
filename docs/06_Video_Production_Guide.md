# Panduan Produksi Video Demo — OBS Studio + DaVinci Resolve
## TransForce FTE Calculator · Berdasarkan docs/05_Demo_Video_Script.md

---

**Estimasi Total Waktu:** 6–10 jam kerja (tidak termasuk render)
**Tingkat Kesulitan:** Menengah (tidak perlu keahlian editing profesional)
**Biaya:** Gratis (OBS + DaVinci Resolve versi free sudah cukup)

---

## DAFTAR ISI

1. [Persiapan Awal](#1-persiapan-awal)
2. [Install & Setup OBS Studio](#2-install--setup-obs-studio)
3. [Rekam Layar (Screen Recording)](#3-rekam-layar-screen-recording)
4. [Rekam Voice-Over](#4-rekam-voice-over)
5. [Install & Setup DaVinci Resolve](#5-install--setup-davinci-resolve)
6. [Import & Organisasi Footage](#6-import--organisasi-footage)
7. [Edit Video — Timeline](#7-edit-video--timeline)
8. [Tambah Lower-Third & Anotasi](#8-tambah-lower-third--anotasi)
9. [Tambah Transisi & Animasi](#9-tambah-transisi--animasi)
10. [Colour Grading](#10-colour-grading)
11. [Mix Audio](#11-mix-audio)
12. [Export Final Video](#12-export-final-video)
13. [Checklist QC Sebelum Kirim](#13-checklist-qc-sebelum-kirim)

---

---

# 1. PERSIAPAN AWAL

## 1.1 — Software yang Perlu Di-install

| Software | Link Download | Versi | Ukuran |
|---|---|---|---|
| OBS Studio | obsproject.com | 30.x atau terbaru | ~250 MB |
| DaVinci Resolve | blackmagicdesign.com/products/davinciresolve | 19.x (Free) | ~3 GB |
| Audacity (opsional) | audacityteam.org | 3.x | ~30 MB |
| VB-Audio Virtual Cable (opsional) | vb-audio.com/Cable | Latest | ~1 MB |

> **Catatan:** DaVinci Resolve versi Free sudah cukup untuk semua kebutuhan video ini. Versi Studio (berbayar) tidak diperlukan.

---

## 1.2 — Spesifikasi Komputer Minimum

| Komponen | Minimum | Rekomendasi |
|---|---|---|
| RAM | 16 GB | 32 GB |
| GPU | GPU dengan 4 GB VRAM | GPU dengan 8 GB VRAM |
| Storage | 50 GB free space | 100 GB SSD |
| CPU | Intel i5 / Ryzen 5 | Intel i7 / Ryzen 7 |
| Monitor | 1080p | 1080p atau lebih |

---

## 1.3 — Siapkan Data Demo di TransForce SEBELUM Rekam

Ini langkah paling penting. Jangan pernah mengetik data secara live saat rekam — hasilnya berantakan.

**Data yang harus di-input terlebih dahulu:**

```
Channel: Phone (Telepon)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Operational Hours:
  Hari Aktif : Senin – Jumat (Sen, Sel, Rab, Kam, Jum)
  Jam Mulai  : 08:00
  Jam Selesai: 17:00

Work Pattern    : 5×2

Target SLA/FRT  : 80% / 20 detik

Target AHT      : 5 menit

Target Shrinkage: 25%

Target Occupancy: Min 75% / Max 85%

Total HC Existing: 38

Total Volume:
  Januari  : 10,000
  Februari : 11,500
  Maret    : 13,200
  April    : 12,000

Distribusi Traffic: 🏦 Perbankan & Keuangan
```

**Cara staging data:**
1. Buka TransForce → FTE Calculator → Voice & Digital FTE
2. Input semua data di atas
3. Verifikasi hasil sudah muncul (Rec HC, Gap, dll.)
4. Simpan state browser (jangan refresh sebelum rekam)
5. Screenshot tampilan akhir sebagai referensi

---

## 1.4 — Atur Resolusi Monitor

Sebelum rekam, pastikan:
1. Klik kanan Desktop → Display Settings
2. Resolution: **1920 × 1080**
3. Scale: **100%** (bukan 125% atau 150%)
4. Scaling di browser (Chrome/Edge): **Ctrl + 0** (reset ke 100%)

> Jika resolusi monitor kamu lebih tinggi (2K/4K), tetap set ke 1080p agar file tidak terlalu besar dan OBS lebih ringan.

---

## 1.5 — Siapkan Folder Struktur Proyek

Buat folder berikut sebelum mulai:

```
📁 TransForce_Video_Project/
├── 📁 01_Recordings/          ← hasil rekam OBS (.mkv)
├── 📁 02_Voiceover/           ← file audio narasi
├── 📁 03_Assets/
│   ├── 📁 Logos/              ← logo TransForce PNG transparan
│   ├── 📁 Fonts/              ← Syne, JetBrains Mono, Manrope
│   └── 📁 Music/              ← background music (opsional)
├── 📁 04_DaVinci_Project/     ← file project DaVinci (.drp)
└── 📁 05_Export/              ← hasil final .mp4
```

---

## 1.6 — Download Aset yang Diperlukan

**Font (gratis di Google Fonts):**
- Syne Bold → fonts.google.com/specimen/Syne
- JetBrains Mono → fonts.google.com/specimen/JetBrains+Mono
- Manrope → fonts.google.com/specimen/Manrope

**Install font:** Download ZIP → Extract → Klik kanan file .ttf → "Install for all users"

**Logo TransForce:** Export dari aplikasi atau minta ke tim design (format PNG dengan background transparan).

---
---

# 2. INSTALL & SETUP OBS STUDIO

## 2.1 — Install OBS

1. Download dari obsproject.com
2. Jalankan installer, pilih lokasi install
3. Buka OBS Studio setelah install selesai
4. Saat pertama buka: pilih **"I will only be recording, I will not be streaming"** → Next
5. Video Settings: pilih **1920 × 1080**, **60 FPS** → Apply

---

## 2.2 — Konfigurasi Output (Sangat Penting)

Masuk ke **OBS → Settings → Output**

```
Output Mode    : Advanced
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Tab: Recording
  Recording Path : C:\TransForce_Video_Project\01_Recordings\
  Recording Format: MKV  (BUKAN MP4 — MKV lebih aman jika crash)
  Encoder        : NVIDIA NVENC H.264 (jika ada GPU NVIDIA)
                   atau x264 (jika tidak ada GPU dedicated)
  Rate Control   : CQP
  CQ Level       : 18  (kualitas tinggi, ukuran besar)
                   atau 23 (kualitas cukup, ukuran lebih kecil)
  Keyframe Interval: 2
  Preset         : Quality
  Profile        : high
  Look-ahead     : ON (jika NVENC)
  Psycho Visual  : ON (jika NVENC)
```

---

## 2.3 — Konfigurasi Video

Masuk ke **OBS → Settings → Video**

```
Base (Canvas) Resolution : 1920 × 1080
Output (Scaled) Resolution: 1920 × 1080
Downscale Filter : Lanczos (36 samples)
Common FPS Values: 60
```

---

## 2.4 — Setup Scene & Sources

Di panel **Scenes** (kiri bawah OBS):

**Buat 3 Scene:**

**Scene 1: "Layar Penuh"** — untuk merekam seluruh TransForce app
```
Klik (+) di panel Scenes → ketik "Layar Penuh" → OK
Di panel Sources → klik (+) → pilih "Display Capture"
  → Buat baru → nama: "Monitor Utama"
  → Pilih monitor yang menampilkan TransForce
  → Method: Automatic / DXGI Desktop Duplication
Klik kanan source → Transform → Edit Transform
  → Pastikan size: 1920 × 1080, position: 0, 0
```

**Scene 2: "Zoom Browser"** — untuk zoom in ke area tertentu
```
Klik (+) → "Zoom Browser"
Tambah source: Display Capture (sama dengan Scene 1)
Klik kanan source → Transform → Edit Transform
  → Ubah scale untuk zoom in (misal: scale 150%, posisi sesuai area)
Tambah source: "Color Source" → warna hitam → opacity 0 (placeholder)
```

**Scene 3: "Slide Only"** — untuk slide explainer
```
Klik (+) → "Slide Only"
Tambah source: "Window Capture" → pilih window PowerPoint/Canva
  atau: "Image" → pilih file slide yang sudah di-export
```

---

## 2.5 — Setup Audio

Masuk ke **OBS → Settings → Audio**

```
Sample Rate    : 48 kHz
Channels       : Stereo

Desktop Audio  : Default  (untuk merekam suara sistem jika diperlukan)
Mic/Aux Audio  : [Pilih microphone kamu]
```

Di panel **Audio Mixer:**
- Klik ikon roda gigi di samping "Desktop Audio" → Properties → Matikan jika tidak diperlukan
- Klik ikon roda gigi di samping "Mic/Aux" → Filters → Tambah:
  - **Noise Suppression** (RNNoise atau Speex)
  - **Gain**: +3 dB (sesuaikan)
  - **Limiter**: Threshold -1 dB

> **Rekomendasi:** Rekam voice-over di sesi terpisah menggunakan Audacity, bukan bersamaan dengan screen recording. Ini menghasilkan kualitas audio jauh lebih baik.

---
---

# 3. REKAM LAYAR (SCREEN RECORDING)

## 3.1 — Urutan Rekaman

Rekam sesuai urutan scene dari **Appendix A — Storyboard** di script. Rekam per segmen, bukan sekaligus 7 menit — lebih mudah di-edit nanti.

**Segmen rekaman yang disarankan:**

| File | Konten | Durasi Target |
|---|---|---|
| `rec_01_navigation.mkv` | Scene 4: Navigasi sidebar TransForce | 25 detik |
| `rec_02_mode_switcher.mkv` | Scene 5: Mode SLA/PPH toggle | 20 detik |
| `rec_03_parameter_scroll.mkv` | Scene 6: Scroll parameter table | 30 detik |
| `rec_04_volume_modal.mkv` | Scene 7: Klik volume → modal → input | 20 detik |
| `rec_05_aht_sla.mkv` | Scene 8–11: Highlight AHT, SLA, Occ, Shrink | 45 detik |
| `rec_06_workpattern.mkv` | Scene 12: Klik chip 5×2 | 10 detik |
| `rec_07_distribution.mkv` | Scene 13: Pilih preset Banking | 15 detik |
| `rec_08_demo_input.mkv` | Scene 16–24: Input semua data demo | 60 detik |
| `rec_09_results.mkv` | Scene 25–27: Hasil kalkulasi muncul | 30 detik |
| `rec_10_output_table.mkv` | Scene 28: Spotlight per kolom | 45 detik |
| `rec_11_usecases.mkv` | Scene 29–33: 5 use case cards | 35 detik |
| `rec_12_export.mkv` | Klik Export XLS | 10 detik |

---

## 3.2 — Cara Rekam Per Segmen

```
SEBELUM REKAM setiap segmen:
1. Posisikan kursor di titik awal
2. Semua notifikasi OFF (Do Not Disturb mode)
3. Close semua aplikasi yang tidak perlu
4. Verifikasi data TransForce sudah benar

MULAI REKAM:
1. Tekan Ctrl + Alt + R  (Start/Stop Recording — shortcut OBS)
   atau klik tombol "Start Recording" di OBS
2. Tunggu 2 detik sebelum mulai gerakkan kursor (headroom untuk editing)
3. Gerakkan kursor PERLAHAN — lebih lambat dari yang terasa natural
4. Pause sejenak (0.5 detik) sebelum setiap klik penting
5. Selesai → tunggu 2 detik → tekan Ctrl + Alt + R untuk stop

TIPS PERGERAKAN KURSOR:
- Gunakan kursor custom yang lebih besar dan berwarna
  OBS → Settings → Video → tidak ada opsi ini
  Gunakan "Cursor Highlight" via PowerToys atau "Mouse Highlighter"
- Di Windows: Settings → Accessibility → Mouse pointer → 
  Size: Ukuran 3–4, warna putih dengan outline hitam
```

---

## 3.3 — Rekam Scene Khusus: Demo Data Entry (Scene 16–24)

Ini scene paling penting. Ikuti urutan persis ini:

```
PERSIAPAN:
- TransForce sudah terbuka di Voice & Digital FTE
- Mode: SLA Based aktif
- Phone channel tab aktif
- Semua field kosong (clear dulu jika perlu)
- Data staging sudah siap di catatan terpisah

REKAM:
Step 1 — Operational Hours (4:10)
  → Klik "Sen" → tunggu 0.5s → klik "Sel" → dst sampai "Jum"
  → Klik field Start Time → ketik "08:00"
  → Klik field End Time → ketik "17:00"
  
Step 2 — Work Pattern (4:18)
  → Gerakkan kursor ke row Work Pattern
  → Hover di "5x2" selama 0.5 detik
  → Klik "5x2" → tampilan berubah (red border aktif)

Step 3 — Target SLA (4:22)
  → Klik field SLA % → ketik "80"
  → Klik field threshold → ketik "20"
  → Pastikan unit: "detik" sudah terpilih

Step 4 — Target AHT (4:28)
  → Klik field AHT → ketik "5"
  → Pastikan unit: "menit"

Step 5 — Shrinkage (4:33)
  → Klik dan drag slider shrinkage ke 25%
  → Atau: klik field angka → ketik "25"

Step 6 — Occupancy (4:38)
  → Klik field Min → ketik "75"
  → Klik field Max → ketik "85"

Step 7 — HC Existing (4:43)
  → Klik field HC Existing → ketik "38"

Step 8 — Volume (4:48)
  → Klik sel volume di baris Phone
  → Modal terbuka → pilih tab "Manual"
  → Klik field Januari → ketik "10000"
  → Klik field Februari → ketik "11500"
  → Klik field Maret → ketik "13200"
  → Klik field April → ketik "12000"
  → Klik "Simpan"

Step 9 — Distribution (4:55)
  → Klik sel distribusi di baris Phone
  → Grid preset muncul
  → Hover di "🏦 Perbankan & Keuangan" selama 0.5s
  → Klik

Setelah step 9: tunggu 3 detik → hasil muncul di bawah
```

---
---

# 4. REKAM VOICE-OVER

## 4.1 — Setup Mikrofon

**Posisi mikrofon:**
- Jarak dari mulut: 15–20 cm
- Posisi: depan atau sedikit di bawah mulut, bukan tepat di depan
- Gunakan pop filter (kain pantyhose di ring kawat, atau beli yang murah ~Rp 30rb)

**Setting di Audacity:**
```
Edit → Preferences → Audio Settings
  Host     : MME atau Windows WASAPI
  Playback : Speaker/Headphone kamu
  Recording: [nama mikrofon kamu]
  Channels : 1 (Mono)
  Rate     : 48000 Hz

Project Rate (kiri bawah): 48000 Hz
```

---

## 4.2 — Cara Rekam Voice-Over

```
SETUP REKAM:
1. Buka Audacity
2. Klik ikon rekam (merah) sekali → rekam beberapa detik → stop
3. Cek level audio di waveform:
   - Terlalu rendah (peak < -18 dB) → geser lebih dekat ke mic
   - Terlalu tinggi (peak > -6 dB, clipping) → jauhkan atau turunkan gain
   - Target: peak sekitar -12 dB

REKAM PER BAGIAN:
Rekam setiap Section narasi sebagai file terpisah:
  vo_01_intro_problem.wav      → Narasi Scene 1.2 (0:08–0:35)
  vo_02_intro_fte.wav          → Narasi Scene 1.3 (0:35–1:00)
  vo_03_navigation.wav         → Narasi Scene 2.1 (1:00–1:20)
  vo_04_modes.wav              → Narasi Scene 2.2 (1:20–1:45)
  vo_05_inputs_overview.wav    → Narasi Scene 3.1 (1:45–1:55)
  vo_06_volume.wav             → Narasi Scene 3.2 (1:55–2:10)
  vo_07_aht_sla_occ_shrink.wav → Narasi Scene 3.3 (2:10–2:55)
  vo_08_pattern_dist.wav       → Narasi Scene 3.4 (2:55–3:15)
  vo_09_calculation.wav        → Narasi Scene 4.1 (3:15–4:00)
  vo_10_demo_setup.wav         → Narasi Scene 5.1 (4:00–4:10)
  vo_11_data_entry.wav         → Narasi Scene 5.2 (4:10–5:00)
  vo_12_calc_run.wav           → Narasi Scene 5.3 (5:00–5:15)
  vo_13_results.wav            → Narasi Scene 5.4 (5:15–5:30)
  vo_14_output.wav             → Narasi Scene 6.1 (5:30–6:15)
  vo_15_usecases.wav           → Narasi Scene 7.1 (6:15–6:50)
  vo_16_advantages.wav         → Narasi Scene 8.1 (6:50–7:15)
  vo_17_summary.wav            → Narasi Scene 9.1 (7:15–7:25)

TIPS MEMBACA:
- Baca lebih LAMBAT dari yang terasa natural — terdengar normal di video
- Pause setiap [PAUSE] di script: tarik nafas perlahan selama 1.5 detik
- Untuk angka: "empat-dua" bukan "empatpuluh dua" — lebih jelas
- Rekam 2–3 take per bagian, pilih yang terbaik
```

---

## 4.3 — Edit Audio di Audacity

Untuk setiap file voice-over:

```
LANGKAH EDIT:
1. Noise Reduction:
   → Pilih bagian rekaman yang sunyi (tidak ada suara) selama 1–2 detik
   → Effect → Noise Reduction → Get Noise Profile
   → Ctrl + A (pilih semua)
   → Effect → Noise Reduction → OK
   → Setting: Noise Reduction: 12 dB, Sensitivity: 6, Freq Smoothing: 3

2. Normalisasi:
   → Ctrl + A
   → Effect → Normalize → Normalize to -3 dB → OK

3. Compression (opsional, untuk suara lebih merata):
   → Effect → Compressor
   → Threshold: -18 dB, Ratio: 3:1, Attack: 0.20s, Release: 1.0s

4. Trim silence di awal dan akhir:
   → Pilih area diam → Delete

5. Export:
   → File → Export → Export as WAV
   → Simpan di: 02_Voiceover/
   → Format: WAV, 48000 Hz, 16-bit PCM
```

---
---

# 5. INSTALL & SETUP DAVINCI RESOLVE

## 5.1 — Download & Install

1. Buka blackmagicdesign.com/products/davinciresolve
2. Klik "DaVinci Resolve" (bukan Studio)
3. Isi form → Download
4. Jalankan installer → ikuti semua langkah
5. Restart komputer setelah install

---

## 5.2 — Buat Project Baru

```
1. Buka DaVinci Resolve
2. Di Project Manager: klik (+) New Project
3. Nama: "TransForce_FTE_Calculator_Demo"
4. Klik Create

5. Masuk ke project → klik File → Project Settings (Shift + 9)
   Timeline Settings:
     Timeline Resolution : 1920 × 1080 HD
     Timeline Frame Rate : 60 fps
     Playback Frame Rate : 60 fps
   
   Image Scaling:
     Input Scaling : Scale full frame with crop
   
   Color Management:
     Color science : DaVinci YRGB
     Timeline color space: Rec.709 Gamma 2.4
   
   Klik Save
```

---

## 5.3 — Install Font di DaVinci

Font yang sudah di-install di Windows akan otomatis tersedia di DaVinci Resolve. Verifikasi:
- Buka DaVinci → Fusion tab → Text+ node → Font list
- Cari: Syne, Manrope, JetBrains Mono
- Jika tidak muncul → restart DaVinci

---
---

# 6. IMPORT & ORGANISASI FOOTAGE

## 6.1 — Import Semua File

```
Di DaVinci Resolve:
1. Masuk ke tab "Media" (ikon film di atas)
2. Di panel Media Storage (kiri): navigasi ke folder project kamu
3. Pilih semua file di 01_Recordings/ → drag ke Media Pool (tengah)
4. Pilih semua file di 02_Voiceover/ → drag ke Media Pool
5. Pilih semua file di 03_Assets/ → drag ke Media Pool

Atau: File → Import Media → pilih semua file
```

---

## 6.2 — Organisasi Bin (Folder) di Media Pool

```
Klik kanan di area kosong Media Pool → Add Bin:
  📁 Recordings     ← semua file .mkv dari OBS
  📁 Voiceover      ← semua file .wav dari Audacity
  📁 Assets
      📁 Logos
      📁 Fonts
      📁 Music
  📁 Graphics       ← lower-thirds, slides (akan dibuat di Fusion)
```

Drag setiap file ke bin yang sesuai.

---

## 6.3 — Buat Timeline

```
1. Klik tab "Edit" (ikon gunting)
2. Klik kanan di Media Pool → Timelines → Create New Timeline
   Name: "FTE_Demo_Main"
   Start Timecode: 01:00:00:00
   No. of video tracks: 4
   No. of audio tracks: 4
   Frame Rate: 60fps
   Resolution: 1920 × 1080
   → Create

3. Timeline akan muncul di bagian bawah
```

---
---

# 7. EDIT VIDEO — TIMELINE

## 7.1 — Struktur Track yang Disarankan

```
VIDEO TRACKS (dari atas ke bawah di timeline):
  V4: Lower-thirds & Anotasi
  V3: Slide overlays / Title cards
  V2: Zoom crops / Callout boxes
  V1: Screen recordings utama

AUDIO TRACKS:
  A1: Voice-over (mono)
  A2: Background music (stereo, level rendah)
  A3: Sound effects (opsional)
  A4: (cadangan)
```

---

## 7.2 — Susun Footage Sesuai Storyboard

Ikuti urutan di **Appendix A** script. Drag footage dari Media Pool ke V1:

```
URUTAN TIMELINE (V1):

01:00:00:00 → 01:00:08:00  [SLIDE] Title card (buat di Fusion, lihat Sec 8)
01:00:08:00 → 01:00:35:00  rec_01_navigation.mkv (atau slide masalah)
01:00:35:00 → 01:01:00:00  [SLIDE] FTE definition
01:01:00:00 → 01:01:20:00  rec_01_navigation.mkv (potong bagian navigasi)
01:01:20:00 → 01:01:45:00  rec_02_mode_switcher.mkv
01:01:45:00 → 01:01:55:00  rec_03_parameter_scroll.mkv
01:01:55:00 → 01:02:10:00  rec_04_volume_modal.mkv
01:02:10:00 → 01:02:55:00  rec_05_aht_sla.mkv
01:02:55:00 → 01:03:15:00  rec_06_workpattern.mkv + rec_07_distribution.mkv
01:03:15:00 → 01:04:00:00  [SLIDE] Calculation flow diagram
01:04:00:00 → 01:04:10:00  rec_08_demo_input.mkv (opening frame)
01:04:10:00 → 01:05:00:00  rec_08_demo_input.mkv (full data entry)
01:05:00:00 → 01:05:15:00  rec_09_results.mkv (results animating in)
01:05:15:00 → 01:05:30:00  rec_09_results.mkv (reading results)
01:05:30:00 → 01:06:15:00  rec_10_output_table.mkv
01:06:15:00 → 01:06:50:00  rec_11_usecases.mkv
01:06:50:00 → 01:07:15:00  [SLIDE] Advantages checklist
01:07:15:00 → 01:07:25:00  [SLIDE] Three-column summary
01:07:25:00 → 01:07:30:00  [SLIDE] Closing tagline (dark)
```

---

## 7.3 — Trim & Cut Footage

```
TOOLS DI DAVINCI RESOLVE:
  B = Blade (potong klip di posisi playhead)
  A = Selection (pilih dan pindah klip)
  T = Trim
  
CARA TRIM:
1. Tekan A untuk Selection mode
2. Drag ujung kiri/kanan klip untuk trim
3. Atau: posisikan playhead → tekan B → potong → hapus bagian tidak perlu

TIPS:
- Trim 1–2 detik headroom di awal dan akhir setiap klip
- Hapus bagian di mana kursor berhenti terlalu lama tanpa aksi
- Percepat (speed up) bagian mengetik yang terlalu lambat:
  Klik kanan klip → Change Clip Speed → 150% atau 200%
```

---

## 7.4 — Susun Voice-Over di Audio Track

```
1. Drag file vo_01_intro_problem.wav ke A1
   → Posisikan mulai di 01:00:08:00 (bersamaan Scene 1.2)

2. Drag file vo_02_intro_fte.wav ke A1
   → Posisikan mulai di 01:00:35:00

3. Lanjutkan untuk semua file voice-over sesuai timing

SINKRONISASI:
- Mainkan video + audio bersama
- Jika audio terlalu cepat: drag ujung kiri audio ke kanan (delay)
- Jika audio terlalu lambat: trim video atau speed up video
- Target: setiap narasi berakhir sebelum scene berikutnya dimulai
```

---
---

# 8. TAMBAH LOWER-THIRD & ANOTASI

## 8.1 — Buat Lower-Third di Fusion

Lower-third adalah teks kecil yang muncul di bawah layar menjelaskan apa yang sedang ditampilkan.

```
CARA BUAT LOWER-THIRD:

1. Posisikan playhead di titik di mana lower-third akan muncul
2. Klik tab "Fusion" (ikon bola di atas)
3. Di node graph, klik kanan → Add Tool → Titles → Text+
4. Atau: Klik "Toolbox" di kanan → Text+ → drag ke graph

SETTING TEXT+ NODE:
  Text: "Total Volume — Monthly contact forecast"
  Font: Manrope
  Style: Medium
  Size: 0.035  (relatif terhadap tinggi frame)
  Color: White (RGB: 1, 1, 1)
  
TAMBAH BACKGROUND PILL:
  Toolbox → Shape → Rectangle
  Width: sesuai panjang teks + padding
  Height: 0.05
  Color: rgba(0, 0, 0, 0.65)
  Border Radius: 0.5 (untuk pill shape)
  
POSISI:
  Text: X: 0.05 (kiri), Y: 0.06 (bawah)
  Rectangle: sama, sedikit lebih besar

ANIMASI (fade in/out):
  Klik kanan Text+ → Add Modifier → Text Highlight
  Atau: di Inspector → tambah keyframe di Opacity:
    Frame 0: Opacity 0
    Frame 10: Opacity 1
    Frame [n-10]: Opacity 1
    Frame [n]: Opacity 0
```

---

## 8.2 — Template Lower-Third (Copy-Paste untuk Efisiensi)

Setelah membuat lower-third pertama yang bagus:

```
1. Di Fusion → pilih semua node lower-third → Ctrl + C
2. Kembali ke Edit tab
3. Posisikan playhead di scene berikutnya
4. Masuk ke Fusion → Ctrl + V
5. Ubah hanya teks di node Text+

TEKS PER SCENE (dari Appendix B script):
  Scene navigasi:  "Workforce Module › FTE Calculator › Voice & Digital FTE"
  Scene mode:      "Mode: SLA Based (Erlang C) · Best for real-time channels"
  Scene volume:    "Total Volume — Monthly contact forecast"
  Scene AHT:       "Target AHT — Talk Time + Hold + After-Call Work"
  Scene SLA:       "Target SLA / FRT — 80% answered within 20 seconds"
  Scene occ:       "Target Occupancy — Sweet spot: 75%–85%"
  Scene shrink:    "Target Shrinkage — Leave + Training + Breaks (typical: 25%)"
  Scene pattern:   "Work Pattern — 5×2: 5 days · 8 hrs/day · 40 hrs/week"
  Scene dist:      "Distribusi Traffic Harian — Banking: double hump 10–12 & 14–16"
  Scene Rec HC:    "Recommended HC — The staffing decision number"
  Scene Gap:       "Gap — Positive = hire · Negative = surplus"
  Scene Proj SL:   "Proj SL — Projected Service Level at recommended headcount"
```

---

## 8.3 — Buat Callout Bubble (Anotasi)

Callout bubble adalah kotak putih dengan teks dan panah yang menunjuk ke elemen UI.

```
DI FUSION:

1. Buat Rectangle (background kotak):
   Shape → Rectangle
   Width: 0.25, Height: 0.08
   Color: White (1,1,1)
   Opacity: 1
   
2. Buat teks di dalam:
   Text+: ukuran 0.025, warna #1a1a1a, font Manrope SemiBold
   
3. Buat panah:
   Shape → Polygon (untuk segitiga kecil) → tempelkan di sisi kotak
   
4. Group semua (Ctrl + G)

5. Posisikan di dekat elemen UI yang ingin di-anotasi

POSISI CALLOUT PER FIELD (perkiraan, sesuaikan di preview):
  Volume field:     kanan field, Y sekitar 0.35
  AHT field:        kanan field, Y sekitar 0.42
  SLA field:        kanan field, Y sekitar 0.49
  Shrinkage slider: bawah slider, Y sekitar 0.56
  Rec HC output:    kanan hasil, Y sekitar 0.70
  Gap output:       kanan gap, Y sekitar 0.77
```

---

## 8.4 — Buat Section Title Card

```
TITLE CARD (contoh: "LIVE DEMONSTRATION"):

Di Fusion:
1. Color Background:
   Background → Color: #1a1a1a → ukuran 1920×1080

2. Teks Judul:
   Text+: "LIVE DEMONSTRATION"
   Font: Syne, Style: Bold, Size: 0.07
   Color: White
   Position: center (X: 0.5, Y: 0.55)

3. Teks Sub-judul:
   Text+: "Sample Scenario: Inbound Voice Campaign"
   Font: Manrope, Style: Regular, Size: 0.035
   Color: #D1102B
   Position: X: 0.5, Y: 0.45

4. Garis dekorasi:
   Shape → Rectangle → Width: 0.3, Height: 0.003
   Color: #D1102B
   Position: X: 0.5, Y: 0.50

ANIMASI TITLE CARD:
  Opacity keyframe: 0 → 1 (frame 0–15), 1 → 0 (frame 90–105)
```

---
---

# 9. TAMBAH TRANSISI & ANIMASI

## 9.1 — Transisi Antar Klip

```
CARA TAMBAH TRANSISI:
1. Di Edit timeline, klik dua klip yang berdampingan
2. Klik menu "Effects" → Video Transitions
   Atau: toolbox di sebelah kiri

TRANSISI PER JENIS SCENE (dari Appendix D script):

Title card → Scene pertama:
  → Cross Dissolve, durasi 24 frame (0.4 detik di 60fps)

Antar screen recording:
  → Cut (tanpa transisi) → lebih rapi untuk content tutorial

Screen recording → Slide explainer:
  → Cross Dissolve, 18 frame (0.3 detik)

Slide → Screen recording:
  → Slide Right (Push) atau Cross Dissolve, 18 frame

Antar use case cards:
  → Cross Dissolve, 15 frame (0.25 detik)

CARA APPLY:
  Drag transisi dari list ke titik sambungan antara dua klip
  Double-click transisi → ubah durasi di Inspector
```

---

## 9.2 — Zoom In / Zoom Out pada Video

Untuk highlight area spesifik di UI tanpa harus bikin scene baru:

```
CARA ZOOM IN DI DAVINCI:
1. Klik klip yang ingin di-zoom
2. Masuk ke Inspector (panel kanan) → tab Transform
3. Tambah keyframe di posisi sebelum zoom:
   Zoom X: 1.0, Zoom Y: 1.0 (normal)
4. Maju beberapa frame → tambah keyframe:
   Zoom X: 1.5, Zoom Y: 1.5 (zoom 150%)
   Position X/Y: geser agar area yang diperbesar ada di tengah

CONTOH ZOOM ke field "Recommended HC":
  Frame 0 (normal): Zoom 1.0, Pos 0,0
  Frame 20: Zoom 1.4, Pos X: -0.15 (geser kanan)
  Hold sampai frame 80
  Frame 100: Zoom 1.0, Pos 0,0 (zoom out)

EASING:
  Klik kanan keyframe → Curve Editor
  Ubah dari Linear ke Ease In/Out (kurva S)
  Ini membuat zoom terasa lebih smooth (seperti di script: ease-in-out)
```

---

## 9.3 — Animasi Teks (Counter / Count-Up)

Untuk angka yang "menghitung naik" saat hasil muncul (misal: HC 0 → 42):

```
DI FUSION:
1. Buat Text+ node
2. Di Inspector → teks field → klik kanan → Modify With → Expression
3. Masukkan expression:
   tostring(math.floor(time/60 * 42))
   (ini menghitung 0 sampai 42 dalam 60 frame)
   
Atau cara lebih mudah: gunakan plugin "Counter" dari DaVinci:
  Toolbox → Text → Counter
  Start: 0
  End: 42
  Duration: 60 frame
  
POSISI: tepat di atas area hasil Recommended HC di screen recording
```

---
---

# 10. COLOUR GRADING

## 10.1 — Setup di Color Tab

```
1. Klik tab "Color" (ikon lingkaran warna di atas)
2. Di bawah: semua klip muncul sebagai thumbnail
3. Klik klip screen recording pertama

GRADING DASAR UNTUK SCREEN RECORDING:
Tujuan: sedikit lebih kontras, lebih tajam, tidak berubah warna

Node 1 — Lift/Gamma/Gain:
  Lift (shadows): -0.02  (sedikit lebih gelap di shadow)
  Gamma (midtones): +0.02 (sedikit terang di midtones)
  Gain (highlights): -0.01 (jaga highlight tidak terlalu terang)
  
Node 2 — Saturation:
  Saturation: 1.05 (naikan sedikit agar UI lebih vivid)

Node 3 — Sharpen:
  Effects → Sharpen → 0.15 (sedikit saja)

TIDAK PERLU LEBIH DARI INI. Screen recording sudah bagus secara default.
```

---

## 10.2 — Apply ke Semua Klip

```
COPY GRADE KE SEMUA KLIP:
1. Klik klip yang sudah di-grade → klik kanan → "Grab Still"
2. Panel kanan (Stills) → klik kanan still → "Apply Grade to All"
Atau:
1. Klik klip yang sudah di-grade
2. Ctrl + A untuk pilih semua klip
3. Klik kanan → "Apply Grade"
```

---
---

# 11. MIX AUDIO

## 11.1 — Level Audio Voice-Over

```
1. Klik tab "Fairlight" (ikon gelombang audio)
2. Di mixer (kanan): pastikan track Voice-Over (A1) level target -12 dBFS
3. Gunakan fader untuk sesuaikan level overall
4. Untuk equalizer: klik EQ button di channel strip
   → Boost slight presence: 2–4 kHz, +2 dB
   → High-pass filter: 80 Hz (hapus suara dengung rendah)

LOUDNESS TARGET:
  File → Deliver → Export ke -14 LUFS integrated
  (standar untuk konten online/YouTube)
```

---

## 11.2 — Background Music (Opsional)

Jika ingin menambah background music:

```
PILIH MUSIK:
- Genre: Corporate / Ambient / Minimal Tech
- Sumber gratis: YouTube Audio Library, Free Music Archive, Pixabay Music
- Pilih yang instrumenal, tempo lambat-sedang, tidak mengganggu narasi

LEVEL MUSIK:
- Ducking: music turun saat ada narasi
  Level musik: -24 dBFS saat narasi berbicara
  Level musik: -18 dBFS saat tidak ada narasi
  
DI FAIRLIGHT:
  Drag musik ke A2
  Gunakan keyframe di volume untuk duck saat narasi mulai
  Atau: klik kanan → Dynamics → Sidechain dari track narasi
```

---

## 11.3 — Audio Final Check

```
CHECKLIST:
□ Tidak ada clipping (peak tidak melebihi 0 dBFS)
□ Narasi jelas terdengar di atas musik
□ Tidak ada noise / hum / buzz di background
□ Fade in di awal (0 → normal level dalam 1 detik)
□ Fade out di akhir (normal → 0 dalam 2 detik)
□ Level konsisten di semua segmen narasi
□ Tidak ada popping P/B yang keras (pop filter sudah mengurangi ini)
```

---
---

# 12. EXPORT FINAL VIDEO

## 12.1 — Setup Export di Deliver Tab

```
1. Klik tab "Deliver" (ikon roket di atas)
2. Di panel kiri (Render Settings):

SETTING UNTUK FILE UTAMA (H.264):
  Export Video  : ✓ ON
  Export Audio  : ✓ ON
  Format        : MP4
  Codec         : H.264
  Resolution    : 1920 × 1080
  Frame Rate    : 60 fps
  Quality       : Restrict to: 15000 kb/s (atau Custom Quality: 80)
  
  Audio Codec   : AAC
  Audio Bitrate : 320 kb/s
  Sample Rate   : 48000 Hz
  Channels      : Stereo

File Name       : TransForce_FTE_Calculator_Demo_v1.0_FINAL
Location        : C:\TransForce_Video_Project\05_Export\

3. Klik "Add to Render Queue"
4. Di panel kanan (Render Queue) → klik "Render All"
5. Tunggu proses selesai (estimasi: 5–20 menit tergantung spesifikasi)
```

---

## 12.2 — Export Versi dengan Subtitle

```
CARA TAMBAH SUBTITLE:
1. Di Edit tab → klik kanan timeline → Add Subtitle Track
2. Klik (+) di subtitle track untuk tambah subtitle baru
3. Ketik teks narasi, sesuaikan timing dengan audio

Atau: Export SRT file dari transkrip narasi
  (Tools: Happy Scribe, Otter.ai, atau ketik manual)
  
  Import SRT: File → Import Subtitle

EXPORT DENGAN SUBTITLE:
  Di Deliver tab:
  Format: MP4, Codec: H.264 (sama)
  Subtitle: ✓ Burn into video (hardcode)
  File Name: TransForce_FTE_Calculator_Demo_v1.0_FINAL_SUBS
```

---

## 12.3 — Export Versi Pendek (3 Menit)

```
Untuk versi singkat, gunakan In/Out markers:
1. Di Edit tab, posisikan playhead ke titik mulai versi pendek
2. Tekan I (mark in)
3. Posisikan ke titik akhir
4. Tekan O (mark out)

Di Deliver tab:
  Pilih: "In/Out Range" (bukan "Entire Timeline")
  
REKOMENDASI ISI VERSI 3 MENIT:
  00:00 – 00:30  Title + Problem Statement (Section 1)
  00:30 – 01:00  Module Overview singkat (Section 2)
  01:00 – 02:15  Demo langsung input + hasil (Section 5)
  02:15 – 02:45  Penjelasan output kunci (Section 6 — singkat)
  02:45 – 03:00  Advantages + Closing (Section 8–9)
```

---
---

# 13. CHECKLIST QC SEBELUM KIRIM

## Checklist Visual

```
□ Resolusi benar: 1920 × 1080 (verifikasi di Properties video)
□ Tidak ada frame hitam yang tidak disengaja di tengah video
□ Lower-third terbaca jelas di semua scene
□ Callout bubbles tidak menutupi elemen UI penting
□ Teks Indonesia di UI tertulis benar (bukan terpotong/tertutup)
□ Zoom in/out smooth, tidak ada jerk
□ Transisi halus, tidak ada flicker
□ Title card di awal dan akhir terlihat profesional
□ Warna merah #D1102B terlihat benar (tidak terlalu gelap/terang)
□ Cursor terlihat jelas di semua scene
□ Data demo di layar benar (10,000 volume, 25% shrinkage, dst.)
□ Hasil Rec HC = 42, Gap = +4 terlihat di scene 5.4
□ Closing tagline muncul lengkap dan terbaca
```

## Checklist Audio

```
□ Narasi terdengar jelas di semua bagian
□ Tidak ada noise/hum latar belakang
□ Tidak ada clipping (suara patah)
□ Level konsisten (tidak ada bagian yang tiba-tiba keras/pelan)
□ Musik background (jika ada) tidak mengganggu narasi
□ Fade in di awal video
□ Fade out di akhir video
□ Semua [PAUSE] di script terasa natural di video
```

## Checklist Konten

```
□ Semua 9 section tercakup
□ Skenario demo benar: Volume 10,000 · AHT 5 mnt · Occ 85% · Shrinkage 25%
□ Closing line verbatim:
  "The FTE Calculator enables organizations to make accurate
   workforce planning decisions through data-driven staffing
   calculations and operational forecasting."
□ Durasi video: antara 7:00 – 8:00 menit
□ Tidak ada menyebut nama pesaing
□ Label UI sesuai dengan tampilan asli TransForce (bahasa Indonesia)
```

## Checklist File

```
□ TransForce_FTE_Calculator_Demo_v1.0_FINAL.mp4       ← ada
□ TransForce_FTE_Calculator_Demo_v1.0_FINAL_SUBS.mp4  ← ada (opsional)
□ TransForce_FTE_Calculator_Demo_v1.0_SHORT_3min.mp4  ← ada (opsional)
□ File DaVinci project (.drp) disimpan di 04_DaVinci_Project/
□ Semua file source (recordings, voiceover) masih ada (backup!)
□ Ukuran file final: 500 MB – 2 GB (wajar untuk 1080p 60fps 8 menit)
```

---

## Estimasi Waktu Total

| Fase | Estimasi Waktu |
|---|---|
| Persiapan & setup software | 1–2 jam |
| Staging data di TransForce | 30 menit |
| Rekam layar (semua segmen) | 2–3 jam (termasuk retake) |
| Rekam voice-over | 2 jam (termasuk retake & edit Audacity) |
| Import & susun timeline DaVinci | 1–2 jam |
| Tambah lower-third & anotasi | 2–3 jam |
| Transisi, animasi, grade | 1–2 jam |
| Mix audio | 1 jam |
| QC & export | 1 jam |
| **TOTAL** | **~12–18 jam (2–3 hari kerja)** |

---

*Panduan ini merujuk ke: docs/05_Demo_Video_Script.md*
*Untuk pertanyaan tentang konten script, lihat file tersebut.*
*Document: 06_Video_Production_Guide.md*
*TransForce Workforce Management Platform*
