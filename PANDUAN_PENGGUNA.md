# Panduan Lengkap Penggunaan Snaapy
**Personal Life Organizer — Belajar, Keuangan, & Planner dalam Satu Ruang Pribadi**

> **Akses Aplikasi:** https://snaapy-life-os.vercel.app

---

## 1. Memulai & Memasang Aplikasi

### A. Membuat Akun & Masuk
1. Buka **https://snaapy-life-os.vercel.app** di browser HP atau laptop.
2. Pilih tab **Daftar Akun**, lalu isi:
   - **Nama Panggilan** *(opsional, bisa diubah kapan saja di Profil)*
   - **Email** aktif
   - **Kata Sandi** *(minimal 6 karakter)* & konfirmasi kata sandi
3. Klik **Buat Akun Pribadi**.
4. Setiap pengguna mendapatkan **ruang data pribadi yang terpisah 100%** (dilindungi *Row Level Security* Supabase). Data dompet, catatan, jadwal, maupun profilmu tidak dapat dilihat oleh pengguna lain.

### B. Memasang Snaapy jadi Aplikasi di HP & Laptop (PWA ~2 MB)
Snaapy bisa dipasang layaknya aplikasi native tanpa perlu lewat Play Store/App Store dan hanya memakai sekitar **1–3 MB** penyimpanan:

| Perangkat | Langkah Pemasangan |
| :--- | :--- |
| **Android (Chrome)** | Buka link Snaapy → ketuk menu titik tiga (**⋮**) di pojok kanan atas → pilih **Install App** atau **Tambahkan ke Layar Utama**. |
| **iPhone / iPad (Safari)** | Buka link Snaapy di Safari → ketuk ikon **Bagikan (Share)** di bagian bawah → pilih **Tambah ke Layar Utama** → ketuk **Tambah**. |
| **Laptop (Chrome / Edge)** | Buka link Snaapy → klik ikon **Install** di sisi kanan kolom alamat (address bar) → aplikasi bisa ditempel ke Taskbar/Desktop. |

---

## 2. Navigasi & Pintasan Cepat

- **Desktop (Laptop):**
  - **Kiri atas:** Logo **Snaapy** (klik untuk kembali ke Overview).
  - **Tengah atas:** 4 tab utama (**Overview • Belajar • Keuangan • Planner**).
  - **Kanan atas:** **Pil Profil & Pengaturan** (menampilkan Foto Profil, Nama Panggilan, dan titik status sinkronisasi: **Hijau = Tersinkron Cloud**, **Kuning = Mode Lokal**), plus tombol **Keluar**.
  - **Pintasan Keyboard Cepat:**
    - `Alt + 1` → Overview
    - `Alt + 2` → Belajar
    - `Alt + 3` → Keuangan
    - `Alt + 4` → Planner
    - `Alt + 5` → Profil & Pengaturan
- **HP (Mobile):**
  - **Atas:** Logo Snaapy di kiri, serta **Pil Profil & Pengaturan** di kanan atas.
  - **Bawah:** 4 tab utama (**Overview • Belajar • Keuangan • Planner**) dengan indikator aktif berwarna emas hangat.
- **Pil Timer Pomodoro Mengambang:** Jika timer Pomodoro sedang berjalan lalu kamu pindah ke tab lain, pil kecil bertuliskan sisa waktu (mis. `24:12`) otomatis muncul di bagian atas layar supaya kamu tetap bisa memantau atau menjedanya tanpa kehilangan fokus.

---

## 3. Panduan Lengkap Setiap Menu

### Tab 1: Overview *(Pusat Kendali Harian)*
Dirancang sebagai tampilan cepat 10 detik untuk melihat kondisi harimu tanpa harus berpindah-pindah menu.

1. **Header & Fokus Harian:**
   - Klik **Foto Profil** di kiri untuk langsung membuka halaman **Profil & Pengaturan**.
   - **Jam Live:** menampilkan waktu aktif saat ini.
   - **Tombol Privasi (👁️):** klik sekali untuk menyamarkan seluruh nominal Rupiah menjadi `Rp ••••••` di seluruh halaman—sangat berguna saat membuka Snaapy di kafe, kelas, atau di sebelah teman.
   - **Daily Focus Ring (Cincin Emas):** merangkum skor produktivitas hari ini dalam 1 persentase (rata-rata dari progres **Prioritas Top 3**, **Rutinitas Harian**, dan **Target Belajar Harian**).
2. **3 Kartu Ringkasan Utama** *(semuanya bisa diklik untuk langsung melompat ke tab terkait)*:
   - **Sisa Anggaran:** saldo tersisa siklus ini + bilah rasio terpakai vs sisa.
   - **Belajar Hari Ini:** total durasi belajar hari ini, *streak* harian beruntun, dan mini cincin progres terhadap target harian.
   - **Jadwal Hari Ini:** indikator titik bercahaya (*glowing pips*) untuk **Prioritas Top 3** (emas) dan **Rutinitas Harian** (hijau), plus progres blok waktu.
3. **3 Kartu Aksi Cepat:**
   - **Prioritas Utama Hari Ini:** langsung centang tugas Top 3 yang sudah selesai.
   - **Rutinitas Harian:** langsung centang kebiasaan harianmu hari ini.
   - **Pengeluaran Cepat:** pilih nominal cepat (`10k`, `20k`, `50k`, `100k`) atau ketik manual → pilih kategori pos (Wajib/Kuliah/Nongkrong/Darurat) & dompet → klik **Simpan**. Sisa pos langsung terlihat di bagian bawah kartu.
4. **Catatan Cepat (*Brain Dump*):**
   - Catat ide sekilas, pengingat mendadak, atau tempel tautan (`https://...` otomatis berubah menjadi link yang bisa langsung diklik).
   - Klik ikon **Pin (📌)** untuk menyematkan catatan penting di urutan paling atas.
   - Klik **Kecilkan / Buka** jika ingin tampilan Overview lebih ringkas.

---

### Tab 2: Belajar *("Yuuk Belajar!" — From Curiosity to Clarity)*
Ruang fokus lengkap dengan timer presisi, suara latar, manajemen materi, dan pelacakan progres harian.

1. **Tombol `Mode Fokus` (Pojok Kanan Atas):**
   - Klik untuk melipat 3 panel atas secara serentak agar layar lebih tenang; klik **Tampilkan Panel** untuk membuka semuanya kembali.
2. **Pomodoro Chronograph Watch Dial:**
   - Pilih mode: **Santai (25m/5m)**, **Fokus (50m/10m)**, atau **Kustom** (atur durasi belajar 1–180 menit & istirahat 1–60 menit sendiri).
   - Klik **Mulai Fokus** untuk menjalankan jam melingkar. Timer bersifat **anti-drift** (tetap akurat walau kamu berpindah tab atau layar redup).
   - Klik ikon **Lonceng (🔔)** di kanan atas kartu untuk menyalakan/membisukan bunyi lonceng saat sesi selesai.
   - Sisa waktu juga tampil di judul tab browser (`24:30 • Belajar`) dan sebagai pil melayang di Navbar.
3. **Daftar Misi & Suara Latar:**
   - Tambahkan misi kecil (mis. *"Selesaikan Bab 3"* dengan target `2 sesi`) lalu klik misinya untuk menjadikannya **Misi Aktif** yang terhubung dengan Pomodoro.
   - **Suara Latar (Ambient Sound):** nyalakan suara **Hujan Halus**, **Fokus Dalam**, atau **Angin Tenang** (dihasilkan langsung oleh browser tanpa kuota internet/audio eksternal) lengkap dengan pengatur volume.
4. **Daftar Tugas & Materi Belajar:**
   - Tambahkan mata kuliah atau skill baru lengkap dengan **Prioritas**, **Deadline**, **Target Jam/Minggu**, dan **Warna**.
   - Di dalam tiap materi, tambahkan sub-topik/checklist. Kamu bisa klik tombol kirim ke **Misi** agar topik tersebut langsung masuk ke antrean Pomodoro!
5. **Banner Motivasi *(Editorial Cinema Frame)*:**
   - Menampilkan foto destinasi/motivasi bersama kutipan pribadimu.
   - Klik **Ganti Foto** untuk menempel URL foto atau mengunggah foto dari galeri HP (otomatis dikompres ke kualitas HD ringan agar aman tersimpan).
   - Klik **Lihat HD** untuk memperbesar layar penuh (tekan `Esc` atau klik luar gambar untuk menutup).
   - Untuk mengubah teks kutipan & label tujuan, edit di halaman **Profil & Pengaturan**.
6. **Ringkasan Belajar & Progres (*Self-Reward*):**
   - Menampilkan **Fokus Hari Ini**, **Minggu Ini**, **Sesi Selesai**, dan **Streak** terbaik.
   - Klik **Target Harian (Ubah)** untuk menentukan target jam belajar per hari (otomatis sinkron dengan kartu **Belajar Hari Ini** di Overview). Saat target tercapai 100%, bar berubah hijau sebagai tanda *Self-Reward* terbuka!

---

### Tab 3: Keuangan *("Keuangan Bulanan")*
Dirancang khusus dengan sistem **Siklus Tanggal Bebas** & **4 Pos Otomatis (50 / 15 / 20 / 15)** + **Tabungan Terpisah**.

1. **Kontrol Header:**
   - **Privasi (👁️):** samarkan/tampilkan semua angka Rupiah.
   - **Ringkas / Perluas:** lipat detail pos bulanan & tabungan agar halaman lebih pendek di HP.
   - **Siklus Tgl X:** atur tanggal mulai siklus bulananmu (tanggal `1–28`). Contoh: jika uang bulanan masuk tiap tanggal **25**, atur ke `25` maka 1 siklus dihitung dari **25 bulan lalu s/d 24 bulan ini**.
   - **+ Tambah Pemasukan:** catat uang masuk (gaji, kiriman, freelance) → otomatis masuk ke dompet pilihan dan langsung dibagi ke 4 pos anggaran!
2. **Siklus & Batas Aman Hari Ini *(Arc Gauge)*:**
   - Gunakan panah `<` / `>` untuk meninjau siklus bulan-bulan sebelumnya.
   - **Arc Gauge Batas Aman Hari Ini:** menghitung otomatis jatah belanja harian amanmu dari sisa **85% pos hidup** (Wajib + Kuliah + Nongkrong) dibagi **sisa hari** dalam siklus. Jika pengeluaran hari ini melewati batas, busur berubah menjadi merah lembut sebagai pengingat.
   - Jika ada **Dana Darurat 15%** yang belum disisihkan, muncul tombol cepat **Sisihkan**.
3. **Dompet & Rekening *(Gaya Kartu Metalik)*:**
   - Klik **+ Dompet** untuk menambah rekening bank, e-wallet/QRIS, tunai, atau tabungan.
   - Klik ikon **Pensil (✏️)** di kartu dompet untuk menyesuaikan saldo awal.
   - Klik **Transfer** untuk memindahkan saldo antar dompet (mis. tarik tunai atau top-up e-wallet) **tanpa** dianggap sebagai pengeluaran.
4. **Pembagian & Rincian 4 Pos Otomatis:**
   - **50% Kebutuhan Wajib** *(kos, makan harian, listrik, transport, paket data)*
   - **15% Kebutuhan Kuliah** *(buku, print, alat tulis, proyek)*
   - **20% Nongkrong & Jajan** *(kopi, hiburan, makan bareng)*
   - **15% Dana Darurat** *(cadangan kesehatan & kebutuhan mendadak)*
   - Klik salah satu pos di grafik persentase untuk langsung menyorot rincian & daftar transaksinya.
5. **Tabungan Bulan Ini *(Komponen ke-5)*:**
   - Setiap setoran ke Tabungan Bulan Ini **otomatis memotong Saldo Dasar** terlebih dahulu sebelum pembagian 50/15/20/15—sehingga uang tabunganmu aman dari awal bulan!
   - Target tabungan bulanan bisa diubah lewat tombol **Target**.
6. **Grafik 7 Hari Terakhir & Riwayat Siklus:**
   - Grafik batang 7 hari menampilkan **garis putus-putus horizontal Batas Aman**—batang yang melewati batas otomatis berwarna merah.
   - Gunakan chip filter (**Semua • Pemasukan • Tabungan • Transfer • Wajib • Kuliah • Nongkrong • Darurat**) untuk menyaring catatan transaksi.

---

### Tab 4: Planner *("Rencana Harian & Mingguan")*
Memiliki **3 sub-tab** dalam satu halaman yang dilengkapi **Indikator Waktu Aktif (`04:00 – 23:00`)** untuk menunjukkan sisa jam produktif hari ini.

1. **Sub-tab 1: Rencana Harian**
   - **Prioritas Utama (Top 3):** dibatasi maksimal **3 tugas paling penting** hari ini agar fokusmu tidak buyar. Klik **Jadwalkan** pada salah satu tugas untuk langsung menyalinnya ke formulir Time-Blocking.
   - **Rutinitas Harian:** maksimal **5 kebiasaan inti** (Pagi/Siang/Sore/Malam). Centangnya **reset otomatis setiap hari baru**.
   - **Jadwal Time-Blocking (04:00 – 23:00):** petakan kegiatan ke slot jam nyata dengan 2 kategori warna hangat: **Emas = Belajar** dan **Hijau = Santai / Pribadi**. Kamu bisa langsung klik `+ Isi slot` pada jam mana pun.
2. **Sub-tab 2: Target Mingguan**
   - Tentukan 2–5 pencapaian besar untuk minggu berjalan, pantau persentase penyelesaiannya di progress bar emas.
3. **Sub-tab 3: Evaluasi Mingguan**
   - Di atas form, tersedia **Auto-Ringkasan Data Minggu Ini** (total jam belajar, tugas selesai, dan total pengeluaran minggu ini) supaya refleksimu berdasarkan data nyata.
   - Beri skor **1–5 bintang**, lalu isi:
     - **Pencapaian & Hal Baik (Wins)**
     - **Kendala & Evaluasi (Blockers)**
     - **Fokus Utama Minggu Depan**
   - Semua refleksi tersimpan rapi di panel **Arsip Refleksi** di sebelah kanan/bawah.

---

### Tab 5: Profil & Pengaturan *(Klik Pil Profil di Pojok Kanan Atas)*
1. **Profil Saya:**
   - Klik lingkaran foto profil (atau tombol **Tambah/Ganti Foto**) untuk mengunggah foto dari HP/laptop—otomatis dipotong persegi & dikompres ringan (~15 KB). Klik **Hapus** untuk kembali ke avatar inisial emas.
   - Ubah **Nama Panggilan / Username**, **Kutipan Motivasi**, dan **Label / Destinasi** → klik **Simpan Profil**.
   - Klik **Ubah Kata Sandi** kapan saja untuk memperbarui password akunmu.
2. **Cadangan & Ekspor Data 1-Klik:**
   - **Cadangan Lengkap (JSON):** unduh arsip lengkap seluruh datamu (termasuk Profil, Foto, Kutipan, Catatan Cepat, Evaluasi Mingguan, Time-Block, Misi, & Keuangan) dalam 1 file `.json`.
   - **Ekspor CSV (Keuangan / Log Belajar / Tugas):** siap langsung dibuka dan diolah di Microsoft Excel atau Google Sheets.
3. **Status Koneksi & Keluar:** melihat email yang sedang masuk dan tombol **Keluar** akun.

---

## 4. Rutinitas Ideal Memakai Snaapy *(Cukup 3 Menit/Hari)*

- **Pagi (1 menit):** Buka **Planner** → tulis **3 Prioritas Utama** hari ini dan isi 2–3 slot **Time-Blocking** inti.
- **Siang / Saat Beraktivitas (30 detik):**
  - Setiap beli sesuatu, catat lewat **Pengeluaran Cepat** di **Overview**.
  - Saat belajar, buka tab **Belajar** → pilih misi → nyalakan suara hujan/angin → tekan **Mulai Fokus** di Pomodoro Chronograph.
  - Ada ide mendadak atau link penting? Lempar langsung ke **Catatan Cepat** di Overview.
- **Malam (1 menit):** Centang **Rutinitas Harian** & tugas yang selesai di **Overview**, lalu lihat **Daily Focus Ring** & sisa **Batas Aman Hari Ini**.
- **Akhir Pekan / Minggu Malam (3 menit):** Buka **Planner → Evaluasi Mingguan**, lihat ringkasan otomatis minggu ini, beri bintang, dan tulis 1–2 fokus untuk minggu depan.

---

## 5. Penyimpanan Data, Privasi & FAQ

### Di mana data saya disimpan?
- **Tersinkron Cloud (Supabase — ikut berpindah antar HP & laptop):**
  Dompet, Transaksi, Kategori, Materi & Topik Belajar, Log Sesi Belajar, Tugas Harian/Mingguan, Rutinitas & Log Harian, Evaluasi Mingguan, Nama Panggilan, Kutipan Motivasi, Tanggal Siklus, & Target Tabungan.
- **Tersimpan di Perangkat Lokal (Browser/HP):**
  Foto Profil, Foto Banner Motivasi kustom, Catatan Cepat, Jadwal Time-Blocking, Misi Pomodoro, & Target Jam Belajar Harian.
  > **Tips:** Jika ingin berpindah perangkat atau berjaga-jaga, klik **Cadangan Lengkap (JSON)** di **Profil & Pengaturan** sebulan sekali.

### Pertanyaan Umum (FAQ)
- **Apakah teman saya bisa melihat saldo atau catatan saya?**
  **Tidak.** Setiap email memiliki akun & ID tersendiri yang dikunci oleh *Row Level Security (RLS)* di database.
- **Berapa banyak ruang memori HP yang dipakai saat di-install?**
  Hanya sekitar **1–3 MB** (sangat ringan dibanding aplikasi biasa).
- **Bagaimana jika lupa kata sandi atau ingin ganti password?**
  Jika masih dalam keadaan login, buka **Profil & Pengaturan → Ubah Kata Sandi**.
- **Jika saya membuka Snaapy di tempat umum, bagaimana menyembunyikan saldo?**
  Tekan tombol **Privasi (👁️)** di halaman **Overview** atau **Keuangan**. Status privasi otomatis diingat oleh perangkatmu sampai kamu menekannya lagi.
