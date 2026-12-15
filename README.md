# Portal Pelatihan

Halaman web (GitHub Pages) yang membaca dan menulis langsung ke Google Sheets lewat Google Apps Script.

- **Induksi Karyawan (baca)**: sheet `INDUKSI AREA SPECIFIC` (termasuk hasil rumus)
- **Data Peserta Manual (tambah/edit/hapus)**: sheet `[STATIS] Data Manual`
- **Training Need Analysis (TNA) (baca)**: sheet `[SUMBER] TNA` (`ID Karyawan`, `Nama`, `Jabatan`, `Level`, `Departemen`, `Section`, `Pelatihan Mandatory`, `Status`, `Keterangan`)

Isi folder: `index.html` (tampilan), `Code.gs` (backend).

## 1. Pasang backend (Apps Script)

1. Buka spreadsheet **LINTAS DEPARTEMENT** → **Extensions → Apps Script**.
2. Hapus isi `Code.gs` bawaan, tempel isi file `Code.gs` dari folder ini.
3. Ubah `ACCESS_PIN` menjadi PIN rahasia Anda. Jangan biarkan `GANTI-PIN-INI`.
4. Pilih fungsi **`setup`** → **Run** → setujui izin akses (muncul peringatan "belum diverifikasi": pilih *Advanced → Go to … (unsafe)*, ini script milik Anda sendiri).
5. **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Salin **Web app URL** (berakhiran `/exec`).

> Setiap kali `Code.gs` diubah, buat **New version** lewat *Deploy → Manage deployments → Edit*, supaya perubahan berlaku. URL tidak berubah.

## 2. Hubungkan halaman

Pilih salah satu:

- Buka `index.html`, isi konstanta `API_URL` di bagian atas script, atau
- Buka halamannya, klik ikon ⚙ **Pengaturan**, tempel URL dan PIN (disimpan di browser pengguna itu saja).

## 3. Hosting di GitHub Pages

1. Buat repo baru, unggah `index.html` (tanpa `Code.gs` juga tidak masalah).
2. **Settings → Pages → Deploy from a branch → `main` / root**.
3. Alamatnya: `https://<username>.github.io/<nama-repo>/`.

Jika repo publik, **jangan** menaruh PIN di `index.html`. Isi PIN lewat ikon Pengaturan.

## Catatan data

- Kolom dibaca berdasarkan **nama header** (baris 1), bukan urutan. Nama alternatif yang dikenali ada di `PESERTA_FIELDS` di `Code.gs`.
- **Tanggal**: sel bertipe tanggal dan teks `dd/MM/yyyy` dibaca apa adanya (`SWAP_LEGACY_DATES: false`), sehingga misalnya `07/02/2026` selalu terbaca 7 Februari 2026. Baris yang disimpan lewat web ini ditulis ke `[STATIS] Data Manual` sebagai teks `dd/MM/yyyy`. Jika ada data lama Google Form yang hari/bulannya tertukar, ubah `SWAP_LEGACY_DATES: true`.
- **Duplikat**: baris dengan orang, tanggal, dan trainer yang sama diberi tanda DUPLIKAT. Filter "Kualitas data" membantu mencarinya.
- **Edit dan hapus** diperiksa terhadap isi baris saat dimuat. Jika baris sudah diubah orang lain di spreadsheet, perubahan ditolak dan Anda diminta memuat ulang.
- Hubungan antar halaman: TNA dan Peserta dicocokkan lewat **ID karyawan** (atau nama bila ID kosong).

## Keamanan

PIN hanya pengaman ringan: siapa pun yang tahu URL Web App **dan** PIN bisa membaca dan mengubah data. Pakai PIN yang panjang, jangan dibagikan di tempat umum, dan bagikan URL hanya ke orang yang berhak.
