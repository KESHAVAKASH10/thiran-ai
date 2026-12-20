export function ThiranLogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="tl-bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B1324" />
          <stop offset="52%" stopColor="#1D3660" />
          <stop offset="100%" stopColor="#0E4436" />
        </linearGradient>
        <linearGradient id="tl-stem" x1="18" y1="52" x2="40" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF6B4A" />
          <stop offset="52%" stopColor="#F5C451" />
          <stop offset="100%" stopColor="#C6F36C" />
        </linearGradient>
        <linearGradient id="tl-wing" x1="12" y1="22" x2="52" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#C6F36C" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#tl-bg)" />
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="14.5"
        stroke="#FFFFFF"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />
      <path d="M13 21.5L51 15L47.5 23.5L13 29Z" fill="url(#tl-wing)" />
      <path d="M26 29L35 27.5L29 51L21 48.5L26 29Z" fill="url(#tl-stem)" />
      <path d="M39 34L48.5 32.5L43 45L36 43.5L39 34Z" fill="#FF6B4A" />
      <circle cx="49" cy="28" r="3.4" fill="#C6F36C" />
    </svg>
  );
}
