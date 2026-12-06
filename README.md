# Snaapy — Personal Life Organizer

Aplikasi web & PWA (*Progressive Web App*) bertema **Warm Obsidian & Champagne Gold** untuk mengelola **Belajar**, **Keuangan Bulanan**, dan **Planner Harian/Mingguan** secara ringan, responsif di HP maupun laptop, serta siap digunakan pribadi maupun multi-pengguna (dibagikan ke teman).

---

## Fitur Utama

- **Overview (`/`)**:
  - Ringkasan real-time *Sisa Anggaran*, *Belajar Hari Ini & Streak*, serta *Jadwal Hari Ini*.
  - Checklist *Prioritas Utama (Top 3)*, *Rutinitas Harian*, dan kartu *Pengeluaran Cepat* langsung di beranda.
- **Pusat Belajar (`/study`)**:
  - **Global Persistent Anti-Drift Pomodoro** (Mode Santai `25/5`, Mode Fokus `50/10`, dan Mode Kustom) — tetap berjalan lintas tab dengan *mini live pill* di Navbar dan *real-time countdown* di judul tab browser (`document.title`).
  - **Suara Latar & Notifikasi Lonceng** 100% Web Audio API bawaan browser (Hujan Halus, Fokus Dalam, Angin Tenang, serta lonceng chime + tombol mute/unmute tanpa file MP3 eksternal).
  - *Mission List*, *Daftar Tugas Belajar* berprioritas dengan sub-materi & deadline, galeri motivasi HD, serta target *Self-Reward* harian & kalkulator *Daily Streak*.
- **Keuangan Bulanan (`/finance`)**:
  - Siklus bulanan kustom (tanggal 1–28) dan kalkulator otomatis **Batas Aman Harian**.
  - Alokasi 4 pos otomatis (**50% Wajib / 15% Kuliah / 20% Nongkrong / 15% Darurat**) + komponen ke-5 **Tabungan Bulan Ini** yang memotong Saldo Dasar sebelum pembagian pos.
  - Multi-dompet (Bank, E-Wallet, Tunai, Tabungan), transfer antar-dompet netral, tombol **Sisihkan**, grafik pengeluaran 7 hari terakhir, *Mode Ringkas*, dan *Quick Jump Navigation*.
- **Planner (`/planner`)**:
  - *Prioritas Utama (Top 3)*, maksimal 5 *Rutinitas Harian* (reset harian), *Target Mingguan*, dan **Time-Blocking 04:00–23:00** dengan indikator waktu aktif real-time.
- **Pengaturan & Cadangan (`/settings`)**:
  - **Full JSON Backup & Restore (`v1.1.0`)**: mencakup 100% data aplikasi (transaksi, dompet, tugas, rutinitas, sesi belajar, Time-Blocks, Mission List, deadline materi, siklus, & durasi Pomodoro kustom) dan tetap kompatibel dengan arsip `v1.0.0`.
  - **Ekspor CSV 1-Klik** ber-UTF-8 BOM untuk Microsoft Excel (Keuangan, Log Belajar, Tugas & Target).
- **Keamanan, Multi-User, & PWA**:
  - Autentikasi **Masuk & Daftar Akun** via Supabase Auth dengan **Row Level Security (RLS)** ketat (`auth.uid() = user_id`) sehingga data tiap pengguna terisolasi penuh.
  - Kontrol akses fleksibel lewat `ALLOWED_USER_EMAIL` (kosong = terbuka untuk teman-teman, daftar koma = *circle/invite-only*, 1 email = pribadi).
  - HTTP Security Headers, `DashboardErrorBoundary`, ikon PWA PNG (`192×192`, `512×512`), dan Service Worker offline (`public/sw.js`).

---

## Panduan Menjalankan & Deploy

### 1. Jalankan di Laptop (Lokal)
Pastikan **Node.js LTS** sudah terpasang, lalu jalankan:
```powershell
npm install
npm run dev
```
Atau klik ganda `start-life-os.bat`, lalu buka `http://localhost:3000`.

### 2. Pengujian & Verifikasi Kode
```powershell
npm run typecheck
npm test
npm run lint
```

### 3. Hubungkan ke Supabase (Gratis)
1. Buat proyek di [supabase.com](https://supabase.com) (region terdekat, misal *Singapore*).
2. Buka **SQL Editor → New query**, tempel seluruh isi `supabase/schema.sql`, lalu klik **Run**.
3. Di **Authentication → Providers → Email**, pastikan **Allow new users to sign up** aktif jika ingin membagikan Snaapy ke teman-teman (atau matikan jika khusus pribadi).
4. Salin `.env.example` menjadi `.env.local` lalu isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Atur `ALLOWED_USER_EMAIL` kosong untuk terbuka ke teman-teman, atau daftar email dipisah koma untuk khusus *circle*.

### 4. Deploy Gratis ke Vercel & Pasang sebagai PWA
1. Push repository ini ke **GitHub** (Private atau Public).
2. Login ke [vercel.com](https://vercel.com) → **Add New Project** → pilih repo ini.
3. Masukkan Environment Variables dari `.env.local` → klik **Deploy**.
4. Buka URL Vercel di Chrome (Android/Laptop) atau Safari (iPhone) → pilih **Install App / Tambah ke Layar Utama**.
5. *(Opsional)* Tambahkan secrets `APP_URL` dan `KEEP_ALIVE_SECRET` di GitHub Actions agar `.github/workflows/keep-alive.yml` otomatis menjaga proyek Supabase Free Tier tetap aktif.
