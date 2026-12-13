# Akasia — Sistem Informasi Manajemen Akademik Terintegrasi

**Kelompok 2 · Rekayasa Perangkat Lunak 2026**  
**Program Studi Sistem Informasi · Universitas Hasanuddin**

Akasia adalah aplikasi berbasis web untuk mengelola kegiatan akademik dalam satu sistem. Aplikasi menyediakan tiga portal dengan hak akses berbeda untuk admin, dosen, dan mahasiswa.

## Fitur Utama

| Fitur | Implementasi |
| --- | --- |
| Registrasi dan manajemen mahasiswa | Admin membuat akun mahasiswa, mengelola profil, dan menetapkan dosen wali. |
| Manajemen dosen dan mata kuliah | Admin mengelola data dosen, mata kuliah, semester, serta kelas. |
| Jadwal perkuliahan | Admin mengatur jadwal dengan validasi bentrok dosen dan ruangan. Dosen dan mahasiswa melihat jadwal sesuai hak aksesnya. |
| Presensi mahasiswa | Dosen membuat pertemuan dan mencatat presensi. Mahasiswa melihat riwayat kehadirannya sendiri. |
| Pengelolaan nilai | Dosen mengisi nilai tugas, UTS, dan UAS, lalu memublikasikannya. |
| KRS dan KHS | Mahasiswa memilih kelas hingga 24 SKS, mengajukan KRS kepada dosen wali, dan melihat nilai yang sudah terbit beserta IPS dan IPK. |
| Dashboard akademik | Admin, dosen, dan mahasiswa memiliki dashboard sesuai perannya. |
| Laporan aktivitas akademik | Admin melihat rekap KRS dan aktivitas kelas. Dosen melihat laporan kelas yang diampu. Mahasiswa melihat aktivitasnya sendiri. |

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Antarmuka | React 19, JavaScript, JSX, CSS, dan Lucide React |
| Aplikasi dan API | Next.js 16 App Router dan Route Handlers |
| Basis data | PostgreSQL dengan driver `pg` |
| Autentikasi | `bcryptjs` untuk hash kata sandi, `jose` untuk token sesi, cookie HTTP-only, dan penyimpanan sesi di PostgreSQL |

## Instalasi dan Cara Menjalankan

### Prasyarat

- Node.js 22 LTS atau lebih baru, beserta npm.
- PostgreSQL yang sedang berjalan.
- Akun PostgreSQL dengan izin membuat tabel pada basis data Akasia.

### 1. Pasang dependency

Ekstrak ZIP proyek lengkap. Buka terminal di folder yang berisi `package.json`, lalu jalankan:

```bash
npm ci
```

### 2. Buat basis data

Buat basis data kosong bernama `akasia` melalui pgAdmin atau `psql`.

```sql
CREATE DATABASE akasia;
```

### 3. Atur konfigurasi lokal

Salin `.env.example` menjadi `.env.local` di folder yang sama dengan `package.json`. Sesuaikan username, kata sandi, host, dan port PostgreSQL.

```dotenv
DATABASE_URL="postgresql://postgres:password_postgresql_anda@localhost:5432/akasia"
SESSION_SECRET="isi_dengan_kunci_acak"
APP_ORIGIN="http://localhost:3000"
```

Buat kunci acak untuk `SESSION_SECRET` dengan perintah berikut, lalu salin hasilnya ke `.env.local`.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

`APP_ORIGIN` harus sesuai dengan alamat yang dibuka di browser, termasuk protokol dan port. Isi dengan alamat seperti `http://localhost:3000` tanpa tambahan `/login`. Simpan `.env.local` di luar Git.

### 4. Isi data awal dan jalankan aplikasi

```bash
npm run db:setup
npm run dev
```

Buka alamat `Local` yang ditampilkan Next.js, biasanya **http://localhost:3000**.

Perintah `npm run db:setup` memuat `database/schema.sql` dan `database/seed.sql` saat instalasi pertama. Setup ulang pada basis data Akasia yang sudah diinisialisasi akan mempertahankan data yang ada.

## Akun Demo untuk Dosen Penguji

Masukkan **username** pada kolom **Nama pengguna**.

| Role | Username | Kata sandi |
| --- | --- | --- |
| Admin | `admin` | `AkademikAwal!2026` |
| Dosen | `dosen` | `AkademikAwal!2026` |
| Mahasiswa — Salwa | `mahasiswa` | `AkademikAwal!2026` |
| Mahasiswa — Aura | `aura` | `AkademikAwal!2026` |

Data awal bersifat sintetis dan mencakup **144 mahasiswa, 18 dosen, 72 mata kuliah, dan 6 program studi**. Akun demo tersedia setelah `npm run db:setup` berhasil pada basis data kosong.

## Alur Akademik

### KRS dan persetujuan dosen wali

1. Mahasiswa memilih kelas sesuai program studi pada semester aktif selama periode KRS dibuka.
2. Sistem memeriksa kuota kelas, duplikasi mata kuliah, bentrok jadwal, dan batas **24 SKS**.
3. Mahasiswa mengajukan KRS. Pilihan kelas terkunci selama pengajuan menunggu keputusan.
4. Dosen wali meninjau KRS mahasiswa bimbingannya, lalu menyetujui atau menolak dengan catatan wajib jika ditolak.
5. Mahasiswa dapat merevisi KRS yang ditolak dan mengajukannya kembali selama periode KRS masih terbuka. KRS yang disetujui tetap terkunci.

Pada data awal, akun `mahasiswa` memiliki draf KRS 24 SKS. Kelas **SI109** dapat digunakan untuk memperlihatkan validasi batas SKS. Akun `aura` memiliki pengajuan yang sudah menunggu keputusan dosen wali.

### Presensi, nilai, dan KHS

1. Dosen membuat pertemuan dan mencatat presensi peserta kelas dengan status hadir, izin, sakit, atau alpa.
2. Dosen mengisi nilai tugas, UTS, dan UAS. Bobotnya masing-masing **30%, 30%, dan 40%**.
3. Nilai yang sudah dipublikasikan terkunci dan tampil di KHS mahasiswa.
4. IPS dihitung dari nilai terbit pada semester pilihan. IPK dihitung dari nilai terbit lintas semester. Perhitungan keduanya menggunakan bobot SKS.

| Nilai akhir | Nilai huruf | Bobot |
| --- | --- | --- |
| 85–100 | A | 4 |
| 70 hingga kurang dari 85 | B | 3 |
| 55 hingga kurang dari 70 | C | 2 |
| 40 hingga kurang dari 55 | D | 1 |
| Kurang dari 40 | E | 0 |

## Struktur Proyek

```text
Akasia/
├── database/
│   ├── schema.sql
│   ├── seed.sql
│   └── setup.mjs
├── public/
│   └── brand/
├── src/
│   ├── app/
│   │   ├── (site)/mahasiswa/
│   │   ├── admin/
│   │   ├── dosen/
│   │   ├── login/
│   │   ├── api/[...path]/route.js
│   │   ├── globals.css
│   │   └── layout.jsx
│   ├── components/
│   ├── lib/
│   │   ├── academic.js
│   │   ├── admin.js
│   │   ├── auth.js
│   │   ├── db.js
│   │   ├── http.js
│   │   └── session.js
│   └── proxy.js
├── .env.example
├── package.json
└── package-lock.json
```

Halaman dan komponen antarmuka memanggil API yang ditangani oleh `src/app/api/[...path]/route.js`. Modul `admin.js` dan `academic.js` menjalankan aturan bisnis, sedangkan `db.js` menyediakan koneksi dan transaksi PostgreSQL. `proxy.js` mengarahkan pengguna sesuai sesi dan role. Halaman terlindungi dan API memeriksa hak akses di server.

## Ringkasan API

### Autentikasi

| Metode | Endpoint | Fungsi |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Membuat sesi dari `username` dan `password`. |
| `GET` | `/api/auth/me` | Mengembalikan identitas akun yang sedang masuk. |
| `POST` | `/api/auth/logout` | Mengakhiri sesi dan menghapus cookie login. |

### Admin

| Metode | Endpoint | Fungsi |
| --- | --- | --- |
| `GET`, `POST` | `/api/admin/{resource}` | Melihat daftar atau menambah data master. |
| `GET`, `PATCH`, `DELETE` | `/api/admin/{resource}/{id}` | Melihat, mengubah, atau menghapus satu data master. |
| `GET` | `/api/admin/referensi` | Mengambil daftar program studi. |
| `GET` | `/api/admin/dashboard` | Mengambil ringkasan akademik. |
| `GET` | `/api/admin/krs` | Mengambil rekap KRS per semester. |
| `GET` | `/api/admin/laporan` | Mengambil laporan aktivitas kelas per semester. |

Nilai `{resource}` yang tersedia adalah `mahasiswa`, `dosen`, `mata-kuliah`, `semester`, `kelas`, dan `jadwal`.

### Akademik

Semua path di bawah diawali `/api/academic`.

| Metode | Path | Fungsi |
| --- | --- | --- |
| `GET` | `/dashboard`, `/jadwal`, `/kelas`, `/laporan` | Menampilkan data sesuai cakupan akun dosen atau mahasiswa. |
| `GET` | `/krs`, `/krs/status`, `/khs` | Menampilkan KRS, status KRS, dan KHS milik mahasiswa. |
| `POST` | `/krs` | Menambah pilihan kelas dengan `kelas_id`. |
| `DELETE` | `/krs/{id}` | Menghapus satu item pilihan KRS yang masih dapat diedit. |
| `POST` | `/krs/ajukan` | Mengajukan KRS dengan `semester_id`. |
| `GET` | `/krs/persetujuan`, `/krs/persetujuan/{id}` | Menampilkan pengajuan dan rincian KRS mahasiswa bimbingan untuk dosen wali. |
| `POST` | `/krs/persetujuan/{id}` | Menyimpan keputusan dosen wali melalui `status` dan `catatan`. |
| `GET` | `/kelas/{id}/peserta` | Menampilkan peserta kelas yang diampu dosen. |
| `GET`, `POST` | `/pertemuan` | Dosen melihat atau membuat pertemuan. |
| `GET`, `POST` | `/presensi` | Dosen membaca atau mencatat presensi. Mahasiswa membaca presensi sendiri. |
| `GET`, `POST` | `/nilai` | Dosen membaca atau menyimpan nilai. Mahasiswa membaca nilai terbit miliknya. |
| `POST` | `/nilai/publikasi` | Dosen memublikasikan nilai untuk `kelas_id` yang diampu. |

Endpoint yang mendukung pemilihan semester menerima query `semester_id`. Pembacaan pertemuan dan nilai kelas oleh dosen menggunakan query `kelas_id`. Pembacaan presensi per pertemuan oleh dosen menggunakan query `pertemuan_id`.

Respons sukses menggunakan `{ "success": true, "data": ... }`. Respons gagal menggunakan `{ "success": false, "error": { "message": "..." } }`. Operasi yang mengubah data memeriksa `Origin` sesuai `APP_ORIGIN`. Gunakan cookie sesi dari login dan kirim body JSON untuk perubahan data.

## Pembagian Kontribusi

| Anggota | Tanggung jawab |
| --- | --- |
|Salwa Ainiyyah| Antarmuka login dan portal tiap role, komponen UI, CSS, dialog, serta aset. |
|Aura Resky Ramadhani| Konfigurasi proyek, autentikasi, sesi, proxy, API admin, dan integrasi rute API. |
|Aliyah Fitraturramadhani| Logika akademik untuk KRS, persetujuan, jadwal, presensi, nilai, KHS, dan laporan. |
|Nafisah Nailal Husna| Koneksi PostgreSQL, skema, seed, dan script setup basis data. |
