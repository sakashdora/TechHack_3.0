import { House, Layers, Menu, Plus, Ticket, type LucideIcon } from 'lucide-react';
import type { MouseEvent } from 'react';
import '../styles/mobile-dock.css';

export interface DockLink {
  href: string;
  active: boolean;
  onClick: (event: MouseEvent<HTMLAnchorElement>) => void;
}

interface MobileDockProps {
  home: DockLink;
  tracks: DockLink;
  register: DockLink;
  status: DockLink;
  menuOpen: boolean;
  menuControls?: string;
  onMenu: (event: MouseEvent<HTMLButtonElement>) => void;
}

function DockTab({ link, label, icon: Icon }: { link: DockLink; label: string; icon: LucideIcon }) {
  return (
    <a href={link.href} className="dock-tab" aria-current={link.active ? 'page' : undefined} onClick={link.onClick}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}

/** Bottom navigation for phones. Styles hide it from 768px up, where the header has the links. */
export function MobileDock({ home, tracks, register, status, menuOpen, menuControls, onMenu }: MobileDockProps) {
  return (
    <nav className="dock no-print" aria-label="Quick navigation">
      <svg className="dock-shape" viewBox="0 0 360 112" aria-hidden="true">
        <defs>
          <linearGradient id="dock-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--dark-surface)" />
            <stop offset="1" stopColor="var(--dark-secondary)" />
          </linearGradient>
        </defs>
        <path
          fill="url(#dock-fill)"
          stroke="var(--dock-line)"
          d="M28.5 36.5H112C137 36.5 138 .5 180 .5S223 36.5 248 36.5H331.5A28 28 0 0 1 359.5 64.5V83.5A28 28 0 0 1 331.5 111.5H28.5A28 28 0 0 1 .5 83.5V64.5A28 28 0 0 1 28.5 36.5Z"
        />
      </svg>
      <DockTab link={home} label="Home" icon={House} />
      <DockTab link={tracks} label="Tracks" icon={Layers} />
      <a
        href={register.href}
        className="dock-register"
        aria-label="Register your team"
        aria-current={register.active ? 'page' : undefined}
        onClick={register.onClick}
      >
        <span className="dock-plus"><Plus aria-hidden="true" /></span>
        <span className="dock-register-label" aria-hidden="true">Register</span>
      </a>
      <DockTab link={status} label="Status" icon={Ticket} />
      <button
        type="button"
        className="dock-tab"
        aria-label="Open navigation menu"
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
        aria-controls={menuControls}
        onClick={onMenu}
      >
        <Menu aria-hidden="true" />
        <span aria-hidden="true">Menu</span>
      </button>
    </nav>
  );
}
