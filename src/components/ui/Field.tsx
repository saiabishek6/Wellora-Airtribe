import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

const control = "mt-1.5 block h-12 w-full rounded-xl border border-line bg-white px-4 text-base text-ink placeholder:text-muted disabled:opacity-60";

export function Field({ label, hint, suffix, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; suffix?: string }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">{label}</span>
      <span className="relative block">
        <input {...p} className={`${control} ${suffix ? "pr-14" : ""} ${p.className ?? ""}`} />
        {suffix && <span aria-hidden className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 pt-0.5 text-sm text-muted">{suffix}</span>}
      </span>
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Select({ label, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">{label}</span>
      <span className="relative block">
        <select {...p} className={`${control} appearance-none pr-10`}>{children}</select>
        <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 right-3.5 size-[18px] -translate-y-1/2 pt-0.5" fill="none" stroke="#1F4D3A" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>
      </span>
    </label>
  );
}

/** Large tappable choice that reads as a checkbox or radio to assistive tech. */
export function Choice({ type = "checkbox", label, detail, checked, onChange, name, swatch }: {
  type?: "checkbox" | "radio"; label: string; detail?: string; checked: boolean; onChange: (v: boolean) => void; name?: string; swatch?: string;
}) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3.5 transition-colors ${checked ? "border-sage bg-mist" : "border-line bg-white hover:border-moss"}`}>
      <input type={type} name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className={`mt-0.5 grid size-5 shrink-0 place-items-center border-2 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold ${type === "radio" ? "rounded-full" : "rounded-md"} ${checked ? "border-sage bg-sage" : "border-[#B9AF9C] bg-white"}`}>
        {checked && (type === "radio" ? <span className="size-2 rounded-full bg-cream" /> : (
          <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="#F7F3EC" strokeWidth="2.2"><path d="M2.5 6.5l2.2 2.2L9.5 3.5" /></svg>
        ))}
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-2 text-sm font-medium text-ink">
          {swatch && <span aria-hidden className="size-2.5 rounded-full" style={{ background: swatch }} />}
          {label}
        </span>
        {detail && <span className="mt-0.5 block text-xs text-muted">{detail}</span>}
      </span>
    </label>
  );
}
