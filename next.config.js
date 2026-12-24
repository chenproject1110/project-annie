/**
 * exFAT returns EISDIR from readlink() on regular files instead of EINVAL.
 * Monkey-patch every readlink surface so webpack/Next.js treat the error as
 * "not a symlink" (EINVAL) rather than crashing.
 */
;(function patchExfatReadlink() {
  const fs = require('fs');

  const wrap = (orig) =>
    function (...args) {
      const cb = args[args.length - 1];
      if (typeof cb === 'function') {
        args[args.length - 1] = (err, val) => {
          if (err && err.code === 'EISDIR') { err.code = 'EINVAL'; err.errno = -4071; }
          cb(err, val);
        };
        return orig.apply(this, args);
      }
      return orig.apply(this, args);
    };

  const wrapSync = (orig) =>
    function (...args) {
      try { return orig.apply(this, args); }
      catch (err) {
        if (err && err.code === 'EISDIR') { err.code = 'EINVAL'; err.errno = -4071; }
        throw err;
      }
    };

  fs.readlink = wrap(fs.readlink);
  fs.readlinkSync = wrapSync(fs.readlinkSync);
  if (fs.promises) {
    const origP = fs.promises.readlink;
    fs.promises.readlink = async function (...args) {
      try { return await origP.apply(this, args); }
      catch (err) {
        if (err && err.code === 'EISDIR') { err.code = 'EINVAL'; err.errno = -4071; }
        throw err;
      }
    };
  }

  try {
    const gfs = require('graceful-fs');
    gfs.readlink = wrap(gfs.readlink);
    gfs.readlinkSync = wrapSync(gfs.readlinkSync);
    if (typeof gfs.gracefulify === 'function') gfs.gracefulify(fs);
  } catch (_) {}
})();

/** @type {import('next').NextConfig} */
const nextConfig = {
  // `npm run fast` builds next to the dev server instead of on top of it.
  distDir: process.env.ANNIE_DIST || '.next',
  // The sizes lib/pic.ts asks for.
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 's4.anilist.co', pathname: '/file/anilistcdn/**' }],
    imageSizes: [256, 384, 460],
    deviceSizes: [640],
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },
  experimental: {
    // Keep visited routes warm in the client router cache so back/forward and
    // re-taps feel instant instead of refetching every time.
    staleTimes: {
      dynamic: 300,
      static: 1800,
    },
  },
  webpack: (config) => {
    config.resolve.symlinks = false;
    return config;
  },
}

module.exports = nextConfig
