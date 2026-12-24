import type { Show } from './anilist';
import { originalOf } from './sharpen';

/** Your year as a picture to share: the shows as folded leaves, the way ANNIE draws a week. */

export interface Poster {
  year: number;
  /** Best first. The first one is the open leaf. */
  shows: Show[];
  title: (s: Show) => string;
  /** Three numbers with what they count. */
  sums: [string, string][];
  genres: string[];
}

export const POSTER = { w: 1080, h: 1350 };
const EDGE = 64;
const GROUND = [10, 16, 19];
const LEAVES = { top: 400, height: 610, gap: 14, fold: 84, most: 7 };

async function picture(show: Show): Promise<ImageBitmap | null> {
  try {
    const src = originalOf(show);
    // The copy the page already has was stored without permission to read its pixels.
    const r = await fetch(src, src.startsWith('blob:') ? {} : { cache: 'reload' });
    return r.ok ? await createImageBitmap(await r.blob()) : null;
  } catch {
    return null;
  }
}

const rgb = (hex: string | null | undefined) =>
  [1, 3, 5].map((i) => parseInt((hex ?? '#8aa0a8').slice(i, i + 2), 16) || 0);
const mix = (a: number[], b: number[], t: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ')})`;

/** Up to `most` lines that fit, the last one cut short if there's more. */
function wrap(g: CanvasRenderingContext2D, text: string, width: number, most: number): string[] {
  const lines: string[] = [];
  let line = '';
  const words = text.split(/(?<=\s)/);
  for (const word of words) {
    if (!line || g.measureText((line + word).trimEnd()).width <= width) line += word;
    else {
      lines.push(line.trimEnd());
      line = word;
    }
  }
  lines.push(line.trimEnd());
  const cut = lines.slice(0, most);
  if (lines.length > most) cut[most - 1] += '…';
  // A single word can be too long by itself.
  return cut.map((l) => {
    let s = l;
    while (s.length > 2 && g.measureText(s).width > width) s = `${s.replace(/…$/, '').slice(0, -1)}…`;
    return s;
  });
}

export async function drawPoster({ year, shows, title, sums, genres }: Poster): Promise<Blob> {
  const found = await Promise.all(shows.slice(0, LEAVES.most).map(async (show) => ({ show, art: await picture(show) })));
  const leaves = found.filter((f): f is { show: Show; art: ImageBitmap } => !!f.art);
  if (leaves.length === 0) throw new Error('No artwork');

  const family = getComputedStyle(document.body).fontFamily;
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`;
  await Promise.all([300, 400, 600, 700].map((w) => document.fonts.load(font(w, 40), `${year} Your anime`)));

  const { w: W, h: H } = POSTER;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  const colour = rgb(leaves[0].show.color);
  const ink = '#eaf1f2';
  const mute = mix([159, 177, 184], colour, 0.15);

  const back = g.createLinearGradient(0, 0, W * 0.4, H);
  back.addColorStop(0, mix(GROUND, colour, 0.3));
  back.addColorStop(1, mix(GROUND, colour, 0.08));
  g.fillStyle = back;
  g.fillRect(0, 0, W, H);

  const write = (text: string, x: number, y: number, weight: number, size: number, fill: string, spacing = 0) => {
    g.font = font(weight, size);
    g.letterSpacing = `${spacing}px`;
    g.fillStyle = fill;
    g.fillText(text, x, y);
    const { width } = g.measureText(text);
    g.letterSpacing = '0px';
    return width;
  };

  write('My year in anime', EDGE, 120, 400, 40, mute);
  write(String(year), EDGE - 10, 344, 300, 250, ink, -11);

  /* the leaves */
  const { top, height, gap, fold } = LEAVES;
  const n = leaves.length;
  const wide = W - EDGE * 2 - (n - 1) * (fold + gap);
  let x = EDGE;
  leaves.forEach(({ show, art }, i) => {
    const w = i === 0 ? wide : fold;
    g.save();
    g.beginPath();
    g.roundRect(x, top, w, height, i === 0 ? 46 : 32);
    g.clip();
    const s = Math.max(w / art.width, height / art.height);
    g.drawImage(art, x + (w - art.width * s) / 2, top + (height - art.height * s) * 0.3, art.width * s, art.height * s);
    if (i === 0) {
      const shade = g.createLinearGradient(0, top + height * 0.5, 0, top + height);
      shade.addColorStop(0, 'rgb(8 14 17 / 0)');
      shade.addColorStop(0.75, 'rgb(8 14 17 / 0.82)');
      g.fillStyle = shade;
      g.fillRect(x, top, w, height);
      g.font = font(700, 35);
      const lines = wrap(g, title(show), w - 72, 3);
      lines.forEach((l, j) => write(l, x + 36, top + height - 40 - (lines.length - 1 - j) * 44, 700, 35, '#fff'));
    }
    g.restore();
    x += w + gap;
  });

  /* the numbers */
  let at = EDGE;
  for (const [number, unit] of sums) {
    const a = write(number, at, 1138, 300, 92, ink, -3);
    const b = write(unit, at + 3, 1180, 600, 28, mute);
    at += Math.max(a, b) + 56;
  }
  if (genres.length) write(`Mostly ${genres.join(', ').replace(/, ([^,]*)$/, ' and $1')}`, EDGE, 1276, 400, 34, ink);

  /* ANNIE's own A, bottom right */
  const name = 'ANNIE';
  g.font = font(700, 32);
  const nameWidth = g.measureText(name).width;
  write(name, W - EDGE - nameWidth, 1276, 700, 32, ink);
  g.save();
  g.translate(W - EDGE - nameWidth - 58, 1276 - 40);
  g.scale(0.5, 0.5);
  g.fillStyle = ink;
  g.fill(new Path2D('M50 10L20 90H35L50 50L65 90H80Z'));
  g.beginPath();
  g.arc(50, 70, 8, 0, Math.PI * 2);
  g.fill();
  g.restore();

  return new Promise((done, fail) =>
    canvas.toBlob((b) => (b ? done(b) : fail(new Error('No picture'))), 'image/jpeg', 0.93),
  );
}
