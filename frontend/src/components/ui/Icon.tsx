const PATHS = {
  dashboard: 'M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z',
  playground: 'M8 5v14l11-7L8 5Z',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  risk: 'M12 3 4 6v5c0 5 3.4 9.2 8 10 4.6-.8 8-5 8-10V6l-8-3Zm0 5v4m0 3.5h.01',
  billing: 'M3 7h18v10H3V7Zm0 3h18M7 14h3',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7-3 2 1-2 3-2-.5a7 7 0 0 1-2 1.2L14.5 19h-3l-.5-2.3a7 7 0 0 1-2-1.2L7 16l-2-3 2-1a7 7 0 0 1 0-2L5 9l2-3 2 .5a7 7 0 0 1 2-1.2L11.5 3h3l.5 2.3a7 7 0 0 1 2 1.2L19 6l2 3-2 1a7 7 0 0 1 0 2Z',
  docs: 'M6 3h9l4 4v14H6V3Zm8 0v5h5M9 12h7M9 16h7',
  check: 'M5 12.5 10 17l9-10',
  ban: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM5.7 5.7l12.6 12.6',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2',
  lock: 'M6 11h12v10H6V11Zm2.5 0V7.5a3.5 3.5 0 0 1 7 0V11',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v5m0-8.5h.01',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({ name, className = 'h-5 w-5' }: { name: IconName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
