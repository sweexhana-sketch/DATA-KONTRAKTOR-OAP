// Tes route reset password. sql, mailer, dan csrf di-mock; tidak menyentuh database.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const sqlMock = vi.fn();
const sendMock = vi.fn();

vi.mock('@/app/api/utils/sql', () => ({ default: (...args) => sqlMock(...args) }));
vi.mock('@/app/api/auth/utils/mailer', () => ({ sendOtpEmail: (...a) => sendMock(...a) }));
vi.mock('@/app/api/utils/csrf', () => ({ verifyCsrf: () => null }));

const { POST: forgot } = await import('@/app/api/forgot-password/route');
const { POST: reset } = await import('@/app/api/reset-password/route');

const req = (body) => new Request('http://t/api', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

beforeEach(() => { sqlMock.mockReset(); sendMock.mockReset(); process.env.AUTH_SECRET = 'uji-secret'; });

describe('forgot-password', () => {
  it('balas pesan generik untuk email yang tidak terdaftar (tidak membocorkan akun)', async () => {
    sqlMock.mockResolvedValueOnce([]); // user tidak ditemukan
    const res = await forgot(req({ email: 'tidakada@x.id' }));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.message).toMatch(/Jika email terdaftar/);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('kirim OTP ke email terdaftar dengan purpose reset, dan balasan sama', async () => {
    sqlMock
      .mockResolvedValueOnce([{ id: 1, email: 'ada@x.id', name: 'Ada' }]) // user
      .mockResolvedValueOnce([{ count: '0' }]) // rate limit
      .mockResolvedValueOnce([]) // batalkan OTP lama
      .mockResolvedValueOnce([]); // insert
    const res = await forgot(req({ email: 'ada@x.id' }));
    const body = await res.json();
    expect(body.message).toMatch(/Jika email terdaftar/);
    expect(sendMock).toHaveBeenCalledTimes(1);
    const arg = sendMock.mock.calls[0][0];
    expect(arg.purpose).toBe('reset');
    expect(arg.otp).toMatch(/^[0-9]{6}$/);
  });

  it('rate limit: 3 permintaan dalam 15 menit tidak mengirim email lagi', async () => {
    sqlMock
      .mockResolvedValueOnce([{ id: 1, email: 'ada@x.id', name: 'Ada' }])
      .mockResolvedValueOnce([{ count: '3' }]);
    const res = await forgot(req({ email: 'ada@x.id' }));
    expect((await res.json()).message).toMatch(/Jika email terdaftar/);
    expect(sendMock).not.toHaveBeenCalled();
  });
});

describe('reset-password', () => {
  const OTP = '482913';
  const hashFor = async (email, otp) => {
    const { createHash } = await import('node:crypto');
    return createHash('sha256').update(`${email}:${otp}:uji-secret`).digest('hex');
  };

  it('OTP salah: 400 dan attempts naik', async () => {
    sqlMock
      .mockResolvedValueOnce([{ id: 7, otp_hash: await hashFor('ada@x.id', OTP), expires_at: new Date(Date.now() + 60000), attempts: 0 }])
      .mockResolvedValueOnce([{ attempts: 1 }]);
    const res = await reset(req({ email: 'ada@x.id', otp: '000000', newPassword: 'passwordbaru1' }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/4x tersisa/);
  });

  it('OTP benar: password disimpan (bcrypt) dan kode ditandai used', async () => {
    sqlMock
      .mockResolvedValueOnce([{ id: 7, otp_hash: await hashFor('ada@x.id', OTP), expires_at: new Date(Date.now() + 60000), attempts: 0 }])
      .mockResolvedValueOnce([{ id: 7 }]) // claim
      .mockResolvedValueOnce([]); // update password
    const res = await reset(req({ email: 'ada@x.id', otp: OTP, newPassword: 'passwordbaru1' }));
    expect(res.status).toBe(200);
    const updateCall = sqlMock.mock.calls[2];
    const storedHash = updateCall[1];
    expect(storedHash).toMatch(/^\$2[aby]\$12\$/);
  });

  it('kode yang sudah dipakai tidak bisa dipakai lagi (claim gagal)', async () => {
    sqlMock
      .mockResolvedValueOnce([{ id: 7, otp_hash: await hashFor('ada@x.id', OTP), expires_at: new Date(Date.now() + 60000), attempts: 0 }])
      .mockResolvedValueOnce([]); // claim kosong: sudah dipakai request lain
    const res = await reset(req({ email: 'ada@x.id', otp: OTP, newPassword: 'passwordbaru1' }));
    expect(res.status).toBe(400);
    expect(sqlMock).toHaveBeenCalledTimes(2); // tidak sampai update password
  });

  it('password terlalu pendek ditolak sebelum menyentuh database', async () => {
    const res = await reset(req({ email: 'ada@x.id', otp: OTP, newPassword: 'pendek' }));
    expect(res.status).toBe(400);
    expect(sqlMock).not.toHaveBeenCalled();
  });
  it('jika simpan password gagal, kode dikembalikan (used=false) dan error 500', async () => {
    sqlMock
      .mockResolvedValueOnce([{ id: 7, otp_hash: await hashFor('ada@x.id', OTP), expires_at: new Date(Date.now() + 60000), attempts: 0 }])
      .mockResolvedValueOnce([{ id: 7 }]) // claim berhasil
      .mockRejectedValueOnce(new Error('db down')) // update password gagal
      .mockResolvedValueOnce([]); // rollback used=false
    const res = await reset(req({ email: 'ada@x.id', otp: OTP, newPassword: 'passwordbaru1' }));
    expect(res.status).toBe(500);
    const rollback = sqlMock.mock.calls[3];
    expect(rollback[0].join(' ')).toMatch(/SET used = false/);
  });
});
