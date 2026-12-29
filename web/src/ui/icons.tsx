import type { ReactNode } from "react";

const icon = (children: ReactNode) => () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const PassportIcon = icon(<><rect x="5" y="3" width="14" height="18" rx="2.5" /><circle cx="12" cy="10" r="3.2" /><path d="M9 17h6" /></>);
export const BellIcon = icon(<><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 21h4" /></>);
export const HelpIcon = icon(<><path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4" /><path d="M12 18h.01" /></>);
export const CloseIcon = icon(<path d="M6 6l12 12M18 6L6 18" />);
export const TargetIcon = icon(<><circle cx="12" cy="12" r="6" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></>);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />);
export const MinusIcon = icon(<path d="M5 12h14" />);
export const ShareIcon = icon(<path d="M12 15V4M8 7.5L12 3.5l4 4M5 13v6h14v-6" />);
export const ArrowIcon = icon(<path d="M5 12h14M13 6l6 6-6 6" />);

export const TicketIcon = ({ used }: { used: boolean }) => (
  <svg viewBox="0 0 20 14" width="20" height="14" className={used ? "ticket used" : "ticket"} aria-hidden="true">
    <path d="M2 1h16a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V9a2 2 0 0 0 0-4V2a1 1 0 0 1 1-1z" />
  </svg>
);
