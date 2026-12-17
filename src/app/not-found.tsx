import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 flex-col items-start justify-center gap-4 px-6 py-16 md:px-16">
      <h1 className="font-heading text-h3 font-bold text-midnight">Page not found</h1>
      <p className="text-slate-on-light">This page does not exist.</p>
      <Link href="/enquiries" className="font-semibold text-midnight underline underline-offset-4">
        Go to enquiries
      </Link>
    </main>
  );
}
