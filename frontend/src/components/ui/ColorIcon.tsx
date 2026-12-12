import type { ReactNode } from 'react';

const INK = '#1e293b';

/** Flat two-tone illustrations: a soft fill for the body, a dark outline, one saturated accent. */
const ART = {
  dashboard: (
    <>
      <rect x="3" y="3" width="8" height="10" fill="#93b4ff" />
      <rect x="13" y="3" width="8" height="6" fill="#fbbf24" />
      <rect x="3" y="15" width="8" height="6" fill="#6ee7b7" />
      <rect x="13" y="11" width="8" height="10" fill="#c7d2fe" />
    </>
  ),
  playground: (
    <>
      <path d="M9 3h6M10 3v6l-6 10.5A1 1 0 0 0 5 21h14a1 1 0 0 0 .9-1.500L14 9V3" fill="#eef2ff" />
      <path d="M7.500 15h9L20 20.500H4Z" fill="#34d399" />
      <circle cx="11" cy="17.500" r="1" fill="#fff" stroke="none" />
    </>
  ),
  activity: (
    <>
      <rect x="3" y="4" width="18" height="16" fill="#eef2ff" />
      <path d="M5 13h3l2.500-5 3.500 9 2-4h3" fill="none" stroke="#e11d48" strokeWidth="1.8" />
    </>
  ),
  risk: (
    <>
      <path d="M12 3 4 6v5c0 5 3.400 8.800 8 10 4.600-1.200 8-5 8-10V6Z" fill="#fde68a" />
      <path d="M12 8v5" stroke="#b45309" strokeWidth="2.200" />
      <circle cx="12" cy="16.200" r="1.200" fill="#b45309" stroke="none" />
    </>
  ),
  lock: (
    <>
      <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" />
      <rect x="5" y="11" width="14" height="10" fill="#a78bfa" />
      <circle cx="12" cy="15" r="1.600" fill="#fff" />
      <path d="M12 16.500V18" stroke="#fff" />
    </>
  ),
  docs: (
    <>
      <path d="M12 6C10 4.500 7 4.500 3 5v14c4-.5 7-.5 9 1Z" fill="#bae6fd" />
      <path d="M12 6c2-1.500 5-1.500 9-1v14c-4-.5-7-.5-9 1Z" fill="#eef2ff" />
      <path d="M15 9h3M15 12h3M6 9h3M6 12h3" />
    </>
  ),
  billing: (
    <>
      <rect x="3" y="5" width="18" height="14" fill="#6ee7b7" />
      <path d="M3 9h18v3H3Z" fill={INK} />
      <path d="M6 16h5" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h16M4 12h16M4 17h16" />
      <circle cx="9" cy="7" r="2.500" fill="#93b4ff" />
      <circle cx="15.500" cy="12" r="2.500" fill="#fbbf24" />
      <circle cx="8" cy="17" r="2.500" fill="#f9a8d4" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="9" fill="#a7f3d0" />
      <path d="m7.500 12.500 3 3 6-6.500" fill="none" stroke="#047857" strokeWidth="2.200" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" fill="#fde68a" />
      <path d="M12 7v5l3.500 2" fill="none" stroke="#b45309" strokeWidth="2.200" />
    </>
  ),
  ban: (
    <>
      <path d="M8 3h8l5 5v8l-5 5H8l-5-5V8Z" fill="#fca5a5" />
      <path d="m8.500 8.500 7 7m0-7-7 7" stroke="#991b1b" strokeWidth="2.200" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" fill="#bfdbfe" />
      <path d="M12 11v6" stroke="#1d4ed8" strokeWidth="2.200" />
      <circle cx="12" cy="7.500" r="1.200" fill="#1d4ed8" stroke="none" />
    </>
  ),
  canary: (
    <>
      <path d="M5 12a6 6 0 0 1 10-4.500A3 3 0 0 1 19 10l2 1-2.500 1.500C18 17 15 19 11 19c-3 0-5-1-8-4l4-.5Z" fill="#fde047" />
      <path d="M8 13c1 3 5 3 6.500 0" fill="#facc15" />
      <circle cx="15.500" cy="9.500" r="1" fill={INK} stroke="none" />
      <path d="M10 19v2.500M13 19v2.500" />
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
