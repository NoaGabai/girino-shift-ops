"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Sign in with email: we send a 6-digit code, the person types it here.
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
    });
    setBusy(false);
    if (error) setError("לא הצלחנו לשלוח קוד. בדקו את הכתובת ונסו שוב.");
    else setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await createClient().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) setError("הקוד לא נכון או שפג תוקפו.");
    else {
      router.replace("/");
      router.refresh();
    }
  }

  const input = "w-full rounded-xl bg-white p-4 text-lg ring-1 ring-stone-300 focus:outline-none focus:ring-2 focus:ring-red-700";
  const button = "w-full rounded-xl bg-red-700 p-4 text-lg font-bold text-white disabled:opacity-50";

  return (
    <div className="space-y-5 pt-8">
      <h1 className="text-3xl font-bold">כניסה</h1>
      {step === "email" ? (
        <form onSubmit={sendCode} className="space-y-4">
          <label className="block text-stone-600" htmlFor="email">כתובת מייל</label>
          <input id="email" type="email" dir="ltr" required autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)} className={input} />
          <button disabled={busy} className={button}>{busy ? "שולחים…" : "שלחו לי קוד"}</button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4">
          <p className="text-stone-600">שלחנו קוד ל־<span dir="ltr">{email}</span>. הקלידו אותו כאן:</p>
          <input inputMode="numeric" autoComplete="one-time-code" dir="ltr" required value={code}
            onChange={(e) => setCode(e.target.value)} className={`${input} text-center tracking-widest`} />
          <button disabled={busy} className={button}>{busy ? "בודקים…" : "כניסה"}</button>
          <button type="button" onClick={() => setStep("email")} className="w-full p-2 text-stone-500">שינוי כתובת</button>
        </form>
      )}
      {error && <p className="rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}
    </div>
  );
}
