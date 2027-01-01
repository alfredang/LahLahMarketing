const PATHS = {
  topic: "M12 3a6 6 0 0 1 4 10.5c-.8.8-1 1.5-1 2.5H9c0-1-.2-1.700-1-2.500A6 6 0 0 1 12 3zM9.500 19h5M10.500 21.500h3",
  research: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20 20M10.500 7.500v6M7.500 10.500h6",
  propose: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
  approve: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM8.500 11.800l2.500 2.500 4.500-5",
  script: "M6 3h9l4 4v14H6zM15 3v4h4M9 11h7M9 14h7M9 17h4",
  video: "M3 7h13v11H3zM16 11l5-3v9l-5-3z",
  edit: "M6 8a2.500 2.500 0 1 0 0-.1M6 16a2.500 2.500 0 1 0 0 .1M8 9.500l12 8M8 14.500l12-8",
  post: "M5 5h14v15H5zM5 9.500h14M9 3v4M15 3v4M9 14.500l2 2 4-4",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.500l4.500 4.500L19 7.500",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  out: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  plug: "M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100",
  theme: "M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900l2.100 2.100M17 17l2.100 2.100M4.900 19.100L7 17M17 7l2.100-2.100",
  screen: "M3 5h18v11H3zM9 20h6M12 16v4",
  folder: "M3 6h6l2 2h10v11H3z",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5",
  redo: "M19 12a7 7 0 1 1-2-5M17 3v4h-4",
  down: "M6 9.500l6 6 6-6",
  clock: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.500l3 2",
  eye: "M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z",
  alert: "M12 4l9 16H3zM12 10v4M12 17v.1",
  x: "M6 6l12 12M18 6L6 18",
  auto: "M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800zM18.500 16v4M16.500 18h4",
  influencer: "M9 4a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM3 20c0-4 2.700-6.500 6-6.500s6 2.500 6 6.500M17 8c1.200 1 1.200 3 0 4M19.500 6c2.300 2.200 2.300 6 0 8",
  product: "M10 3h4v4h-4zM6 9h12v12H6zM9 13h6v4H9z",
  ugc: "M8 3h8v18H8zM11 18.500h2",
  unboxing: "M4 9l8 4 8-4M4 9v8l8 4 8-4V9M12 13v8M4 9L2.500 5.500 10 3.500 12 6l2-2.500 7.500 2L20 9",
  howto: "M4 5h3v3H4zM10 6.500h10M4 10.500h3v3H4zM10 12h10M4 16h3v3H4zM10 17.500h10",
  problem: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.500v.1",
  story: "M4 5h16v14H4zM4 9h16M8 5L6.500 9M13 5l-1.500 4M18 5l-1.500 4",
  behind: "M4 10h16v10H4zM7 10V7l10-3 1 3M8 14h8M8 17h5",
  event: "M4 7h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4zM14 7v2M14 12v2M14 17v2",
  save: "M12 4v11M8 11l4 4 4-4M4 19h16",
};
export type IconName = keyof typeof PATHS;
export const Icon = ({ name, size = 16 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);
