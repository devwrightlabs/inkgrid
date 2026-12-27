import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="rounded-3xl border border-[#E3DACA] bg-white p-5">
      <h1 className="text-xl font-bold">Page not found</h1>
      <p className="mt-2 text-sm text-[#4B4768]">That page is not part of InkGrid.</p>
      <Link to="/" className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#2B2A6B] px-4 text-sm font-extrabold text-white">Back to home</Link>
    </section>
  );
}
