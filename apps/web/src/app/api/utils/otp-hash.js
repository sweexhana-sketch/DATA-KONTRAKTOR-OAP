import { createHash } from 'node:crypto';

/** Hash OTP reset dengan AUTH_SECRET, supaya kode di DB tidak bisa dibalik jadi angka 6 digit. */
export function hashOtp(email, otp) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET belum disetel');
  return createHash('sha256').update(`${email}:${otp}:${secret}`).digest('hex');
}
