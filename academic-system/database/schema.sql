CREATE TABLE prodi(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, kode text UNIQUE NOT NULL, nama text UNIQUE NOT NULL);
CREATE TABLE users(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, username text UNIQUE NOT NULL,
  password_hash text NOT NULL, role text NOT NULL CHECK (role IN ('admin','dosen','mahasiswa')), aktif boolean NOT NULL DEFAULT true);
CREATE TABLE dosen(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id int UNIQUE NOT NULL REFERENCES users,
  prodi_id int NOT NULL REFERENCES prodi, nidn text UNIQUE NOT NULL, nama text NOT NULL, email text UNIQUE NOT NULL);
CREATE TABLE mahasiswa(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id int UNIQUE NOT NULL REFERENCES users,
  prodi_id int NOT NULL REFERENCES prodi, wali_id int NOT NULL REFERENCES dosen, nim text UNIQUE NOT NULL, nama text NOT NULL,
  email text UNIQUE NOT NULL, angkatan int NOT NULL CHECK (angkatan BETWEEN 1900 AND 2100));
CREATE TABLE semester(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, nama text UNIQUE NOT NULL,
  aktif boolean NOT NULL DEFAULT false, krs_mulai date NOT NULL, krs_selesai date NOT NULL CHECK(krs_selesai >= krs_mulai));
CREATE UNIQUE INDEX semester_aktif ON semester(aktif) WHERE aktif;
CREATE TABLE matkul(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, prodi_id int NOT NULL REFERENCES prodi,
  kode text UNIQUE NOT NULL, nama text NOT NULL, sks int NOT NULL CHECK (sks BETWEEN 1 AND 24));
CREATE TABLE kelas(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, matkul_id int NOT NULL REFERENCES matkul,
  dosen_id int NOT NULL REFERENCES dosen, semester_id int NOT NULL REFERENCES semester,
  nama text NOT NULL, kuota int NOT NULL CHECK(kuota > 0), UNIQUE(matkul_id, semester_id, nama));
CREATE TABLE jadwal(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, kelas_id int NOT NULL REFERENCES kelas,
  hari int NOT NULL CHECK(hari BETWEEN 1 AND 7), mulai time NOT NULL, selesai time NOT NULL CHECK(selesai > mulai), ruang text NOT NULL);
CREATE TABLE krs(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, mahasiswa_id int NOT NULL REFERENCES mahasiswa,
 semester_id int NOT NULL REFERENCES semester, status text NOT NULL DEFAULT 'draf' CHECK(status IN ('draf','diajukan','ditolak','disetujui')),
 catatan text, diajukan_at timestamptz, diputuskan_at timestamptz, reviewed_by int REFERENCES dosen, UNIQUE(mahasiswa_id,semester_id));
CREATE TABLE krs_item(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, krs_id int NOT NULL REFERENCES krs,
 kelas_id int NOT NULL REFERENCES kelas, UNIQUE(krs_id,kelas_id));
CREATE TABLE pertemuan(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, kelas_id int NOT NULL REFERENCES kelas,
 nomor int NOT NULL CHECK(nomor > 0), tanggal date NOT NULL, UNIQUE(kelas_id,nomor));
CREATE TABLE presensi(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, pertemuan_id int NOT NULL REFERENCES pertemuan,
 item_id int NOT NULL REFERENCES krs_item, status text NOT NULL CHECK(status IN ('hadir','izin','sakit','alpa')), UNIQUE(pertemuan_id,item_id));
CREATE TABLE nilai(id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,item_id int UNIQUE NOT NULL REFERENCES krs_item,
 tugas numeric(5,2) NOT NULL CHECK(tugas BETWEEN 0 AND 100), uts numeric(5,2) NOT NULL CHECK(uts BETWEEN 0 AND 100),
 uas numeric(5,2) NOT NULL CHECK(uas BETWEEN 0 AND 100), akhir numeric(7,4) NOT NULL,
 huruf text NOT NULL CHECK(huruf IN ('A','B','C','D','E')), bobot int NOT NULL CHECK(bobot BETWEEN 0 AND 4), terbit boolean NOT NULL DEFAULT false);
CREATE TABLE sesi(id uuid PRIMARY KEY, user_id int NOT NULL REFERENCES users ON DELETE CASCADE, kedaluwarsa timestamptz NOT NULL);
CREATE INDEX krs_item_kelas ON krs_item(kelas_id);
CREATE INDEX mahasiswa_wali ON mahasiswa(wali_id);
