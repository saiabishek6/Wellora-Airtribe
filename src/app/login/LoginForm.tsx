"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/app";
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabaseBrowser().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) return setError(error.message);
    setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabaseBrowser().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) return setError("That code didn't work. Check the latest email, or send a new code.");
    router.replace(next.startsWith("/app") ? next : "/app");
    router.refresh();
  }

  return step === "email" ? (
    <form onSubmit={sendCode} className="mt-8 space-y-4">
      <label className="block">
        <span className="text-sm font-medium text-ink">Email</span>
        <input
          type="email" required autoComplete="email" inputMode="email" value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5 block h-12 w-full rounded-xl border border-line bg-white px-4 text-base text-ink placeholder:text-muted"
          placeholder="you@example.com"
        />
      </label>
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
      <Button type="submit" disabled={busy} className="w-full">{busy ? "Sending code…" : "Send code"}</Button>
    </form>
  ) : (
    <form onSubmit={verify} className="mt-8 space-y-4">
      <p className="text-sm text-ink">Code sent to <strong className="font-medium">{email}</strong>.</p>
      <label className="block">
        <span className="text-sm font-medium text-ink">6-digit code</span>
        <input
          required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} autoFocus
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="num mt-1.5 block h-14 w-full rounded-xl border border-line bg-white px-4 text-center text-2xl tracking-[0.5em] text-sage"
        />
      </label>
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
      <Button type="submit" disabled={busy || code.length !== 6} className="w-full">{busy ? "Checking…" : "Sign in"}</Button>
      <Button type="button" variant="quiet" className="w-full" onClick={() => { setStep("email"); setCode(""); setError(null); }}>
        Use a different email
      </Button>
    </form>
  );
}
