# TechHack 2.0 photos

Put photos from TechHack 2.0 in this folder (JPG, PNG or WebP). They appear on the Lineage page (`/legacy`) automatically.
The photo wall stays hidden while this folder has no photos.

- The file name becomes the caption in the viewer: `05-opening-ceremony.jpg` shows as "Opening ceremony".
- The four first photos have their own titles and text in `src/components/LineageView.tsx` (`CHAPTERS`).
- The facts still marked [TBD] on the page are filled in at the top of that file (`PAST`).
- Resize to about 1600 px on the long side first, so the page stays fast.
- iPhone HEIC files must be converted to JPG.
