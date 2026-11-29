/**
 * Jalankan script ini SEKALI untuk membuat tabel password_reset_otps:
 * node apps/web/migrate-password-reset.js
 * Tabel terpisah dari login_otps supaya kode reset tidak bisa dipakai untuk login.
 */
import sql from './src/app/api/utils/sql.js';

async function migrate() {
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS password_reset_otps (
        id SERIAL PRIMARY KEY,
        email TEXT NOT NULL,
        otp_hash TEXT NOT NULL,
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        used BOOLEAN DEFAULT false,
        attempts INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_password_reset_otps_email ON password_reset_otps(email)`;
    console.log('Tabel password_reset_otps siap.');
  } catch (err) {
    console.error('Gagal:', err);
  }
}

migrate();
