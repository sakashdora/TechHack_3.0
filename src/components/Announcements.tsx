import { useEffect, useState } from 'react';
import type { PublicAnnouncement } from '../lib/announcements';
import '../styles/announcements.css';

export function AnnouncementList({ items }: { items: PublicAnnouncement[] }) {
  return (
    <ul className="ann-list">
      {items.map((item) => (
        <li key={item.id}>
          <time dateTime={item.createdAt}>
            {new Date(item.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })}
          </time>
          <div>
            <h3>{item.title}</h3>
            <p>{item.message}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Official announcements published from the admin desk. Renders nothing until there is one. */
export function Announcements() {
  const [items, setItems] = useState<PublicAnnouncement[]>([]);
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch('/api/announcements?cdn=1', { cache: 'no-store' });
        const json = await res.json();
        if (active && res.ok && Array.isArray(json.announcements)) setItems(json.announcements);
      } catch {
        // Keep whatever is already shown.
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, []);
  if (!items.length) return null;
  return (
    <section className="ann no-print" aria-labelledby="ann-heading">
      <h2 id="ann-heading">Announcements</h2>
      <AnnouncementList items={items} />
    </section>
  );
}
