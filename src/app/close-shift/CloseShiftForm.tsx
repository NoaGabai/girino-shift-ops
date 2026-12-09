"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Shift = "lunch" | "dinner";

// iPhone records mp4 (AAC); Chrome and Android record webm.
function pickMime() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return "";
}

export function CloseShiftForm({
  restaurantId,
  staffId,
  defaultDate,
  defaultShift,
}: {
  restaurantId: string;
  staffId: string;
  defaultDate: string;
  defaultShift: Shift;
}) {
  const router = useRouter();
  const [date, setDate] = useState(defaultDate);
  const [shift, setShift] = useState<Shift>(defaultShift);
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<Blob | null>(null);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [pos, setPos] = useState<File | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  async function startRecording() {
    setError(null);
    const mime = pickMime();
    if (mime === null || !navigator.mediaDevices) {
      setError("הדפדפן הזה לא תומך בהקלטה. אפשר לכתוב במקום.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || mime || "audio/webm" });
        setVoice(blob);
        setVoiceUrl(URL.createObjectURL(blob));
      };
      rec.start();
      recorder.current = rec;
      setRecording(true);
      setSeconds(0);
      timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setError("אין גישה למיקרופון. צריך לאשר גישה בהגדרות הדפדפן.");
    }
  }

  function stopRecording() {
    recorder.current?.stop();
    if (timer.current) clearInterval(timer.current);
    setRecording(false);
  }

  function deleteVoice() {
    if (voiceUrl) URL.revokeObjectURL(voiceUrl);
    setVoice(null);
    setVoiceUrl(null);
  }

  async function submit() {
    setError(null);
    if (!voice && !text.trim()) {
      setError("צריך להקליט או לכתוב סיכום.");
      return;
    }
    const supabase = createClient();
    const id = crypto.randomUUID();
    const folder = `${restaurantId}/${id}`;
    try {
      let voice_path: string | null = null;
      let voice_mime: string | null = null;
      if (voice) {
        setStep("מעלה את ההקלטה…");
        const isMp4 = voice.type.includes("mp4");
        voice_path = `${folder}/voice.${isMp4 ? "m4a" : "webm"}`;
        voice_mime = isMp4 ? "audio/m4a" : "audio/webm";
        const { error: e } = await supabase.storage.from("shift-files").upload(voice_path, voice, { contentType: voice.type });
        if (e) throw new Error(e.message);
      }
      let pos_path: string | null = null;
      if (pos) {
        setStep("מעלה את קובץ הקופה…");
        const ext = pos.name.toLowerCase().endsWith(".xlsx") ? "xlsx" : "csv";
        pos_path = `${folder}/pos.${ext}`;
        const { error: e } = await supabase.storage.from("shift-files").upload(pos_path, pos);
        if (e) throw new Error(e.message);
      }
      setStep("שומר…");
      const { error: e } = await supabase.from("shifts").insert({
        id,
        restaurant_id: restaurantId,
        shift_date: date,
        shift,
        manager_id: staffId,
        summary_text: text.trim() || null,
        voice_path,
        voice_mime,
        pos_path,
      });
      if (e) throw new Error(e.message);

      setStep("הסוכנים קוראים את הסיכום… (עד דקה)");
      await fetch(`/api/shifts/${id}/process`, { method: "POST" });
      // Whatever happened, the result page shows it (and offers a retry if needed).
      router.push(`/close-shift/${id}`);
    } catch (err) {
      setStep(null);
      setError(`משהו לא עבד: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const busy = step !== null;
  const field = "w-full rounded-xl border border-stone-300 bg-white p-3 text-lg";

  return (
    <div className="space-y-5">
      <div className="flex gap-3">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} aria-label="תאריך" />
        <div className="flex shrink-0 overflow-hidden rounded-xl ring-1 ring-stone-300">
          {(["lunch", "dinner"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setShift(s)}
              className={`px-4 text-lg ${shift === s ? "bg-red-700 text-white" : "bg-white"}`}
            >
              {s === "lunch" ? "צהריים" : "ערב"}
            </button>
          ))}
        </div>
      </div>

      <section className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
        <h2 className="font-bold">1. מה היה במשמרת?</h2>
        <p className="text-sm text-stone-500">חוסרים, מנות שחזרו, בקשות של לקוחות, מחמאות, תקלות.</p>
        {!voice && !recording && (
          <button type="button" onClick={startRecording} className="w-full rounded-xl bg-red-700 p-4 text-lg font-bold text-white">
            🎤 הקלטה
          </button>
        )}
        {recording && (
          <button type="button" onClick={stopRecording} className="w-full animate-pulse rounded-xl bg-stone-900 p-4 text-lg font-bold text-white">
            ⏹ עצירה ({Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")})
          </button>
        )}
        {voiceUrl && (
          <div className="flex items-center gap-2">
            <audio src={voiceUrl} controls className="w-full" />
            <button type="button" onClick={deleteVoice} className="text-stone-500 underline">
              מחיקה
            </button>
          </div>
        )}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="או לכתוב כאן…"
          className={field}
        />
      </section>

      <section className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
        <h2 className="font-bold">2. קובץ הקופה</h2>
        <p className="text-sm text-stone-500">Excel או CSV מהקופה. אפשר גם בלי.</p>
        <input
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(e) => setPos(e.target.files?.[0] ?? null)}
          className="w-full text-base"
        />
      </section>

      {error && <p className="rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}

      <button
        type="button"
        onClick={submit}
        disabled={busy || recording}
        className="w-full rounded-2xl bg-red-700 p-4 text-xl font-bold text-white disabled:opacity-60"
      >
        {step ?? "שליחה"}
      </button>
    </div>
  );
}
