import Link from "next/link";

// A large, easy-to-tap button for the home screen.
export function BigLink({ href, title, hint }: { href: string; title: string; hint: string }) {
  return (
    <Link
      href={href}
      className="block rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 active:bg-stone-100"
    >
      <span className="block text-xl font-bold">{title}</span>
      <span className="mt-1 block text-stone-500">{hint}</span>
    </Link>
  );
}
