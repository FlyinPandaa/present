export function LogoMark({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width={compact ? 24 : 28}
      height={compact ? 24 : 28}
      viewBox="0 0 28 28"
      fill="none"
    >
      <path
        d="M6 5.5h8.25c4.25 0 7.25 2.55 7.25 6.35 0 3.82-3 6.4-7.25 6.4H10.5v4.25H6v-17Z"
        fill="currentColor"
      />
      <path
        d="M10.5 9.35v5.05h3.4c1.88 0 3.08-.96 3.08-2.53 0-1.56-1.2-2.52-3.08-2.52h-3.4Z"
        fill={compact ? "#0E7C74" : "white"}
      />
      <circle cx="21.4" cy="21.2" r="2.1" fill="currentColor" />
    </svg>
  );
}
