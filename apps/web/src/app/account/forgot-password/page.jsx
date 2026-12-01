import { useState } from "react";

const inputCls =
  "w-full px-4 py-3 bg-black/40 border border-white/10 rounded-xl text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/50 transition-all";
const btnCls =
  "w-full h-12 rounded-xl text-sm font-bold text-black transition-all active:scale-[0.98] disabled:opacity-60 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400";

async function post(url, data) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
    body: JSON.stringify(data),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Terjadi kesalahan");
  return json;
}

export default function ForgotPasswordPage() {
  const [step, setStep] = useState("email"); // email | reset | done
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  const sendOtp = async (e) => {
    e?.preventDefault();
    setError(null);
    if (!email.includes("@")) return setError("Masukkan email yang valid");
    setLoading(true);
    try {
      const r = await post("/api/forgot-password/send-otp", { email });
      setInfo(r.message);
      setStep("reset");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(otp)) return setError("Kode OTP harus 6 digit");
    if (password.length < 8) return setError("Sandi baru minimal 8 karakter");
    if (password !== confirm) return setError("Konfirmasi sandi tidak sama");
    setLoading(true);
    try {
      await post("/api/forgot-password/reset", { email, otp, password });
      setStep("done");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#020617] p-4">
      <div className="w-full max-w-[440px] rounded-3xl p-8 border border-white/10 bg-[#0f172a]/60 shadow-[0_0_50px_rgba(0,0,0,0.5)]">
        <h2 className="text-2xl font-black text-white tracking-wide">Lupa Sandi</h2>

        {step === "email" && (
          <form onSubmit={sendOtp} className="space-y-5 mt-4" noValidate>
            <p className="text-sm text-slate-400">
              Masukkan email akun Anda. Kode OTP akan dikirim ke WhatsApp yang terdaftar.
            </p>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="email@perusahaan.com" className={inputCls} />
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button type="submit" disabled={loading} className={btnCls}>
              {loading ? "Mengirim..." : "KIRIM KODE OTP"}
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={resetPassword} className="space-y-4 mt-4" noValidate>
            <p className="text-sm text-slate-400">{info}</p>
            <input inputMode="numeric" maxLength={6} value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="Kode OTP 6 digit" className={inputCls + " font-mono tracking-widest"} />
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Sandi baru (min. 8 karakter)" className={inputCls} />
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
              placeholder="Ulangi sandi baru" className={inputCls} />
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button type="submit" disabled={loading} className={btnCls}>
              {loading ? "Menyimpan..." : "UBAH SANDI"}
            </button>
            <button type="button" onClick={sendOtp} disabled={loading}
              className="w-full text-sm text-slate-400 hover:text-amber-400">
              Kirim ulang kode
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="mt-4 space-y-5">
            <p className="text-sm text-emerald-400">Sandi berhasil diubah. Silakan login dengan sandi baru.</p>
            <a href="/account/signin" className={btnCls + " flex items-center justify-center"}>KE HALAMAN LOGIN</a>
          </div>
        )}

        {step !== "done" && (
          <div className="text-center pt-4 mt-6 border-t border-white/10">
            <a href="/account/signin" className="text-sm font-bold text-amber-400 hover:underline">
              Kembali ke login
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
