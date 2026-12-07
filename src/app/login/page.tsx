"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Sign in with email and password. First time: the person picks a password.
// Access still depends on the staff list: only emails the owner added see a restaurant.
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstTime, setFirstTime] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    let supabase;
    try {
      supabase = createClient();
    } catch (err) {
      setBusy(false);
      return setError(`האפליקציה לא מחוברת למסד הנתונים. (${err instanceof Error ? err.message : String(err)})`);
    }
    const credentials = { email: email.trim(), password };
    if (firstTime) {
      const { data, error } = await supabase.auth.signUp(credentials);
      setBusy(false);
      if (error) return setError(error.message.includes("already") ? "כבר יש חשבון למייל הזה. היכנסו עם הסיסמה." : `לא הצלחנו ליצור חשבון. (${error.message})`);
      if (!data.session) return setNotice("החשבון נוצר. אם נשלח אליכם מייל אישור, אשרו אותו ואז היכנסו.");
    } else {
      const { error } = await supabase.auth.signInWithPassword(credentials);
      setBusy(false);
      if (error) return setError(error.message.includes("Invalid login") ? "המייל או הסיסמה לא נכונים." : `לא הצלחנו להיכנס. (${error.message})`);
    }
    router.replace("/");
    router.refresh();
  }

  const input = "w-full rounded-xl bg-white p-4 text-lg ring-1 ring-stone-300 focus:outline-none focus:ring-2 focus:ring-red-700";

  return (
    <div className="space-y-5 pt-8">
      <h1 className="text-3xl font-bold">{firstTime ? "כניסה ראשונה" : "כניסה"}</h1>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-stone-600" htmlFor="email">מייל</label>
        <input id="email" type="email" dir="ltr" required autoComplete="email" value={email}
          onChange={(e) => setEmail(e.target.value)} className={input} />
        <label className="block text-stone-600" htmlFor="password">{firstTime ? "בחרו סיסמה (לפחות 6 תווים)" : "סיסמה"}</label>
        <input id="password" type="password" dir="ltr" required minLength={6}
          autoComplete={firstTime ? "new-password" : "current-password"} value={password}
          onChange={(e) => setPassword(e.target.value)} className={input} />
        <button disabled={busy} className="w-full rounded-xl bg-red-700 p-4 text-lg font-bold text-white disabled:opacity-50">
          {busy ? "רגע…" : firstTime ? "יצירת חשבון וכניסה" : "כניסה"}
        </button>
      </form>
      <button type="button" onClick={() => { setFirstTime(!firstTime); setError(""); setNotice(""); }}
        className="w-full p-2 text-stone-600 underline">
        {firstTime ? "כבר יש לי סיסמה" : "פעם ראשונה כאן? בחירת סיסמה"}
      </button>
      {error && <p className="rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}
      {notice && <p className="rounded-xl bg-amber-50 p-3 text-amber-900">{notice}</p>}
      <p dir="ltr" className="pt-6 text-center text-xs text-stone-400">
        db: {process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host : "not set"}
      </p>
    </div>
  );
}
