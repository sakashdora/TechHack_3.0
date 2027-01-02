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

/** Bottom floating glass prism dock for phones. Styles hide it from 768px up, where the header handles navigation. */
export function MobileDock({ home, tracks, register, status, menuOpen, menuControls, onMenu }: MobileDockProps) {
  return (
    <nav className="dock no-print" aria-label="Quick navigation">
      <DockTab link={home} label="Home" icon={House} />
      <DockTab link={tracks} label="Tracks" icon={Layers} />
      <a
        href={register.href}
        className="dock-register"
        aria-label="Register your team"
        aria-current={register.active ? 'page' : undefined}
        onClick={register.onClick}
      >
        <Plus aria-hidden="true" />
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
