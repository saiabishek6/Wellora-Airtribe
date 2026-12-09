type Props = { size?: number; wordmark?: boolean; reversed?: boolean; className?: string };

/** Two leaves under a rising gold sun, with the Wellora wordmark in Sage Green. */
export function Logo({ size = 32, wordmark = true, reversed = false, className = "" }: Props) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="24" cy="9" r="6" fill="#D9A441" />
        <path d="M20 36C20 26 14 19 5 18c0 9 6 16 15 18z" fill="#6B8F5E" />
        <path d="M20 36c0-10 6-17 15-18 0 9-6 16-15 18z" fill="#8FB07F" />
      </svg>
      {wordmark && (
        <span
          className={`font-serif font-semibold tracking-tight ${reversed ? "text-cream" : "text-sage"}`}
          style={{ fontSize: size * 0.72 }}
        >
          Wellora
        </span>
      )}
    </span>
  );
}
