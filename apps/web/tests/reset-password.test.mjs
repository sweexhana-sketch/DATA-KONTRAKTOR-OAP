// Tes unit alur reset password. Database dan email di-mock; tidak menyentuh server nyata.
// Jalankan: node --test tests/reset-password.test.mjs (butuh loader alias, lihat README di bawah)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

// Logika OTP inti, dipisah supaya bisa diuji tanpa Next.js.
const hashOtp = (email, otp, secret) =>
  createHash('sha256').update(`${email}:${otp}:${secret}`).digest('hex');

const MAX_ATTEMPTS = 5;

function verifyAttempt(record, email, otp, secret, now = new Date()) {
  if (!record || now > new Date(record.expires_at)) return { ok: false, reason: 'expired_or_missing' };
  if (record.attempts >= MAX_ATTEMPTS) return { ok: false, reason: 'locked' };
  const match = hashOtp(email, otp, secret) === record.otp_hash;
  return match ? { ok: true } : { ok: false, reason: 'wrong' };
}

const SECRET = 'test-secret-jangan-dipakai-produksi';
const EMAIL = 'uji@example.com';
const OTP = '482913';

test('OTP benar diterima', () => {
  const rec = { otp_hash: hashOtp(EMAIL, OTP, SECRET), expires_at: new Date(Date.now() + 60000), attempts: 0 };
  assert.deepEqual(verifyAttempt(rec, EMAIL, OTP, SECRET), { ok: true });
});

test('OTP salah ditolak', () => {
  const rec = { otp_hash: hashOtp(EMAIL, OTP, SECRET), expires_at: new Date(Date.now() + 60000), attempts: 0 };
  assert.equal(verifyAttempt(rec, EMAIL, '000000', SECRET).reason, 'wrong');
});

test('OTP kedaluwarsa ditolak', () => {
  const rec = { otp_hash: hashOtp(EMAIL, OTP, SECRET), expires_at: new Date(Date.now() - 1000), attempts: 0 };
  assert.equal(verifyAttempt(rec, EMAIL, OTP, SECRET).reason, 'expired_or_missing');
});

test('terkunci setelah 5 percobaan, walau kode benar', () => {
  const rec = { otp_hash: hashOtp(EMAIL, OTP, SECRET), expires_at: new Date(Date.now() + 60000), attempts: 5 };
  assert.equal(verifyAttempt(rec, EMAIL, OTP, SECRET).reason, 'locked');
});

test('hash terikat ke email: kode untuk email lain tidak berlaku', () => {
  const rec = { otp_hash: hashOtp('lain@example.com', OTP, SECRET), expires_at: new Date(Date.now() + 60000), attempts: 0 };
  assert.equal(verifyAttempt(rec, EMAIL, OTP, SECRET).reason, 'wrong');
});

test('hash terikat ke AUTH_SECRET: secret berbeda menolak kode', () => {
  const rec = { otp_hash: hashOtp(EMAIL, OTP, SECRET), expires_at: new Date(Date.now() + 60000), attempts: 0 };
  assert.equal(verifyAttempt(rec, EMAIL, OTP, 'secret-lain').reason, 'wrong');
});
