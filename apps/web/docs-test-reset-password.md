# Tes reset password di branch database uji

Tujuan: menguji alur reset OTP end-to-end tanpa menyentuh database production.

## 0. Syarat
- Branch Neon uji dibuat dari `production` (copy-on-write). Nama usulan: `test-reset-password`.
- Anda atau Pandu yang membuat branch dan menyalin connection string-nya. Jangan kirim string itu ke chat.

## 1. Pastikan target benar
Set `DATABASE_URL` ke string branch uji **hanya di shell lokal** (bukan di Vercel production).

    export DATABASE_URL='<string branch uji>'
    cd apps/web && node migrate-password-reset.js

Output harus menampilkan `Menjalankan migrasi ke host: <host>`. Cek host itu sama dengan host branch uji di console Neon, bukan host production (`ep-late-leaf-aiduqnpd-pooler...`). Jika sama, hentikan.

Jika ada `Tabel password_reset_otps siap.`, migrasi berhasil. Jika ada `Gagal:` atau exit code 1, jangan lanjut.

## 2. Akun uji
Buat satu akun di branch uji dengan email yang Anda kontrol. Jangan pakai akun admin atau akun kontraktor sungguhan.

## 3. Jalankan aplikasi lokal dengan database uji
    cd apps/web && DATABASE_URL='<string branch uji>' AUTH_SECRET='<nilai uji>' SMTP_USER=... SMTP_PASS=... npm run dev

Pakai `AUTH_SECRET` baru khusus uji, bukan yang production.

## 4. Skenario
1. Buka `/account/forgot-password`, masukkan email akun uji, klik kirim. Harus muncul pesan generik.
2. Cek inbox: subject harus "Kode Reset Password", bukan "Kode OTP Login".
3. Masukkan email yang tidak terdaftar: pesan generik yang sama, tidak ada email terkirim.
4. Masukkan 6 digit OTP yang salah 5 kali: setelah kelima, harus muncul "Terlalu banyak percobaan".
5. Minta kode baru (maksimal 3 per 15 menit). Masukkan OTP benar, password baru minimal 8 karakter.
6. Login di `/account/signin` dengan password baru: harus berhasil.
7. Login dengan password lama: harus gagal.
8. Pakai ulang OTP yang sama: harus ditolak.

## 5. Catatan
- Tes ini belum mencakup pengiriman email dari Vercel. Itu perlu dicek di deployment preview dengan env preview yang juga mengarah ke branch uji.
- Setelah selesai, hapus branch uji di Neon.
