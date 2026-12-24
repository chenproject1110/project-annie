/**
 * AniList's covers are PNG files of up to 700 KB. This is the same picture as a WebP, about a tenth
 * of that. Netlify makes it the first time somebody needs one, and Next does on your own PC.
 * The widths have to be in next.config.js as well.
 */
const FROM = 'https://s4.anilist.co/file/anilistcdn/';
const QUALITY = { 256: 75, 384: 75, 460: 85 };

/** 460 is all AniList has. */
export const pic = (url: string, width: keyof typeof QUALITY = 460) =>
  url.startsWith(FROM) ? `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=${QUALITY[width]}` : url;

/** Every size, for the browser to pick from. The smaller covers don't have any. */
export const sizesOf = (url: string) =>
  url.startsWith(FROM) && url.includes('/large/')
    ? ([256, 384, 460] as const).map((w) => `${pic(url, w)} ${w}w`).join(', ')
    : undefined;

/** If the small copy can't be made, AniList's own takes its place. In the page, so it's there before React. */
export const picScript = `addEventListener('error',function(e){var i=e.target;if(!i||i.tagName!=='IMG'||i.src.indexOf('/_next/image?')<0)return;var u=new URL(i.src).searchParams.get('url');i.removeAttribute('srcset');i.src=u},true);`;
