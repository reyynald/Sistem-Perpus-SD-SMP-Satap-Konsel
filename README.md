# Sistem Perpustakaan SD/SMP Satu Atap Konawe Selatan

Website statis untuk GitHub Pages dengan autentikasi petugas menggunakan Supabase Auth.

## Menjalankan di VS Code

1. Buka folder ini di VS Code.
2. Pasang extension **Live Server**.
3. Klik kanan `index.html` lalu pilih **Open with Live Server**.

Login belum dapat digunakan sebelum konfigurasi Supabase diselesaikan.

## Mengaktifkan login aman

### 1. Buat proyek Supabase

Buat proyek baru di Supabase. Di **Authentication > Providers > Email**, aktifkan Email/Password. Matikan pendaftaran publik apabila tersedia, atau jangan menyediakan halaman registrasi pada aplikasi.

### 2. Buat tabel izin akun

Buka **SQL Editor**, salin seluruh isi `supabase-setup.sql`, lalu jalankan.

### 3. Isi konfigurasi frontend

Buka **Project Settings > API**, lalu salin:

- Project URL
- `anon` / publishable key

Masukkan ke `supabase-config.js`:

```js
window.PERPUS_SUPABASE = Object.freeze({
  url: 'https://PROJECT-ID.supabase.co',
  anonKey: 'PUBLISHABLE_ANON_KEY'
});
```

`anonKey` boleh berada di frontend. Jangan pernah memasukkan `service_role` key ke GitHub, HTML, atau JavaScript.

### 4. Buat akun petugas

Buka **Authentication > Users > Add user**. Buat akun dengan email dan kata sandi kuat. Trigger SQL akan otomatis membuat baris di tabel `profiles`.

Untuk menjadikan akun administrator, buka **Table Editor > profiles**, lalu ubah `role` menjadi `admin`. Gunakan `is_active = false` untuk menonaktifkan akun tanpa menghapus riwayat.

### 5. Pengaturan keamanan yang disarankan

- Gunakan kata sandi unik minimal 12 karakter.
- Aktifkan verifikasi email.
- Batasi jumlah akun petugas.
- Aktifkan CAPTCHA dan rate limit pada Supabase bila tersedia di paket Anda.
- Jangan pernah membagikan `service_role` key.
- Periksa daftar pengguna secara rutin dan nonaktifkan akun yang tidak dipakai.
- Aktifkan MFA untuk akun Supabase Dashboard.
- Gunakan domain GitHub Pages HTTPS saja.

## Deploy ke GitHub Pages

Upload semua file di folder ini ke root repository, termasuk:

- `index.html`
- `styles.css`
- `app.js`
- `auth.js`
- `supabase-config.js`

Kemudian buka **Settings > Pages**, pilih branch `main` dan folder `/ (root)`.

## Batasan penting

Login sudah diverifikasi oleh server Supabase dan akses profil dilindungi RLS. Namun data buku, anggota, dan transaksi pada versi ini masih tersimpan di `localStorage` browser, sehingga belum tersinkron antarperangkat. Untuk sistem publik/produksi penuh, data tersebut perlu dipindahkan ke tabel Supabase dengan RLS per peran.

Tidak ada aplikasi yang dapat dijamin 100% tidak bisa diretas. Keamanan membutuhkan pembaruan rutin, pengaturan akun yang benar, audit, backup, dan konfigurasi backend yang disiplin.
