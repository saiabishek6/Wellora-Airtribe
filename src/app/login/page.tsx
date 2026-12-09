import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="relative hidden overflow-hidden bg-sage px-14 py-12 text-cream lg:flex lg:flex-col lg:justify-between">
        <Logo size={40} reversed />
        <div className="relative z-10 max-w-md">
          <p className="font-serif text-4xl leading-tight text-cream">Small steps. Lasting change.</p>
          <p className="mt-5 text-base text-cream/85">
            Your watch, glucose sensor and daily logs, drawn as rings, bars and curves you can read in a second.
          </p>
        </div>
        <svg aria-hidden className="pointer-events-none absolute -top-24 -right-24 w-[320px] opacity-90 xl:w-[380px]" viewBox="-64 -64 128 128">
          {[52, 37, 22].map((r, i) => (
            <circle key={r} r={r} fill="none" stroke={["#2C6450", "#D9A441", "#6B8F5E"][i]} strokeWidth={12} strokeLinecap="round"
              strokeDasharray={`${(2 * Math.PI * r * [0.78, 0.62, 0.9][i]).toFixed(1)} 999`} transform="rotate(-90)" />
          ))}
        </svg>
      </section>
      <section className="flex flex-col px-6 py-10 sm:px-10 lg:justify-center lg:px-20">
        <Logo size={34} className="lg:hidden" />
        <div className="mt-12 w-full max-w-sm lg:mt-0">
          <h1 className="text-3xl">Sign in to Wellora</h1>
          <p className="mt-2 text-muted">We&apos;ll email you a 6-digit code. New here? The same code creates your account.</p>
          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
