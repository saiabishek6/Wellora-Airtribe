/** Line icons drawn for Wellora (no emoji, no icon font). 24px grid, 1.8 stroke. */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 22): SVGProps<SVGSVGElement> => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
});

export const IconToday = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /></svg>
);
export const IconPlus = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M12 5v14M5 12h14" /></svg>
);
export const IconCoach = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M4.5 18.5V7a2.5 2.5 0 0 1 2.5-2.5h10A2.5 2.5 0 0 1 19.5 7v6a2.5 2.5 0 0 1-2.5 2.5H8z" /><path d="M8.5 11.5l2-2 2 1.5 3-3" /></svg>
);
export const IconPlan = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><rect x="4.5" y="5" width="15" height="14.5" rx="2.5" /><path d="M8 3.5v3M16 3.5v3M4.5 10h15M8.5 14h3" /></svg>
);
export const IconMe = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="12" cy="8.5" r="3.5" /><path d="M5 19.5c1.2-3.3 3.8-5 7-5s5.8 1.7 7 5" /></svg>
);
export const IconMove = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="13.5" cy="4.5" r="1.8" /><path d="M9 21l2.5-6 3 2.5V21M8 11.5l3-3.5 4 2 2 3M11.5 8l-1.5 6" /></svg>
);
export const IconNourish = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M4 12h16a8 8 0 0 1-16 0z" /><path d="M12 9c0-3 2-5 5-5-0 3-2 5-5 5zM12 9c0-2-1.3-3.5-3.5-3.5" /></svg>
);
export const IconVitals = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M3 12h4l2-4 3 9 2.5-6 1.5 3H21" /></svg>
);
export const IconRest = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" /></svg>
);
export const IconWater = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M6 4h12l-1.5 16h-9z" /><path d="M7 10h10" /></svg>
);
export const IconCamera = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.5-2h5L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" /><circle cx="12" cy="13" r="3.5" /></svg>
);
export const IconHeart = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M12 19.5S4.5 15 4.5 9.5A3.8 3.8 0 0 1 12 7.8a3.8 3.8 0 0 1 7.5 1.7c0 5.5-7.5 10-7.5 10z" /></svg>
);
export const IconDrop = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M12 3.5s6 6.5 6 10.5a6 6 0 0 1-12 0c0-4 6-10.5 6-10.5z" /></svg>
);
export const IconScale = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M9 9.5a4 4 0 0 1 6 0l-2 2" /></svg>
);
export const IconLungs = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M12 4v8M12 10l-2.5 2M12 10l2.5 2M9 7.5C6 7.5 4.5 12 4.5 16c0 2 1 3 2.5 3s3-1 3-3v-5M15 7.5c3 0 4.5 4.5 4.5 8.5 0 2-1 3-2.5 3s-3-1-3-3v-5" /></svg>
);
export const IconBell = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5zM10 20.5h4" /></svg>
);
export const IconChevron = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M9.5 6l6 6-6 6" /></svg>
);
export const IconBack = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M14.5 6l-6 6 6 6" /></svg>
);
export const IconCheck = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
export const IconWatch = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><rect x="6.5" y="6.5" width="11" height="11" rx="3" /><path d="M9 6.5l.5-3h5l.5 3M9 17.5l.5 3h5l.5-3M12 9.5V12l1.5 1" /></svg>
);
export const IconAlert = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M12 4l9 16H3z" /><path d="M12 10v4.5M12 17.5v.01" /></svg>
);
export const IconSend = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M5 12l14-7-5 15-2.5-6z" /></svg>
);
