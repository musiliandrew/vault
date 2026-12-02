export function LogoMark({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Outer vault chamber frame */}
      <rect
        x="1.5"
        y="1.5"
        width="21"
        height="21"
        rx="5"
        fill="#FFFFFF"
        stroke="#DDE2EB"
        strokeWidth="1.5"
      />
      {/* Inner geometric vault recess */}
      <rect
        x="4.75"
        y="4.75"
        width="14.5"
        height="14.5"
        rx="2.75"
        stroke="#4F46E5"
        strokeOpacity="0.28"
        strokeWidth="1.2"
      />
      {/* Distinctive geometric dot (top-left terminal/vault pin) */}
      <rect x="7" y="7" width="3.2" height="3.2" rx="0.8" fill="#4F46E5" />
      {/* Vault precision V-latch / terminal cursor geometry */}
      <path
        d="M8 12.75L11.25 16.5L16.5 8.75"
        stroke="#0D1321"
        strokeWidth="1.85"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

export function Logo({
  size = 18,
  showMark = true,
  markOnly = false,
}: {
  size?: number;
  showMark?: boolean;
  markOnly?: boolean;
}) {
  const dotSize = Math.max(4, Math.round(size * 0.27));
  const markSize = Math.round(size * 1.22);

  if (markOnly) {
    return (
      <span className="inline-flex items-center" aria-label=".vault">
        <LogoMark size={markSize} />
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-2 font-mono font-semibold tracking-tight text-ink select-none"
      style={{ fontSize: size, lineHeight: 1 }}
      aria-label=".vault"
    >
      {showMark && <LogoMark size={markSize} />}
      <span className="inline-flex items-baseline">
        <span
          aria-hidden="true"
          className="mr-[2px] inline-block rounded-[1.5px] bg-accent shadow-[0_0_8px_rgba(79,70,229,0.28)]"
          style={{ width: dotSize, height: dotSize }}
        />
        <span aria-hidden="true">vault</span>
      </span>
    </span>
  );
}
