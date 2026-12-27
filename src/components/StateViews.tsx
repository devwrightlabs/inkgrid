import type { ReactNode } from 'react';

export function LoadingState({ label = 'Loading your puzzle…' }: { label?: string }) {
  return (
    <section className="rounded-3xl border border-[#E3DACA] bg-white p-5" role="status" aria-live="polite">
      <p className="text-sm font-semibold text-[#4B4768]">{label}</p>
      <div className="mt-3 h-3 w-3/4 animate-pulse rounded-full bg-[#EFE7DA]" />
      <div className="mt-2 h-3 w-1/2 animate-pulse rounded-full bg-[#EFE7DA]" />
    </section>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <section className="rounded-3xl border border-dashed border-[#CFC3B0] bg-[#FBF7F0] p-5">
      <h2 className="text-lg font-bold text-[#1E1B3A]">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-[#4B4768]">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </section>
  );
}

export function ErrorState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <section className="rounded-3xl border border-[#F0C9BA] bg-[#FFF6F2] p-5" role="alert">
      <h2 className="text-lg font-bold text-[#9A3412]">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-[#6B3A2A]">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </section>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <p className="rounded-2xl border border-[#C9DDCB] bg-[#EAF5EC] px-3 py-3 text-sm font-semibold text-[#1F5A34]" role="status">
      {message}
    </p>
  );
}
