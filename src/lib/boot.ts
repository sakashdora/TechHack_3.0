/**
 * index.html keeps the home page dark until the musical intro (home/Loader.tsx) opens over it. This takes that cover away.
 * BOOT_DONE tells the space scenes that their opening can be seen now.
 */
export const BOOT_DONE = 'boot:done';
export const isBooting = () => document.documentElement.classList.contains('is-intro');

export function finishIntro() {
  document.documentElement.classList.remove('is-intro');
  delete document.documentElement.dataset.intro;
  window.dispatchEvent(new Event(BOOT_DONE));
}

const LONGEST_WAIT = 6000;

export async function liftCover() {
  if (isBooting()) {
    const giveUp = performance.now() + LONGEST_WAIT;
    while (!document.querySelector('#root main') && performance.now() < giveUp) {
      await new Promise((done) => window.setTimeout(done, 40));
    }
    // Some devices skip the intro after all.
    if (!document.querySelector('.loader')) finishIntro();
  }
  document.getElementById('boot')?.remove();
}
