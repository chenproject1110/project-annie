import type { Show } from './anilist';
import { pic } from './pic';

/**
 * AniList keeps some covers only as a 230 px thumbnail, which is a blur at the size
 * the week and the sheet show them. MyAnimeList often has the same artwork at 425 px,
 * but with the logo and air date printed over it. So: find the matching picture, line
 * the two up, and use the sharp one everywhere except where they differ.
 */

/** Comparison grid. Small enough that JPEG noise averages out, fine enough to outline a logo. */
const W = 24;
const H = 34;
const CELLS = W * H;
/** Mean colour difference, 0 to 255. The same artwork scores under 32, a different poster over 41. */
const SAME_ART = 36;

type Picture = CanvasImageSource & { width: number; height: number };

const load = async (url: string, cache?: RequestCache) => {
  const r = await fetch(url, { cache });
  if (!r.ok) throw new Error(String(r.status));
  return createImageBitmap(await r.blob());
};

function canvas(w: number, h: number) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const g = el.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  return { el, g };
}

interface Fit {
  /** Shift as a share of the picture's size. */
  x: number;
  y: number;
  scale: number;
}
const CENTRED: Fit = { x: 0, y: 0, scale: 1 };

/** Like object-fit: cover, then nudged by `fit`. */
function draw(g: CanvasRenderingContext2D, pic: Picture, w: number, h: number, fit = CENTRED) {
  const s = Math.max(w / pic.width, h / pic.height) * fit.scale;
  const [pw, ph] = [pic.width * s, pic.height * s];
  g.drawImage(pic, (w - pw) / 2 + fit.x * w, (h - ph) / 2 + fit.y * h, pw, ph);
}

const grid = canvas.bind(null, W, H);

function cells(g: CanvasRenderingContext2D, pic: Picture, fit?: Fit) {
  g.clearRect(0, 0, W, H);
  draw(g, pic, W, H, fit);
  return g.getImageData(0, 0, W, H).data;
}

/** How different each cell of the grid is. */
function compare(a: Uint8ClampedArray, b: Uint8ClampedArray) {
  const d = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const o = i * 4;
    d[i] = (Math.abs(a[o] - b[o]) + Math.abs(a[o + 1] - b[o + 1]) + Math.abs(a[o + 2] - b[o + 2])) / 3;
  }
  return d;
}
const mean = (d: Float32Array, cap = 255) => d.reduce((sum, v) => sum + Math.min(v, cap), 0) / CELLS;

/** The two scans are often cropped a little differently, enough to ghost along every edge. */
function align(g: CanvasRenderingContext2D, target: Uint8ClampedArray, pic: Picture): Fit {
  const mid = canvas(W * 4, H * 4);
  draw(mid.g, pic, W * 4, H * 4);
  let best = CENTRED;
  let score = Infinity;
  const attempt = (fit: Fit) => {
    // Capped, so a logo that's only on one of them doesn't pull the rest out of place.
    const s = mean(compare(target, cells(g, mid.el, fit)), 24);
    if (s < score) [score, best] = [s, fit];
  };
  const around = (steps: number[], unit: number) => {
    const { x, y, scale } = best;
    for (const dx of steps) for (const dy of steps) attempt({ x: x + dx * unit, y: y + dy * unit, scale });
  };
  attempt(CENTRED);
  around([-2, -1, 0, 1, 2], 0.008);
  for (const scale of [0.97, 0.985, 1.015, 1.03]) attempt({ ...best, scale });
  around([-1, 0, 1], 0.004);
  return best;
}

function neighbours(i: number) {
  const x = i % W;
  const y = Math.floor(i / W);
  const out: number[] = [];
  for (let q = Math.max(0, y - 1); q <= Math.min(H - 1, y + 1); q++) {
    for (let p = Math.max(0, x - 1); p <= Math.min(W - 1, x + 1); p++) out.push(q * W + p);
  }
  return out;
}

/** Cells covered by lettering that's only on the sharp copy. */
function lettering(d: Float32Array) {
  const off = new Set<number>();
  d.forEach((v, i) => v > 30 && off.add(i));
  // Out to its faint edges; a Set visits what's added while it's being walked.
  for (const i of off) for (const j of neighbours(i)) if (d[j] > 12) off.add(j);
  // Close the gaps between letters, or slivers of the logo stay behind.
  for (let y = 0; y < H; y++) {
    const row = [...off].filter((i) => Math.floor(i / W) === y);
    if (row.length > 2) for (let i = Math.min(...row); i <= Math.max(...row); i++) off.add(i);
  }
  return new Set([...off].flatMap(neighbours));
}

async function build(show: Show): Promise<string | null> {
  const r = await fetch(`/api/anime/${show.id}/art`);
  const urls: string[] = r.ok ? await r.json() : [];
  if (urls.length === 0) return null;

  // The copy the page already has was stored without permission to read its pixels.
  const soft = await load(show.cover, 'reload');
  const { g } = grid();
  const target = cells(g, soft);

  const thumbs = await Promise.allSettled(urls.map((u) => load(u.replace(/l\.jpg$/, 't.jpg'))));
  let match = '';
  let score = SAME_ART;
  thumbs.forEach((t, i) => {
    if (t.status !== 'fulfilled') return;
    const s = mean(compare(target, cells(g, t.value)));
    if (s < score) [score, match] = [s, urls[i]];
  });
  if (!match) return null;

  const sharp = await load(match);
  if (sharp.width <= soft.width) return null;
  const fit = align(g, target, sharp);
  const skip = lettering(compare(target, cells(g, sharp, fit)));

  const mask = grid();
  const alpha = mask.g.createImageData(W, H);
  for (let i = 0; i < CELLS; i++) alpha.data[i * 4 + 3] = skip.has(i) ? 0 : 255;
  mask.g.putImageData(alpha, 0, 0);

  const { width: w, height: h } = sharp;
  const top = canvas(w, h);
  draw(top.g, sharp, w, h, fit);
  top.g.globalCompositeOperation = 'destination-in';
  top.g.drawImage(mask.el, 0, 0, w, h); // scaled up, so the edges of the mask are soft
  const out = canvas(w, h);
  draw(out.g, soft, w, h);
  out.g.drawImage(top.el, 0, 0);

  const blob = await new Promise<Blob | null>((done) => out.el.toBlob(done, 'image/jpeg', 0.93));
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  await img.decode(); // ready to paint, so swapping it in doesn't flicker
  return url;
}

const made = new Map<number, string>();
const making = new Map<number, Promise<unknown>>();

/** The best picture there is right now. */
export const artOf = (show: Show) => made.get(show.id) ?? pic(show.cover);
/** The same one as it came, for making another picture out of it. */
export const originalOf = (show: Show) => made.get(show.id) ?? show.cover;

/** Whether an <img> is showing this show's artwork, in any size. */
export const isArtOf = ({ src }: HTMLImageElement, show: Show) =>
  [show.cover, pic(show.cover), artOf(show)].some((url) => new URL(url, location.href).href === src);

/** AniList files a cover under /large/ whenever it has one. */
export const isSoft = (show: Show) => show.cover.includes('/cover/medium/');

/** A sharper picture if one can be found, otherwise the cover as it is. */
export function sharpen(show: Show): Promise<unknown> {
  let p = making.get(show.id);
  if (!p) {
    p = build(show).then(
      (url) => {
        if (url) made.set(show.id, url);
      },
      () => {
        /* the cover will do */
      },
    );
    making.set(show.id, p);
  }
  return p;
}
