// seed-test-user.mjs
// Membuat / memperbarui SATU akun uji di branch database uji. Hanya jalan jika host = TEST host.
// Input lewat environment variable (tidak lewat argumen, supaya tidak tersimpan di riwayat shell):
//   DATABASE_URL, TEST_DB_HOST, TEST_EMAIL, TEST_PASSWORD, TEST_NAME (opsional)
// Jalankan: node seed-test-user.mjs
import { neon } from '@neondatabase/serverless';
import { hash } from 'bcryptjs';
import { randomUUID } from 'node:crypto';

const PRODUCTION_HOST = 'ep-late-leaf-aiduqnpd';

function fail(msg) { console.error('DIHENTIKAN:', msg); process.exit(1); }

const url = process.env.DATABASE_URL;
const expectHost = process.env.TEST_DB_HOST;
const email = (process.env.TEST_EMAIL || '').trim().toLowerCase();
const password = process.env.TEST_PASSWORD || '';
const name = process.env.TEST_NAME || 'Akun Uji';

if (!url) fail('DATABASE_URL belum disetel.');
if (!expectHost) fail('TEST_DB_HOST belum disetel (isi host branch uji).');
if (!email || !email.includes('@')) fail('TEST_EMAIL tidak valid.');
if (password.length < 8) fail('TEST_PASSWORD minimal 8 karakter.');

let host;
try { host = new URL(url).host; } catch { fail('DATABASE_URL tidak bisa dibaca.'); }

if (host.includes(PRODUCTION_HOST)) fail('host ini PRODUCTION. Skrip menolak jalan.');
if (host !== expectHost) fail(`host (${host}) tidak sama dengan TEST_DB_HOST. Periksa lagi.`);

const sql = neon(url);
console.log(`Target host: ${host} (cocok dengan TEST_DB_HOST)`);

const hashed = await hash(password, 10);
const existing = await sql`SELECT id FROM auth_users WHERE email = ${email}`;

if (existing.length > 0) {
  await sql`UPDATE auth_users SET password = ${hashed} WHERE email = ${email}`;
  console.log('OK: akun uji sudah ada, password diperbarui.');
} else {
  const id = 'user_test_' + randomUUID().slice(0, 8);
  await sql`INSERT INTO auth_users (id, email, name, password, role) VALUES (${id}, ${email}, ${name}, ${hashed}, 'user')`;
  console.log('OK: akun uji dibuat.');
}
console.log('Catatan: login form tetap meminta OTP WhatsApp, jadi login uji belum bisa lewat form sampai Fonnte tersambung.');
