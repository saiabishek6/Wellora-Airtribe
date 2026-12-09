import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "quiet";
const styles: Record<Variant, string> = {
  primary: "bg-sage text-cream hover:bg-sage-deep disabled:bg-sage/50",
  secondary: "bg-neutral text-sage hover:bg-mist disabled:opacity-60",
  quiet: "text-sage underline-offset-4 hover:underline disabled:opacity-60",
};

export function Button({ variant = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...p}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
    />
  );
}
