/**
 * POST /api/forgot-password
 * Kirim kode OTP 6 digit ke email akun untuk reset password.
 * Selalu membalas pesan yang sama, supaya tidak membocorkan email mana yang terdaftar.
 */
import sql from '@/app/api/utils/sql';
import { sendOtpEmail } from '@/app/api/auth/utils/mailer';
import { verifyCsrf } from '@/app/api/utils/csrf';
import { sanitizeEmail } from '@/app/api/utils/sanitize';
import { randomInt } from 'node:crypto';
import { hashOtp } from '@/app/api/utils/otp-hash';

const GENERIC_OK = 'Jika email terdaftar, kode OTP reset password telah dikirim.';
const MAX_REQUESTS_PER_15_MIN = 3;
const OTP_TTL_MS = 10 * 60 * 1000;

export async function POST(request, context, c) {
  try {
    const csrfError = verifyCsrf(request, c);
    if (csrfError) return csrfError;

    let body;
    if (c) {
      body = await c.req.json();
    } else {
      body = await request.json();
    }

    const email = sanitizeEmail(body?.email);
    if (!email) {
      return Response.json({ ok: true, message: GENERIC_OK });
    }

    const users = await sql`SELECT id, email, name FROM auth_users WHERE email ILIKE ${email}`;
    const user = users[0];
    if (!user) {
      return Response.json({ ok: true, message: GENERIC_OK });
    }

    const recent = await sql`
      SELECT COUNT(*) AS count FROM password_reset_otps
      WHERE email = ${email} AND created_at > NOW() - INTERVAL '15 minutes'
    `;
    if (parseInt(recent[0].count, 10) >= MAX_REQUESTS_PER_15_MIN) {
      return Response.json({ ok: true, message: GENERIC_OK });
    }

    // Batalkan kode lama yang belum dipakai, supaya hanya kode terbaru yang berlaku
    await sql`UPDATE password_reset_otps SET used = true WHERE email = ${email} AND used = false`;

    const otp = String(randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);
    await sql`
      INSERT INTO password_reset_otps (email, otp_hash, expires_at)
      VALUES (${email}, ${hashOtp(email, otp)}, ${expiresAt})
    `;

    try {
      await sendOtpEmail({ to: user.email, otp, name: user.name, purpose: 'reset' });
    } catch (mailErr) {
      console.error('[forgot-password] Gagal kirim email:', mailErr.message);
    }

    return Response.json({ ok: true, message: GENERIC_OK });
  } catch (error) {
    console.error('[forgot-password] Error:', error);
    return Response.json({ error: 'Terjadi kesalahan pada sistem. Silakan coba lagi.' }, { status: 500 });
  }
}
