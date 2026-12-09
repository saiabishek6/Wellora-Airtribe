import Link from "next/link";
import { Logo } from "@/components/Logo";

// Temporary: the public website replaces this in step 8.
export default function Home() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <Logo size={40} />
      <p className="mt-6 text-muted">Your Health, Rebalanced.</p>
      <Link href="/login" className="mt-6 inline-block text-sage underline">Sign in</Link>
    </main>
  );
}
