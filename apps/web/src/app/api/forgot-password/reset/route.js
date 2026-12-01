/**
 * POST /api/forgot-password/reset
 * Lupa sandi step 2: verifikasi OTP lalu ganti password.
 */
import sql from '@/app/api/utils/sql';
import { hash } from 'bcryptjs';
import { verifyCsrf } from '@/app/api/utils/csrf';
import { sanitizeEmail } from '@/app/api/utils/sanitize';

export async function POST(request, context, c) {
  try {
    const csrfError = verifyCsrf(request, c);
    if (csrfError) return csrfError;

    const body = c ? await c.req.json() : await request.json();
    const email = sanitizeEmail(body.email);
    const otp = typeof body.otp === 'string' ? body.otp.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !otp || !password) {
      return Response.json({ error: 'Data tidak lengkap' }, { status: 400 });
    }
    if (password.length < 8) {
      return Response.json({ error: 'Sandi baru minimal 8 karakter' }, { status: 400 });
    }
    const normalizedEmail = email.toLowerCase().trim();

    const otps = await sql`
      SELECT id FROM login_otps
      WHERE email = ${normalizedEmail} AND otp = ${otp} AND used = false AND expires_at > NOW()
      ORDER BY created_at DESC LIMIT 1
    `;
    if (otps.length === 0) {
      // Cegah brute force: satu kali salah menghanguskan semua kode aktif untuk email ini.
      // Pengguna harus meminta kode baru (dibatasi 5 permintaan per 15 menit di send-otp).
      await sql`UPDATE login_otps SET used = true WHERE email = ${normalizedEmail} AND used = false`;
      return Response.json({ error: 'Kode OTP salah atau sudah kadaluarsa. Silakan minta kode baru.' }, { status: 400 });
    }

    const users = await sql`SELECT id FROM auth_users WHERE email = ${normalizedEmail}`;
    if (users.length === 0) {
      return Response.json({ error: 'Kode OTP salah atau sudah kadaluarsa' }, { status: 400 });
    }

    await sql`UPDATE login_otps SET used = true WHERE id = ${otps[0].id}`;
    const hashed = await hash(password, 10);
    await sql`UPDATE auth_users SET password = ${hashed} WHERE email = ${normalizedEmail}`;

    return Response.json({ ok: true, message: 'Sandi berhasil diubah. Silakan login.' });
  } catch (error) {
    console.error('[forgot-password/reset] Error:', error);
    return Response.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}
