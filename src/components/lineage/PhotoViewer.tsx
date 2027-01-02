import { useEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { getSmoothScroll } from '../../lib/smoothScroll';

export interface ViewerPhoto {
  src: string;
  caption: string;
}

interface PhotoViewerProps {
  photos: ViewerPhoto[];
  /** The photo on show, or null while closed. */
  index: number | null;
  onChange: (next: number | null) => void;
  /** Focus goes back here on closing. */
  opener: RefObject<HTMLElement | null>;
}

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={d} /></svg>
);

/** Fullscreen viewer: buttons, arrow keys and swipes move between photos; Escape closes. */
export function PhotoViewer({ photos, index, onChange, opener }: PhotoViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const swipeFrom = useRef<number | null>(null);
  const open = index !== null;
  const photo = index === null ? null : photos[index];
  const step = (by: number) => onChange(((index ?? 0) + by + photos.length) % photos.length);

  useEffect(() => {
    const box = dialog.current;
    if (!box || !open) return;
    const returnTo = opener.current;
    const scroller = getSmoothScroll();
    box.showModal();
    scroller?.stop();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      box.close();
      scroller?.start();
      document.documentElement.style.overflow = '';
      returnTo?.focus({ preventScroll: true });
    };
  }, [open, opener]);

  const endSwipe = (e: PointerEvent) => {
    const from = swipeFrom.current;
    swipeFrom.current = null;
    if (from !== null && Math.abs(e.clientX - from) > 50) step(e.clientX < from ? 1 : -1);
  };

  return (
    <dialog
      ref={dialog}
      className="ln-box"
      aria-label="TechHack 2.0 photo viewer"
      data-lenis-prevent
      // The browser can close a dialog on its own (a second Escape), so the state has to follow.
      onClose={() => { if (!dialog.current?.open) onChange(null); }}
      onCancel={(e) => { e.preventDefault(); onChange(null); }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') step(1);
        if (e.key === 'ArrowLeft') step(-1);
      }}
      onPointerDown={(e) => { swipeFrom.current = e.clientX; }}
      onPointerUp={endSwipe}
    >
      {photo && (
        <>
          <header>
            <span aria-live="polite">{index! + 1} / {photos.length}</span>
            <button type="button" aria-label="Close" onClick={() => onChange(null)}><Icon d="M6 6l12 12M18 6L6 18" /></button>
          </header>
          <div className="ln-stage">
            <button type="button" aria-label="Previous photo" onClick={() => step(-1)}><Icon d="M15 5l-7 7 7 7" /></button>
            <div className="ln-mat">
              <img key={photo.src} src={photo.src} alt={`${photo.caption}, TechHack 2.0`} draggable={false} />
            </div>
            <button type="button" aria-label="Next photo" onClick={() => step(1)}><Icon d="M9 5l7 7-7 7" /></button>
          </div>
          <footer>
            {photo.caption}
            <small>Arrow keys move between photos. Escape closes.</small>
          </footer>
        </>
      )}
    </dialog>
  );
}
