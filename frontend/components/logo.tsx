/**
 * The brand mark: a slanted T whose stem is also the left leg of the A. The same drawing
 * is in public/logo.svg, src/app/icon.svg (browser tab) and src/app/apple-icon.png (phone
 * home screen): change them together.
 */
export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="logo-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0f3d39" />
          <stop offset="1" stopColor="#041514" />
        </linearGradient>
        <linearGradient id="logo-a" gradientUnits="userSpaceOnUse" x1="26" y1="44" x2="56" y2="30">
          <stop offset="0" stopColor="#2dd4bf" />
          <stop offset="1" stopColor="#bef264" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#logo-tile)" />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="15.3" fill="none" stroke="#2dd4bf" strokeOpacity="0.35" strokeWidth="1.5" />
      <path d="M11.5 15H38.5L34.9 23H30.15L18 50H9L21.15 23H7.9Z" fill="#ffffff" stroke="#ffffff" strokeLinejoin="round" />
      <path d="M41.5 15L57.25 50H48.25L45.1 43H24.4L27.55 36H41.95L37 25Z" fill="url(#logo-a)" stroke="url(#logo-a)" strokeLinejoin="round" />
    </svg>
  );
}
