/**
 * POST /api/reset-password
 * Verifikasi OTP reset password, lalu simpan password baru (bcrypt).
 */
import sql from '@/app/api/utils/sql';
import { hash } from 'bcryptjs';
import { verifyCsrf } from '@/app/api/utils/csrf';
import { sanitizeEmail } from '@/app/api/utils/sanitize';
import { hashOtp } from '@/app/api/utils/otp-hash';
import { timingSafeEqual } from 'node:crypto';

const MAX_ATTEMPTS = 5;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;
const BAD_OTP = 'Kode OTP salah atau sudah kedaluwarsa.';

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
    const otp = typeof body?.otp === 'string' ? body.otp.trim() : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (!email || !otp || !newPassword) {
      return Response.json({ error: 'Email, kode OTP, dan password baru wajib diisi' }, { status: 400 });
    }
    if (!/^[0-9]{6}$/.test(otp)) {
      return Response.json({ error: BAD_OTP }, { status: 400 });
    }
    if (newPassword.length < MIN_PASSWORD || newPassword.length > MAX_PASSWORD) {
      return Response.json({ error: `Password harus ${MIN_PASSWORD}-${MAX_PASSWORD} karakter` }, { status: 400 });
    }

    const rows = await sql`
      SELECT id, otp_hash, expires_at, attempts FROM password_reset_otps
      WHERE email = ${email} AND used = false
      ORDER BY created_at DESC LIMIT 1
    `;
    const record = rows[0];
    if (!record || new Date() > new Date(record.expires_at)) {
      return Response.json({ error: BAD_OTP }, { status: 400 });
    }
    if (record.attempts >= MAX_ATTEMPTS) {
      await sql`UPDATE password_reset_otps SET used = true WHERE id = ${record.id}`;
      return Response.json({ error: 'Terlalu banyak percobaan. Minta kode baru.' }, { status: 429 });
    }

    const expected = Buffer.from(record.otp_hash, 'hex');
    const actual = Buffer.from(hashOtp(email, otp), 'hex');
    const match = expected.length === actual.length && timingSafeEqual(expected, actual);

    if (!match) {
      const updated = await sql`
        UPDATE password_reset_otps
        SET attempts = attempts + 1,
            used = CASE WHEN attempts + 1 >= ${MAX_ATTEMPTS} THEN true ELSE used END
        WHERE id = ${record.id}
        RETURNING attempts
      `;
      const left = Math.max(0, MAX_ATTEMPTS - (updated[0]?.attempts ?? MAX_ATTEMPTS));
      return Response.json({ error: `${BAD_OTP} (${left}x tersisa)` }, { status: 400 });
    }

    // Tandai dipakai dulu dengan kondisi used=false, supaya kode tidak bisa dipakai dua kali
    const claimed = await sql`
      UPDATE password_reset_otps SET used = true
      WHERE id = ${record.id} AND used = false
      RETURNING id
    `;
    if (claimed.length === 0) {
      return Response.json({ error: BAD_OTP }, { status: 400 });
    }

    // Jika simpan password gagal, kembalikan kode supaya user bisa mencoba lagi (tidak hangus sia-sia)
    try {
      const passwordHash = await hash(newPassword, 12);
      await sql`UPDATE auth_users SET password = ${passwordHash} WHERE email ILIKE ${email}`;
    } catch (saveErr) {
      await sql`UPDATE password_reset_otps SET used = false WHERE id = ${record.id}`;
      throw saveErr;
    }

    return Response.json({ ok: true, message: 'Password berhasil diubah. Silakan login dengan password baru.' });
  } catch (error) {
    console.error('[reset-password] Error:', error);
    return Response.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
