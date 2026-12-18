import * as React from "react"

/**
 * Inkwell Scroll Comic — adapted for Srusti TechHack 3.0.
 *
 * Based on "Inkwell Scroll Comic": three inked panels read by scrolling, typewriter captions,
 * insets that slide in, a panel that grows into the next, a light that rises *behind* the
 * last panel's monument, and a push into a red disc that floods the screen.
 *
 * Changes from the original:
 * - Driven by the PAGE scroll (a tall track with a sticky stage) instead of a nested scroller,
 *   so it never traps the wheel or a phone swipe.
 * - Images, their focal points, the rising light and the disc are props, so the comic can be
 *   told with our own artwork and photographs. Every image may name a same-origin fallback.
 * - The frame loop only runs while the comic is on screen.
 * - The title colour, sky behind panel III and sub-line are configurable.
 * DOM + CSS only. No dependencies beyond React.
 */

export type ComicLink = { label: string; href: string }
export type ComicImage = { src: string; fallback?: string; w: number; h: number; fx?: number; fy?: number }

export type InkwellScrollComicProps = {
  /** The title inked into the first panel's sky. */
  name?: string
  /** Captions, in reading order (six of them). */
  captions?: string[]
  /** The line on the last, red screen, and the small line under it. */
  outro?: string
  outroSub?: string
  /** The one filled call to action, top right (and on the last screen). */
  cta?: ComicLink
  onCta?: (e: React.MouseEvent<HTMLAnchorElement>) => void
  walk: ComicImage
  face: ComicImage
  steps: ComicImage
  hand: { src: string; fallback?: string }
  boot: { src: string; fallback?: string }
  /** Layer that rises behind panel III (needs transparency in `steps`). Box in image fractions. */
  rising?: { src: string; x: number; y: number; s: number }
  /** The disc the camera pushes into, in `steps` image fractions (r as a fraction of width). */
  disc: { x: number; y: number; r: number }
  /** Background seen through transparent parts of panel III. */
  sky?: string
  titleColor?: string
  colors?: Partial<{ paper: string; ink: string; ochre: string; red: string; cream: string }>
  /** CSS length for the sticky offset (e.g. a fixed header). */
  topOffset?: string
  className?: string
}

const FONT_HREF = "https://fonts.googleapis.com/css2?family=IM+Fell+English:ital@0;1&family=Special+Elite&display=swap"
const SERIF = '"IM Fell English", "Iowan Old Style", Georgia, serif'
const TYPE = '"Special Elite", "Courier New", Courier, monospace'

// #region timeline
export const iscClamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const iscSpan = (p: number, a: number, b: number) => iscClamp((p - a) / (b - a))
export const iscEaseOut = (t: number) => 1 - Math.pow(1 - t, 3)
export const iscEaseInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const iscLerp = (a: number, b: number, t: number) => a + (b - a) * t
export const iscDamp = (dt: number, tau: number) => 1 - Math.exp(-dt / tau)
export const iscTyped = (len: number, t: number) => Math.round(len * iscClamp(t))

export const ISC_BEATS = {
  pullBack: [0, 0.1],
  cap: [[0, 0.05], [0.19, 0.25], [0.42, 0.47], [0.47, 0.53], [0.68, 0.73], [0.75, 0.8]],
  handIn: [0.07, 0.13],
  faceIn: [0.14, 0.2],
  aOut: [0.28, 0.38],
  faceGrow: [0.3, 0.42],
  bOut: [0.55, 0.61],
  cIn: [0.6, 0.68],
  moonRise: [0.61, 0.74],
  bootIn: [0.71, 0.77],
  push: [0.8, 0.93],
  flood: [0.88, 0.95],
  outro: [0.94, 0.995],
} as const

export function iscCover(iw: number, ih: number, fw: number, fh: number, z: number, fx: number, fy: number) {
  const s = Math.max(fw / iw, fh / ih) * z
  const w = iw * s, h = ih * s
  const x = iscClamp(fw / 2 - fx * w, fw - w, 0)
  const y = iscClamp(fh / 2 - fy * h, fh - h, 0)
  return { x, y, w, h }
}
// #endregion

const ISC_CSS = `
.isc-root { position: relative; width: 100%; font-family: var(--isc-type); background: var(--isc-paper); color: var(--isc-ink); }
.isc-root *, .isc-root *::before, .isc-root *::after { box-sizing: border-box; }
.isc-track { position: relative; width: 100%; }
.isc-stage { position: sticky; width: 100%; overflow: hidden; perspective: 1400px; }
.isc-grain { position: absolute; inset: 0; pointer-events: none; opacity: 0.5; background-image: radial-gradient(rgba(60,40,10,0.06) 1px, transparent 1px); background-size: 3px 3px; }
.isc-nav { position: absolute; left: 0; right: 0; top: 0; height: 64px; display: flex; align-items: center; justify-content: flex-end; gap: 18px; padding: 0 var(--isc-g); z-index: 60; }
.isc-ch { font-size: 12px; letter-spacing: 0.08em; opacity: 0.7; transition: color 0.5s; }
.isc-cta { display: inline-flex; align-items: center; gap: 10px; height: 38px; padding: 0 18px; border: 1.5px solid var(--isc-ink); background: var(--isc-ink); color: var(--isc-paper); font-family: var(--isc-type); font-size: 14px; text-decoration: none; border-radius: 2px; box-shadow: 3px 3px 0 rgba(11,10,9,0.25); transition: transform 0.35s cubic-bezier(.2,.8,.2,1), box-shadow 0.35s cubic-bezier(.2,.8,.2,1), background-color .4s, color .4s; }
.isc-cta:hover, .isc-cta:focus-visible { transform: translate(-1px,-1px); box-shadow: 5px 5px 0 rgba(11,10,9,0.3); }
.isc-cta:focus-visible { outline: 2px solid var(--isc-ochre); outline-offset: 3px; }
.isc-root[data-flooded="true"] .isc-cta { background: var(--isc-cream); color: var(--isc-red); border-color: var(--isc-cream); }
.isc-panel { position: absolute; left: 0; top: 0; transform-origin: 50% 0%; }
.isc-frame { position: absolute; inset: 0; overflow: hidden; background: var(--isc-ink); border: 2.5px solid var(--isc-ink); box-shadow: 0 1px 0 rgba(0,0,0,0.04), 0 18px 40px -24px rgba(40,25,5,0.35); }
.isc-cam { position: absolute; left: 0; top: 0; }
.isc-img { position: absolute; display: block; max-width: none; user-select: none; -webkit-user-drag: none; pointer-events: none; }
.isc-inset { position: absolute; left: 0; top: 0; overflow: hidden; background: var(--isc-paper); border: 2.5px solid var(--isc-ink); box-shadow: 6px 6px 0 rgba(11,10,9,0.18); z-index: 4; }
.isc-cap { position: absolute; left: 0; top: 0; z-index: 6; display: grid; margin: 0; padding: 9px 12px 10px; background: var(--isc-cream); border: 1.5px solid var(--isc-ink); color: var(--isc-ink); font-size: var(--isc-cap-fs); line-height: 1.45; box-shadow: 3px 3px 0 rgba(11,10,9,0.15); }
.isc-cap > span { grid-area: 1 / 1; }
.isc-cap .isc-ghost { visibility: hidden; }
.isc-caret { display: inline-block; width: 0.55em; height: 1em; margin-left: 1px; vertical-align: -0.12em; background: var(--isc-ink); animation: isc-blink 0.9s steps(1) infinite; }
@keyframes isc-blink { 50% { opacity: 0; } }
.isc-title { position: absolute; left: 0; top: 0; z-index: 5; margin: 0; font-family: var(--isc-serif); font-style: italic; font-weight: 400; line-height: 0.9; letter-spacing: -0.01em; color: var(--isc-title); white-space: nowrap; text-shadow: 0 2px 18px rgba(255,248,232,.6); }
.isc-title-ch { display: inline-block; }
.isc-disc { position: absolute; left: 0; top: 0; border-radius: 50%; background: var(--isc-red); z-index: 40; pointer-events: none; }
.isc-outro { position: absolute; left: 0; right: 0; z-index: 50; margin: 0; padding: 0 var(--isc-g); text-align: center; color: var(--isc-cream); }
.isc-outro-t { display: block; font-family: var(--isc-serif); font-style: italic; font-weight: 400; line-height: 1.02; letter-spacing: -0.01em; }
.isc-outro-s { display: block; margin-top: 18px; font-family: var(--isc-type); font-size: 14px; opacity: 0.8; }
.isc-outro-cta { display: inline-flex; margin-top: 26px; pointer-events: auto; }
.isc-hint { position: absolute; left: 50%; bottom: 14px; z-index: 30; transform: translateX(-50%); font-size: 12px; letter-spacing: 0.08em; opacity: 0.6; }
.isc-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
@media (prefers-reduced-motion: reduce) { .isc-caret { animation: none; } .isc-cta { transition: none; } }
`

type Box = { x: number; y: number; w: number; h: number }

function makeFallback(fallback?: string) {
  return (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget
    if (fallback && el.dataset.fb !== "1") {
      el.dataset.fb = "1"
      el.src = fallback
    }
  }
}

export function InkwellScrollComic({
  name = "Virasat",
  captions = [],
  outro = "Your chapter starts here.",
  outroSub,
  cta = { label: "Register", href: "#" },
  onCta,
  walk,
  face,
  steps,
  hand,
  boot,
  rising,
  disc: DISC,
  sky,
  titleColor,
  colors = {},
  topOffset = "0px",
  className,
}: InkwellScrollComicProps) {
  const PAPER = colors.paper ?? "#efe8da"
  const INK = colors.ink ?? "#0b0a09"
  const OCHRE = colors.ochre ?? "#a07b41"
  const RED = colors.red ?? "#711a11"
  const CREAM = colors.cream ?? "#f6ecd6"

  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const trackRef = React.useRef<HTMLDivElement | null>(null)
  const stageRef = React.useRef<HTMLDivElement | null>(null)
  const aRef = React.useRef<HTMLDivElement | null>(null)
  const bRef = React.useRef<HTMLDivElement | null>(null)
  const cRef = React.useRef<HTMLDivElement | null>(null)
  const capRefs = React.useRef<(HTMLParagraphElement | null)[]>([])
  const typedRefs = React.useRef<(HTMLSpanElement | null)[]>([])
  const discRef = React.useRef<HTMLDivElement | null>(null)
  const outroRef = React.useRef<HTMLDivElement | null>(null)
  const chRef = React.useRef<HTMLSpanElement | null>(null)
  const hintRef = React.useRef<HTMLSpanElement | null>(null)

  React.useEffect(() => {
    if (typeof document === "undefined" || document.querySelector("link[data-isc-font]")) return
    const l = document.createElement("link")
    l.rel = "stylesheet"
    l.href = FONT_HREF
    l.setAttribute("data-isc-font", "")
    document.head.appendChild(l)
  }, [])

  const capsKey = captions.join("|")

  React.useEffect(() => {
    const root = rootRef.current, track = trackRef.current, stage = stageRef.current
    const A = aRef.current, Bp = bRef.current, C = cRef.current, discEl = discRef.current, outroEl = outroRef.current
    if (!root || !track || !stage || !A || !Bp || !C || !discEl || !outroEl) return
    const still = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const q = (el: Element, s: string) => el.querySelector(s) as HTMLElement
    const aCam = q(A, ".isc-cam"), bCam = q(Bp, ".isc-cam"), cCam = q(C, ".isc-cam")
    const aImg = q(A, ".isc-img"), bImg = q(Bp, ".isc-img"), cImg = q(C, "[data-isc-steps]"), moon = C.querySelector("[data-isc-moon]") as HTMLElement | null
    const title = q(A, ".isc-title")
    const titleChars = Array.from(title.querySelectorAll(".isc-title-ch")) as HTMLElement[]
    const handEl = q(A, "[data-isc-hand]"), bootEl = q(C, "[data-isc-boot]")
    const handImg = q(handEl, "img"), bootImg = q(bootEl, "img")
    const B = ISC_BEATS
    const WALK = { w: walk.w, h: walk.h, fx: walk.fx ?? 0.5, fy: walk.fy ?? 0.6 }
    const FACE = { w: face.w, h: face.h, fx: face.fx ?? 0.5, fy: face.fy ?? 0.35 }
    const STEPS = { w: steps.w, h: steps.h, fx: steps.fx ?? 0.5, fy: steps.fy ?? 0.6 }

    let W = 0, H = 0, G = 32, portrait = false
    let wide: Box = { x: 0, y: 0, w: 0, h: 0 }, tall: Box = { x: 0, y: 0, w: 0, h: 0 }
    let insetW = 0

    const layout = () => {
      const r = stage.getBoundingClientRect()
      W = r.width
      H = r.height
      G = W < 640 ? 16 : 32
      portrait = W < H * 0.9
      root.style.setProperty("--isc-g", G + "px")
      track.style.height = H * 6.5 + "px"
      const top = 64, bottom = W < 640 ? 44 : 40
      const aw = W - G * 2, ah = H - top - bottom
      let fw = Math.min(aw, ah * 1.5), fh = fw / 1.5
      if (portrait) { fw = aw; fh = Math.min(ah, fw * 1.3) }
      wide = { x: (W - fw) / 2, y: top + (ah - fh) / 2, w: fw, h: fh }
      let tw = Math.min(aw, ah * 0.72), th = tw / 0.72
      if (portrait) { tw = aw; th = Math.min(ah, tw * 1.35) }
      tall = { x: (W - tw) / 2, y: top + (ah - th) / 2, w: tw, h: th }
      insetW = Math.max(92, Math.min(wide.w * (portrait ? 0.3 : 0.2), 230))
      root.style.setProperty("--isc-cap-fs", (W < 640 ? 12 : W < 1100 ? 13 : 14) + "px")
      for (const P of [A, C]) {
        P.style.width = wide.w + "px"
        P.style.height = wide.h + "px"
      }
      for (const [el, im] of [[handEl, handImg], [bootEl, bootImg]] as [HTMLElement, HTMLElement][]) {
        el.style.width = insetW + "px"
        el.style.height = insetW * 1.035 + "px"
        im.style.width = "100%"
        im.style.height = "100%"
        im.style.objectFit = "cover"
      }
      title.style.fontSize = "100px"
      const tw0 = title.getBoundingClientRect().width || 300
      title.style.fontSize = Math.min((wide.w * (portrait ? 0.78 : 0.5) * 100) / tw0, wide.h * 0.3) + "px"
      const ts = parseFloat(title.style.fontSize)
      title.style.transform = "translate3d(" + (wide.w * 0.05).toFixed(1) + "px," + (wide.h * 0.06 + ts * 0.08).toFixed(1) + "px,0)"
      outroEl.style.top = H * 0.3 + "px"
      const ot = q(outroEl, ".isc-outro-t")
      ot.style.fontSize = Math.min(W * (portrait ? 0.1 : 0.062), H * 0.11) + "px"
      stickTop = parseFloat(getComputedStyle(stage).top) || 0
      placeCaps()
      readTarget()
      wake()
    }

    const capPlace = () => {
      const narrowB = W < tall.w + 2 * 280 + G * 2
      return [
        { p: A, l: null, t: 0.06, r: 0.04, b: null, mw: portrait ? 0.6 : 0.36 },
        { p: A, l: portrait ? 0.08 : 0.3, t: null, r: null, b: 0.06, mw: portrait ? 0.62 : 0.34 },
        narrowB ? { p: Bp, l: 0.05, t: 0.05, r: null, b: null, mw: 0.7 } : { p: Bp, l: -0.04, t: 0.22, r: null, b: null, mw: 0.5, outside: "left" },
        narrowB ? { p: Bp, l: null, t: null, r: 0.05, b: 0.05, mw: 0.8 } : { p: Bp, l: null, t: null, r: -0.04, b: 0.16, mw: 0.62, outside: "right" },
        { p: C, l: 0.04, t: 0.06, r: null, b: null, mw: portrait ? 0.5 : 0.28 },
        { p: C, l: 0.04, t: null, r: null, b: 0.06, mw: portrait ? 0.5 : 0.3 },
      ] as { p: HTMLElement; l: number | null; t: number | null; r: number | null; b: number | null; mw: number; outside?: string }[]
    }
    const placeCaps = () => {
      const pl = capPlace()
      capRefs.current.forEach((el, i) => {
        const c = pl[i]
        if (!el || !c) return
        const pw = c.p === Bp ? tall.w : wide.w, ph = c.p === Bp ? tall.h : wide.h
        const mw = c.outside ? Math.min(300, (W - tall.w) / 2 - G - 12) : pw * c.mw
        el.style.maxWidth = Math.max(150, mw) + "px"
        el.style.width = "max-content"
        const bw = el.offsetWidth, bh = el.offsetHeight
        let x: number, y: number
        if (c.outside === "left") x = -bw - 22
        else if (c.outside === "right") x = pw + 22
        else x = c.l !== null ? c.l * pw : pw - (c.r || 0) * pw - bw
        if (c.t !== null) y = c.t * ph
        else y = ph - (c.b || 0) * ph - bh
        if (i === 0 && portrait) {
          const fs = parseFloat(title.style.fontSize) || 60
          x = pw * 0.05
          y = ph * 0.06 + fs * 0.08 + fs * 1.0 + 10
        }
        el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)"
      })
    }

    // Page-driven progress: 0 when the track's top reaches the stage top, 1 at the track's end.
    // The loop runs only while the comic is visible AND something is changing (scroll easing,
    // the opening intro). Once settled it stops; the next scroll or resize wakes it again.
    let target = 0, p = 0, t0 = 0, last = 0, raf = 0, visible = false, looping = false, started = false
    let stickTop = 0
    const readTarget = () => {
      const rect = track!.getBoundingClientRect()
      const max = rect.height - H
      target = max > 0 ? iscClamp((stickTop - rect.top) / max) : 0
    }
    function wake() {
      if (!visible || looping) return
      looping = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    function onScroll() {
      wake()
    }

    const ro = new ResizeObserver(layout)
    ro.observe(stage)
    layout()
    if (document.fonts) document.fonts.ready.then(layout)
    window.addEventListener("scroll", onScroll, { passive: true })

    const cam = (camEl: HTMLElement, img: HTMLElement, I: { w: number; h: number }, fw: number, fh: number, z: number, fx: number, fy: number) => {
      const c = iscCover(I.w, I.h, fw, fh, z, fx, fy)
      camEl.style.width = c.w + "px"
      camEl.style.height = c.h + "px"
      camEl.style.transform = "translate3d(" + c.x.toFixed(2) + "px," + c.y.toFixed(2) + "px,0)"
      img.style.width = c.w + "px"
      img.style.height = c.h + "px"
      return c
    }
    const place = (el: HTMLElement, x: number, y: number, extra = "") => {
      el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)" + extra
    }

    const frame = (now: number) => {
      if (!started) { started = true; t0 = now; last = now }
      readTarget()
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      p = still ? target : p + (target - p) * iscDamp(dt, 0.18)
      if (Math.abs(target - p) < 0.0004) p = target
      const intro = still ? 1 : iscClamp((now - t0) / 1000 / 2.2)

      const open = iscEaseOut(iscSpan(intro, 0.02, 0.4))
      const aOut = iscEaseInOut(iscSpan(p, B.aOut[0], B.aOut[1]))
      A.style.clipPath = open < 1 ? "inset(0 0 " + ((1 - open) * 100).toFixed(2) + "% 0)" : ""
      place(A, wide.x, wide.y - aOut * (wide.y + wide.h + 40), " rotateX(" + (aOut * 32).toFixed(2) + "deg)")
      A.style.visibility = aOut >= 1 ? "hidden" : "visible"
      const zA = iscLerp(1.3, 1.12, iscEaseOut(iscSpan(intro, 0.05, 0.9))) - 0.12 * iscEaseInOut(iscSpan(p, B.pullBack[0], B.pullBack[1])) + 0.06 * iscSpan(p, B.pullBack[1], B.aOut[1])
      cam(aCam, aImg, WALK, wide.w, wide.h, zA, WALK.fx, WALK.fy)
      titleChars.forEach((ch, i) => {
        const k = iscEaseOut(iscSpan(intro, 0.3 + i * 0.05, 0.6 + i * 0.05))
        ch.style.opacity = String(k)
        ch.style.transform = "translate3d(0," + ((1 - k) * 0.25).toFixed(3) + "em,0)"
      })
      const handK = iscEaseOut(iscSpan(p, B.handIn[0], B.handIn[1]))
      place(handEl, -Math.min(insetW * 0.22, wide.x - 8) - (1 - handK) * (wide.x + insetW * 1.2), wide.h * 0.5, " rotate(" + ((1 - handK) * -10 - 2).toFixed(2) + "deg)")
      handEl.style.visibility = handK > 0 ? "visible" : "hidden"

      const faceK = iscEaseOut(iscSpan(p, B.faceIn[0], B.faceIn[1]))
      const grow = iscEaseInOut(iscSpan(p, B.faceGrow[0], B.faceGrow[1]))
      const bOut = iscEaseInOut(iscSpan(p, B.bOut[0], B.bOut[1]))
      const iw = insetW * 1.05, ih = iw * 1.25
      const ix = wide.x + wide.w - iw + Math.min(iw * 0.22, W - wide.x - wide.w - 8) + (1 - faceK) * (W - wide.x - wide.w + iw * 1.2)
      const iy = wide.y + wide.h * 0.36
      const bx = iscLerp(ix, tall.x, grow), by = iscLerp(iy, tall.y, grow) - bOut * (tall.y + tall.h + 40)
      const bw = iscLerp(iw, tall.w, grow), bh = iscLerp(ih, tall.h, grow)
      Bp.style.width = bw + "px"
      Bp.style.height = bh + "px"
      place(Bp, bx, by, " rotate(" + ((1 - grow) * 3).toFixed(2) + "deg) rotateX(" + (bOut * 28).toFixed(2) + "deg)")
      Bp.style.visibility = faceK > 0 && bOut < 1 ? "visible" : "hidden"
      const zB = iscLerp(2.1, 1.0, grow) + 0.05 * iscSpan(p, B.faceGrow[1], B.bOut[0])
      cam(bCam, bImg, FACE, bw, bh, zB, iscLerp(Math.min(0.9, FACE.fx + 0.02), FACE.fx, grow), iscLerp(Math.max(0.1, FACE.fy - 0.04), FACE.fy, grow))

      const cIn = iscEaseOut(iscSpan(p, B.cIn[0], B.cIn[1]))
      const pushT = iscSpan(p, B.push[0], B.push[1])
      const push = pushT * pushT
      const aim = iscEaseInOut(pushT)
      place(C, wide.x, wide.y + (1 - cIn) * (H - wide.y + 40), " rotateX(" + ((1 - cIn) * -18).toFixed(2) + "deg)")
      C.style.visibility = cIn > 0 ? "visible" : "hidden"
      const zC = 1.0 + 1.6 * push
      const cc = cam(cCam, cImg, STEPS, wide.w, wide.h, zC, iscLerp(STEPS.fx, DISC.x, aim), iscLerp(STEPS.fy, DISC.y, aim))
      const blur = iscSpan(pushT, 0.25, 1) * 9
      cImg.style.filter = blur > 0.05 ? "blur(" + blur.toFixed(2) + "px)" : ""
      if (moon && rising) {
        moon.style.filter = cImg.style.filter
        const rise = iscEaseOut(iscSpan(p, B.moonRise[0], B.moonRise[1]))
        moon.style.width = cc.w * rising.s + "px"
        moon.style.height = cc.w * rising.s + "px"
        place(moon, cc.w * rising.x, cc.h * rising.y + (1 - rise) * cc.h * 0.62)
      }
      const bootK = iscEaseOut(iscSpan(p, B.bootIn[0], B.bootIn[1]))
      place(bootEl, wide.w - insetW + Math.min(insetW * 0.22, W - wide.x - wide.w - 8) + (1 - bootK) * (W - wide.x - wide.w + insetW * 1.3), wide.h * 0.44, " rotate(" + ((1 - bootK) * 10 + 2).toFixed(2) + "deg)")
      bootEl.style.visibility = bootK > 0 ? "visible" : "hidden"

      const flood = iscEaseInOut(iscSpan(p, B.flood[0], B.flood[1]))
      if (cIn >= 1 && p >= B.flood[0]) {
        const cx = wide.x + cc.x + DISC.x * cc.w, cy = wide.y + cc.y + DISC.y * cc.h
        const r0 = DISC.r * cc.w
        const far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy)) + 4
        const r = iscLerp(r0, far, flood)
        discEl.style.width = r * 2 + "px"
        discEl.style.height = r * 2 + "px"
        place(discEl, cx - r, cy - r)
        discEl.style.visibility = "visible"
      } else discEl.style.visibility = "hidden"
      const oi = iscEaseOut(iscSpan(p, B.outro[0], B.outro[1]))
      outroEl.style.opacity = String(oi)
      outroEl.style.transform = "translate3d(0," + ((1 - oi) * 24).toFixed(1) + "px,0)"
      outroEl.style.visibility = oi > 0 ? "visible" : "hidden"
      outroEl.style.pointerEvents = oi > 0.5 ? "auto" : "none"
      root.style.setProperty("--isc-ink-ui", flood >= 1 ? CREAM : INK)
      root.dataset.flooded = flood >= 1 ? "true" : "false"

      capRefs.current.forEach((el, i) => {
        const span = typedRefs.current[i]
        if (!el || !span) return
        const [a, b] = B.cap[i]
        let t = iscSpan(p, a, b)
        if (i === 0) t = Math.max(t, iscSpan(intro, 0.55, 1))
        if (i === 2 || i === 3) t = grow >= 1 ? t : 0
        const text = captions[i] || ""
        const n = iscTyped(text.length, t)
        if (span.dataset.n !== String(n)) {
          span.dataset.n = String(n)
          if (span.firstChild) span.firstChild.nodeValue = text.slice(0, n)
          else span.appendChild(document.createTextNode(text.slice(0, n)))
        }
        const caret = span.nextElementSibling as HTMLElement | null
        if (caret) caret.style.display = t > 0 && t < 1 ? "inline-block" : "none"
        el.style.visibility = t > 0 ? "visible" : "hidden"
      })
      if (chRef.current) {
        const ch = p < B.aOut[1] ? "I" : p < B.cIn[0] ? "II" : "III"
        if (chRef.current.dataset.ch !== ch) { chRef.current.dataset.ch = ch; chRef.current.textContent = "Ch. " + ch + " / III" }
      }
      if (hintRef.current) hintRef.current.style.opacity = String(0.6 * iscSpan(intro, 0.8, 1) * (1 - iscSpan(p, 0.01, 0.05)))
      const introDone = still || now - t0 > 2400
      if (visible && (p !== target || !introDone)) raf = requestAnimationFrame(frame)
      else looping = false
    }

    // Only animate while some of the comic is on screen.
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) wake()
      else {
        looping = false
        cancelAnimationFrame(raf)
      }
    })
    io.observe(track)

    return () => {
      visible = false
      looping = false
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener("scroll", onScroll)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capsKey, name, walk.src, face.src, steps.src])

  const cap = (i: number) => (
    <p key={i} ref={(el) => { capRefs.current[i] = el }} className="isc-cap" style={{ visibility: "hidden" }}>
      <span className="isc-sr">{captions[i]}</span>
      <span className="isc-ghost" aria-hidden="true">{captions[i]}</span>
      <span aria-hidden="true">
        <span ref={(el) => { typedRefs.current[i] = el }} />
        <i className="isc-caret" />
      </span>
    </p>
  )

  const onWalkErr = makeFallback(walk.fallback)
  const onFaceErr = makeFallback(face.fallback)
  const onStepsErr = makeFallback(steps.fallback)
  const onHandErr = makeFallback(hand.fallback)
  const onBootErr = makeFallback(boot.fallback)

  return (
    <div
      ref={rootRef}
      className={"isc-root" + (className ? " " + className : "")}
      style={{
        ["--isc-paper" as string]: PAPER,
        ["--isc-ink" as string]: INK,
        ["--isc-ochre" as string]: OCHRE,
        ["--isc-red" as string]: RED,
        ["--isc-cream" as string]: CREAM,
        ["--isc-serif" as string]: SERIF,
        ["--isc-type" as string]: TYPE,
        ["--isc-title" as string]: titleColor ?? CREAM,
        ["--isc-ink-ui" as string]: INK,
      }}
    >
      <style>{ISC_CSS}</style>
      <div ref={trackRef} className="isc-track" style={{ height: "650vh" }}>
        <div ref={stageRef} className="isc-stage" style={{ top: topOffset, height: `calc(100svh - ${topOffset})` }}>
          <div className="isc-grain" />

          <div ref={aRef} className="isc-panel" role="img" aria-label="Panel one: a painted Odisha landscape of temples, river and dam">
            <div className="isc-frame">
              <div className="isc-cam">
                <img className="isc-img" src={walk.src} onError={onWalkErr} alt="" style={{ left: 0, top: 0 }} />
              </div>
              <h2 className="isc-title" aria-label={name}>
                {Array.from(name).map((c, i) => (
                  <span key={i} className="isc-title-ch" aria-hidden="true" style={{ opacity: 0 }}>{c}</span>
                ))}
              </h2>
            </div>
            <div className="isc-inset" data-isc-hand="" style={{ visibility: "hidden" }}>
              <img className="isc-img" src={hand.src} onError={onHandErr} alt="" style={{ left: 0, top: 0 }} />
            </div>
            {cap(0)}
            {cap(1)}
          </div>

          <div ref={bRef} className="isc-panel" role="img" aria-label="Panel two: a classical dancer of Odisha" style={{ visibility: "hidden", zIndex: 8 }}>
            <div className="isc-frame" style={{ background: PAPER }}>
              <div className="isc-cam">
                <img className="isc-img" src={face.src} onError={onFaceErr} alt="" style={{ left: 0, top: 0 }} />
              </div>
            </div>
            {cap(2)}
            {cap(3)}
          </div>

          <div ref={cRef} className="isc-panel" role="img" aria-label="Panel three: the Konark Sun Temple at dawn, the sun rising behind it" style={{ visibility: "hidden", zIndex: 9 }}>
            <div className="isc-frame" style={sky ? { background: sky } : undefined}>
              <div className="isc-cam">
                {rising && <img className="isc-img" data-isc-moon="" src={rising.src} alt="" style={{ left: 0, top: 0 }} />}
                <img className="isc-img" data-isc-steps="" src={steps.src} onError={onStepsErr} alt="" style={{ left: 0, top: 0 }} />
              </div>
            </div>
            <div className="isc-inset" data-isc-boot="" style={{ visibility: "hidden" }}>
              <img className="isc-img" src={boot.src} onError={onBootErr} alt="" style={{ left: 0, top: 0 }} />
            </div>
            {cap(4)}
            {cap(5)}
          </div>

          <div ref={discRef} className="isc-disc" style={{ visibility: "hidden" }} />
          <div ref={outroRef} className="isc-outro" style={{ visibility: "hidden" }}>
            <p className="isc-outro-t">{outro}</p>
            {outroSub && <p className="isc-outro-s">{outroSub}</p>}
            <a className="isc-cta isc-outro-cta" href={cta.href} onClick={onCta}>{cta.label}</a>
          </div>

          <nav className="isc-nav" aria-label="Story progress">
            <span ref={chRef} className="isc-ch" style={{ color: "var(--isc-ink-ui)" }}>Ch. I / III</span>
            <a className="isc-cta" href={cta.href} onClick={onCta}>{cta.label}</a>
          </nav>
          <span ref={hintRef} className="isc-hint" aria-hidden="true" style={{ opacity: 0, color: "var(--isc-ink-ui)" }}>scroll to read</span>
        </div>
      </div>
    </div>
  )
}

export default InkwellScrollComic
