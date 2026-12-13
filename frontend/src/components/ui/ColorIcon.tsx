import type { ReactNode } from 'react';

const INK = '#17236b';

/** Flat two-tone illustrations: a soft fill for the body, a dark outline, one saturated accent. */
const ART = {
  dashboard: (
    <>
      <rect x="3" y="3" width="8" height="10" fill="#8ea6f7" />
      <rect x="13" y="3" width="8" height="6" fill="#8ea6f7" />
      <rect x="3" y="15" width="8" height="6" fill="#8ea6f7" />
      <rect x="13" y="11" width="8" height="10" fill="#b4c6ff" />
    </>
  ),
  playground: (
    <>
      <path d="M9 3h6M10 3v6l-6 10.5A1 1 0 0 0 5 21h14a1 1 0 0 0 .9-1.500L14 9V3" fill="#dbe4ff" />
      <path d="M7.500 15h9L20 20.500H4Z" fill="#8ea6f7" />
      <circle cx="11" cy="17.500" r="1" fill="#fff" stroke="none" />
    </>
  ),
  activity: (
    <>
      <rect x="3" y="4" width="18" height="16" fill="#dbe4ff" />
      <path d="M5 13h3l2.500-5 3.500 9 2-4h3" fill="none" stroke="#2640c8" strokeWidth="1.8" />
    </>
  ),
  risk: (
    <>
      <path d="M12 3 4 6v5c0 5 3.400 8.800 8 10 4.600-1.200 8-5 8-10V6Z" fill="#b4c6ff" />
      <path d="M12 8v5" stroke="#2640c8" strokeWidth="2.200" />
      <circle cx="12" cy="16.200" r="1.200" fill="#2640c8" stroke="none" />
    </>
  ),
  benchmark: (
    <>
      <path d="M12 3 4 6v5c0 5 3.400 8.800 8 10 4.600-1.200 8-5 8-10V6Z" fill="#dbe4ff" />
      <path d="M8.5 12.2 11 14.7 15.8 9.6" fill="none" stroke="#2640c8" strokeWidth="2" />
    </>
  ),
  lock: (
    <>
      <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" />
      <rect x="5" y="11" width="14" height="10" fill="#8ea6f7" />
      <circle cx="12" cy="15" r="1.600" fill="#fff" />
      <path d="M12 16.500V18" stroke="#fff" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="12" r="4.5" fill="#8ea6f7" />
      <circle cx="7.5" cy="12" r="1.3" fill="#fff" />
      <path d="M12.5 12H21M17.5 12v3M20.5 12v2.5" />
    </>
  ),
  docs: (
    <>
      <path d="M12 6C10 4.500 7 4.500 3 5v14c4-.5 7-.5 9 1Z" fill="#dbe4ff" />
      <path d="M12 6c2-1.500 5-1.500 9-1v14c-4-.5-7-.5-9 1Z" fill="#dbe4ff" />
      <path d="M15 9h3M15 12h3M6 9h3M6 12h3" />
    </>
  ),
  billing: (
    <>
      <rect x="3" y="5" width="18" height="14" fill="#8ea6f7" />
      <path d="M3 9h18v3H3Z" fill={INK} />
      <path d="M6 16h5" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h16M4 12h16M4 17h16" />
      <circle cx="9" cy="7" r="2.500" fill="#8ea6f7" />
      <circle cx="15.500" cy="12" r="2.500" fill="#8ea6f7" />
      <circle cx="8" cy="17" r="2.500" fill="#8ea6f7" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type ColorIconName = keyof typeof ART;

export default function ColorIcon({ name, className = 'h-5 w-5' }: { name: ColorIconName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ART[name]}
    </svg>
  );
}
