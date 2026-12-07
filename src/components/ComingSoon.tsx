import Link from "next/link";

export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <div className="space-y-4">
      <Link href="/" className="text-stone-500">→ חזרה</Link>
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="rounded-2xl bg-white p-5 ring-1 ring-stone-200">{text}</p>
      <p className="text-sm text-stone-400">בבנייה</p>
    </div>
  );
}
