/** Pieces shared by the full footer and the compact one under the registration form. */
import { useEffect, useRef } from 'react';
import { commonsPage, licenseUrl, ODISHA_PHOTOS } from '../../lib/odishaPhotos';
import { FacebookIcon, InstagramIcon, LinkedInIcon, YouTubeIcon } from './BrandIcons';

export const academySocials = [
  { name: 'Facebook', href: 'https://www.facebook.com/srustiacademyofmanagementandtechnology', icon: FacebookIcon },
  { name: 'Instagram', href: 'https://www.instagram.com/srustiacademy/', icon: InstagramIcon },
  { name: 'YouTube', href: 'https://www.youtube.com/watch?v=PuW-ZpoarRY', icon: YouTubeIcon },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/company/srusti-academy-of-management-and-technology/', icon: LinkedInIcon },
];

export const newTab = { target: '_blank', rel: 'noopener noreferrer' };
export const NewTabNote = () => <span className="sr-only"> (opens in a new tab)</span>;

export function shortName(title: string) {
  return title.split(/\s+[—–-]\s+/)[0];
}

export function PhotoCredits({ open }: { open: boolean }) {
  const credits = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) credits.current?.scrollIntoView({ block: 'nearest' });
  }, [open]);

  return (
    <div id="photo-credits" ref={credits} className="footer-credits" hidden={!open}>
      {open && <>
        <p>Photographs of Odisha from Wikimedia Commons. Some are cropped or tinted.</p>
        <ul>
          {ODISHA_PHOTOS.map((photo) => (
            <li key={photo.file}>
              <a href={commonsPage(photo)} {...newTab}>{photo.alt}<NewTabNote /></a> by {photo.author},{' '}
              <a href={licenseUrl(photo)} {...newTab}>{photo.license}<NewTabNote /></a>
            </li>
          ))}
        </ul>
      </>}
    </div>
  );
}
