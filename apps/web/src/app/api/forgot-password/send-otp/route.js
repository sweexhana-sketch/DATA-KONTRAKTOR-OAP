/**
 * POST /api/forgot-password/send-otp
 * Lupa sandi step 1: kirim OTP ke WhatsApp yang terdaftar pada akun.
 * Respons selalu generik agar email yang terdaftar tidak bisa ditebak.
 */
import { randomInt } from 'node:crypto';
import sql from '@/app/api/utils/sql';
import { sendOtpWhatsApp } from '@/app/api/auth/utils/whatsapp';
import { verifyCsrf } from '@/app/api/utils/csrf';
import { sanitizeEmail } from '@/app/api/utils/sanitize';

const GENERIC_OK = {
  ok: true,
  message: 'Jika email terdaftar, kode OTP telah dikirim ke WhatsApp yang terhubung dengan akun.',
};

export async function POST(request, context, c) {
  try {
    const csrfError = verifyCsrf(request, c);
    if (csrfError) return csrfError;

    const body = c ? await c.req.json() : await request.json();
    const email = sanitizeEmail(body.email);
    if (!email) {
      return Response.json({ error: 'Email wajib diisi' }, { status: 400 });
    }
    const normalizedEmail = email.toLowerCase().trim();

    const recent = await sql`
      SELECT COUNT(*) as count FROM login_otps
      WHERE email = ${normalizedEmail} AND created_at > NOW() - INTERVAL '15 minutes'
    `;
    if (parseInt(recent[0].count) >= 5) {
      return Response.json({ error: 'Terlalu banyak permintaan OTP. Coba lagi nanti.' }, { status: 429 });
    }

    const users = await sql`SELECT name, phone FROM auth_users WHERE email = ${normalizedEmail}`;
    if (users.length === 0 || !users[0].phone) {
      return Response.json(GENERIC_OK);
    }

    const otp = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await sql`
      INSERT INTO login_otps (email, otp, expires_at)
      VALUES (${normalizedEmail}, ${otp}, ${expiresAt})
    `;

    try {
      await sendOtpWhatsApp({ phone: users[0].phone, otp, name: users[0].name });
    } catch (waError) {
      console.error('[forgot-password] WhatsApp error:', waError.message);
      return Response.json(
        { error: waError.message || 'Gagal mengirim OTP ke WhatsApp. Coba lagi.' },
        { status: 500 },
      );
    }

    return Response.json(GENERIC_OK);
  } catch (error) {
    console.error('[forgot-password/send-otp] Error:', error);
    return Response.json({ error: 'Terjadi kesalahan pada sistem. Silakan coba lagi.' }, { status: 500 });
  }
}
