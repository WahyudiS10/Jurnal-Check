# JurnalCheck - Aplikasi Pengecekan Jurnal Predator, Discontinued & Berbahaya

Aplikasi web client-side untuk memeriksa status jurnal (Predator, Discontinued, Hijacked) menggunakan database referensi **Stop Predatory Journals**, **CekJurnal.id**, dan metadata **SCImago (SJR)** via OpenAlex API.

## Fitur Utama

### 1. Pengecekan Cerdas (Cukup Masukkan Link/ISSN/DOI)
- **URL Jurnal**: Deteksi domain & pencocokan database
- **ISSN** (format: `1234-5678`): Lookup Crossref + SCImago + Discontinued Scopus
- **DOI** (format: `10.1016/xxx`): Ekstrak metadata jurnal + SCImago
- **Nama Jurnal**: Pencocokan dengan database predator, hijacked, discontinued

### 2. Deteksi Jurnal Discontinued (Scopus)
Data merujuk ke [cekjurnal.id/discontinued-scopus](https://cekjurnal.id/discontinued-scopus) - daftar jurnal yang pengindeksannya dihentikan di Scopus.

**Penting:**
- Artikel yang sudah terbit SEBELUM tanggal discontinued tetap valid dan terindeks
- Jurnal ini TIDAK LAGI menerima submission baru untuk indeksasi Scopus
- Jenis perubahan: Discontinuation (dihentikan) atau Change Policy (kebijakan berubah)

### 3. Sistem Skor Risiko (0-100)
| Skor | Label | Warna | Artinya |
|------|-------|-------|---------|
| 90-100 | **Critical** | 🔴 Merah Tua | Hijacked / Predator Terkonfirmasi - **JANGAN SUBMIT** |
| 75 | **Discontinued** | 🟡 Kuning | Jurnal Dihentikan di Scopus - **TIDAK DISARANKAN UNTUK SUBMIT** |
| 70-89 | **High** | 🔴 Merah | Publisher Bermasalah - **TIDAK DISARANKAN** |
| 40-69 | **Medium** | 🟠 Orange | Perlu Verifikasi - **HATI-HATI** |
| 10-39 | **Low** | 🟢 Hijau | Minimal Risiko - **VERIFIKASI** |
| 0-9 | **Safe** | 🟢 Hijau Tua | Aman + SCImago Q1/Q2 - **RELATIF AMAN** |

### 3. Integrasi SCImago Journal Rank (SJR)
Jika jurnal **tidak di blacklist**, otomatis menampilkan:
- **SJR Score** (Impact Factor SCImago)
- **H-Index** jurnal
- **Quartile** (Q1, Q2, Q3, Q4)
- **Ranking & Percentile** di kategori bidang

### 4. Deteksi Jurnal Hijacked (Bajakan)
Menampilkan perbandingan side-by-side:
- URL bajakan yang Anda cek
- URL jurnal asli (legitimate)
- Cara membedakannya

### 5. Logging & Riwayat
- **LocalStorage**: Simpan log IP, lokasi (via ipapi.co), query, hasil
- **Google Sheets (Opsional)**: Kirim log ke Google Sheets via Google Apps Script Web App
- **Riwayat Pencarian**: 10 pencarian terakhir dengan indikator risiko
- **Export Log**: Download log aktivitas sebagai JSON

### 6. Export PDF
Satu klik unduh laporan pengecekan lengkap ke PDF (menggunakan jsPDF).

## Cara Menjalankan

### Opsi 1: Langsung Buka File (Statis)
```bash
# Buka index.html di browser modern (Chrome, Firefox, Edge)
# Pastikan koneksi internet ada (untuk fetch API & CDN jsPDF)
```

### Opsi 2: Local Server (Direkomendasikan)
```bash
# Python 3
python3 -m http.server 8000

# Node.js
npx serve .

# PHP
php -S localhost:8000
```
Lalu buka `http://localhost:8000`

## Konfigurasi Logging ke Google Sheets (Opsional)

Jika ingin log aktivitas tersimpan ke Google Sheets Anda:

1. **Buat Google Spreadsheet** baru
2. Buat tab bernama **"Logs"**
3. Di **Extensions > Apps Script**, paste kode dari `google-apps-script-logger.js`
4. **Deploy > New Deployment > Web App**
   - Execute as: **Me**
   - Who has access: **Anyone**
5. **Copy URL Web App** yang dihasilkan
6. Di aplikasi JurnalCheck: Klik menu **Pengaturan** (ikon gear/footer) > Paste URL > **Simpan**

Format Sheet otomatis: `timestamp | ip | location | isp | user_agent | query | input_type | result | risk_score`

## Struktur File

```
├── index.html           # Main HTML (UI, Modals, Tabs)
├── styles.css           # Full styling (CSS Variables, Responsive)
├── app.js               # Main Logic (Search, Render, History, PDF)
├── database.js          # Data Engine (CSV Parse, Search, SCImago API)
├── logger.js            # Activity Logger (IP, LocalStorage, Gas Webhook)
├── favicon.svg          # App Icon
├── google-apps-script-logger.js  # Backend script untuk Google Sheets
└── README.md
```

## API Eksternal yang Digunakan (Gratis & Publik)

| API | Fungsi | Rate Limit |
|-----|--------|------------|
| **Crossref** | Metadata DOI/ISSN → Title, Publisher, ISSN | 50 req/s (polite pool) |
| **OpenAlex** | SCImago scores (SJR, H-index, Quartile) | 100 req/50s per IP |
| **ipapi.co** | Geolocation IP User | 1000 req/day (free) |
| **jsPDF (CDN)** | Generate PDF di browser | - |

## Contoh Penggunaan

| Input | Contoh | Hasil |
|-------|--------|-------|
| **ISSN** | `1234-5678` | Cek Predator + SJR |
| **DOI** | `10.1016/j.compstruct.2023.108888` | Metadata Jurnal + SJR |
| **URL** | `https://www.sciencedirect.com/journal/xxx` | Cek Domain Predator/Hijacked |
| **Nama** | `OMICS International` | Cek Publisher Predator |

## Disclaimer

> Aplikasi ini **hanya alat bantu screening awal**. Data diambil dari sumber publik (Stop Predatory Journals, Crossref, OpenAlex) yang mungkin tidak 100% up-to-date. **Selalu lakukan verifikasi manual** (ThinkCheckSubmit, DOAJ, Scopus, Web of Science) sebelum submit jurnal. Keputusan final ada pada peneliti.

## Credit

**Developed by [tezzaigha](https://github.com/tezzaigha)**

Data referensi:
- [Stop Predatory Journals](https://github.com/stop-predatory-journals/stop-predatory-journals.github.io)
- [CekJurnal.id - Predator](https://cekjurnal.id/predator-daftar) (Beall's List + predatoryjournals.org + Dikti)
- [CekJurnal.id - Discontinued Scopus](https://cekjurnal.id/discontinued-scopus) (Jurnal dihentikan dari indeksasi Scopus)
- [Beall's List Hijacked Journals](https://scholarlyoa.com/)
- [Crossref API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/)
- [OpenAlex API](https://docs.openalex.org/)
- [SCImago Journal Rank](https://www.scimagojr.com/)

## Lisensi

MIT License - Bebas digunakan, dimodifikasi, dan didistribusikan.