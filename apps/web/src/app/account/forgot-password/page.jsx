"use client";
import { useState } from "react";

/* Reset password dua langkah: 1) minta kode ke email, 2) masukkan kode + password baru. */
export default function ForgotPasswordPage() {
  const [step, setStep] = useState("email"); // 'email' | 'reset' | 'done'
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const post = async (url, payload) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  };

  const onRequest = async (e) => {
    e.preventDefault();
    if (!email) { setError("Mohon isi email"); return; }
    setLoading(true); setError(null);
    try {
      const { ok, data } = await post("/api/forgot-password", { email });
      if (!ok) { setError(data.error || "Terjadi kesalahan"); }
      else { setMessage(data.message); setStep("reset"); }
    } catch { setError("Terjadi kesalahan. Silakan coba lagi."); }
    setLoading(false);
  };

  const onReset = async (e) => {
    e.preventDefault();
    if (!/^[0-9]{6}$/.test(otp)) { setError("Masukkan 6 digit kode"); return; }
    if (newPassword.length < 8) { setError("Password minimal 8 karakter"); return; }
    if (newPassword !== confirm) { setError("Konfirmasi password tidak cocok"); return; }
    setLoading(true); setError(null);
    try {
      const { ok, data } = await post("/api/reset-password", { email, otp, newPassword });
      if (!ok) { setError(data.error || "Terjadi kesalahan"); }
      else { setMessage(data.message); setStep("done"); }
    } catch { setError("Terjadi kesalahan. Silakan coba lagi."); }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900 px-4">
      <div className="w-full max-w-md bg-slate-800 rounded-2xl p-8 text-slate-100 shadow-xl">
        <h1 className="text-xl font-bold mb-1">Reset Password</h1>
        <p className="text-sm text-slate-400 mb-6">Sistem Pendataan Kontraktor OAP</p>

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">{error}</div>
        )}
        {message && step !== "email" && (
          <div className="mb-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-300">{message}</div>
        )}

        {step === "email" && (
          <form onSubmit={onRequest} className="space-y-4">
            <div>
              <label className="block text-sm mb-1" htmlFor="email">Email akun</label>
              <input id="email" type="email" autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-4 py-2.5" />
            </div>
            <button type="submit" disabled={loading}
              className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold py-2.5 disabled:opacity-50">
              {loading ? "Mengirim..." : "Kirim Kode ke Email"}
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={onReset} className="space-y-4">
            <div>
              <label className="block text-sm mb-1" htmlFor="otp">Kode 6 digit dari email</label>
              <input id="otp" inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-4 py-2.5 tracking-[0.5em] text-center font-mono" />
            </div>
            <div>
              <label className="block text-sm mb-1" htmlFor="newpw">Password baru</label>
              <input id="newpw" type="password" autoComplete="new-password" value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-4 py-2.5" />
            </div>
            <div>
              <label className="block text-sm mb-1" htmlFor="confirm">Ulangi password baru</label>
              <input id="confirm" type="password" autoComplete="new-password" value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-4 py-2.5" />
            </div>
            <button type="submit" disabled={loading}
              className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold py-2.5 disabled:opacity-50">
              {loading ? "Menyimpan..." : "Simpan Password Baru"}
            </button>
          </form>
        )}

        {step === "done" && (
          <a href="/account/signin" className="block text-center w-full rounded-xl bg-amber-500 text-slate-900 font-bold py-2.5">
            Kembali ke Login
          </a>
        )}

        {step !== "done" && (
          <p className="mt-6 text-center text-sm">
            <a href="/account/signin" className="text-amber-400 hover:underline">Kembali ke login</a>
          </p>
        )}
      </div>
    </div>
  );
}
