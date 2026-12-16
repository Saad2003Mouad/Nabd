/* Generates transparent brand assets and web/mobile icons from the approved NABD artwork. */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const sourceSplash = path.join(root, 'scripts/brand-source/splash.png');
const sourceIcon = path.join(root, 'scripts/brand-source/icon.png');
const webBrand = path.join(root, 'apps/web/public/brand');
const webApp = path.join(root, 'apps/web/src/app');
const mobileAssets = path.join(root, 'apps/mobile/assets/images');

fs.mkdirSync(webBrand, { recursive: true });
fs.mkdirSync(mobileAssets, { recursive: true });

/**
 * Removes a pure-black matte without eroding dark navy artwork.
 * Pixels at or below `low` become transparent; pixels above `high` stay opaque.
 */
async function removeBlack(input, output, { low = 9, high = 28 } = {}) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(data);
  for (let i = 0; i < out.length; i += 4) {
    const max = Math.max(out[i], out[i + 1], out[i + 2]);
    let alpha = 255;
    if (max <= low) alpha = 0;
    else if (max < high) alpha = Math.round(((max - low) / (high - low)) * 255);
    out[i + 3] = Math.min(out[i + 3], alpha);
  }
  await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .trim({ threshold: 2 })
    .toFile(output);
  return output;
}

async function roundedCard(input, output, width, height, padding, background) {
  const mark = await sharp(input).resize({ width: width - padding * 2, height: height - padding * 2, fit: 'contain' }).png().toBuffer();
  await sharp({ create: { width, height, channels: 4, background } })
    .composite([{ input: mark, gravity: 'center' }])
    .png()
    .toFile(output);
}

async function circularGlow(size, colors) {
  const svg = `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
    ${colors
      .map(
        (color, index) =>
          `<circle cx="${size * (index === 0 ? 0.3 : 0.72)}" cy="${size * (index === 0 ? 0.32 : 0.7)}" r="${size * 0.36}" fill="${color}" />`,
      )
      .join('')}
  </svg>`;
  return sharp(Buffer.from(svg)).blur(size * 0.1).png().toBuffer();
}

(async () => {
  const transparentSplash = path.join(webBrand, 'nabd-logo.png');
  const transparentIcon = path.join(webBrand, 'nabd-mark.png');
  await removeBlack(sourceSplash, transparentSplash, { low: 10, high: 30 });
  await removeBlack(sourceIcon, transparentIcon, { low: 10, high: 30 });

  // Crisp logo sizes for web and metadata.
  const logoMeta = await sharp(transparentSplash).metadata();
  if ((logoMeta.width ?? 0) > 1600) {
    await sharp(transparentSplash).resize({ width: 1600 }).png().toFile(transparentSplash + '.tmp');
    fs.renameSync(transparentSplash + '.tmp', transparentSplash);
  }

  const faviconSizes = [512, 192, 180, 64, 32, 16];
  for (const size of faviconSizes) {
    await sharp(transparentIcon)
      .resize({ width: size, height: size, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(path.join(webBrand, `nabd-mark-${size}.png`));
  }

  // Favicon and Apple icon must read well at tiny sizes: deep navy tile + mark.
  const tile = await circularGlow(512, ['#0B6FB8', '#D91F35']);
  await sharp({ create: { width: 512, height: 512, channels: 4, background: '#071A2B' } })
    .composite([
      { input: await sharp(tile).ensureAlpha().resize(512, 512).png().toBuffer(), blend: 'screen' },
      {
        input: await sharp(transparentIcon).resize(360, 360, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(),
        gravity: 'center',
      },
    ])
    .png()
    .toFile(path.join(webApp, 'icon.png'));
  await sharp(path.join(webApp, 'icon.png')).resize(180, 180).png().toFile(path.join(webApp, 'apple-icon.png'));

  // Social sharing card.
  const ogLogo = await sharp(transparentSplash).resize({ width: 760 }).png().toBuffer();
  const ogSvg = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#04121F"/><stop offset="0.55" stop-color="#082A45"/><stop offset="1" stop-color="#0C4570"/>
      </linearGradient>
      <radialGradient id="blue" cx="0.15" cy="0.1" r="0.6">
        <stop offset="0" stop-color="#1BA4F0" stop-opacity="0.42"/><stop offset="1" stop-color="#1BA4F0" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="red" cx="0.92" cy="0.8" r="0.5">
        <stop offset="0" stop-color="#FF2D45" stop-opacity="0.26"/><stop offset="1" stop-color="#FF2D45" stop-opacity="0"/>
      </radialGradient>
      <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
        <path d="M48 0H0V48" fill="none" stroke="#FFFFFF" stroke-opacity="0.055"/>
      </pattern>
    </defs>
    <rect width="1200" height="630" fill="url(#bg)"/>
    <rect width="1200" height="630" fill="url(#blue)"/>
    <rect width="1200" height="630" fill="url(#red)"/>
    <rect width="1200" height="630" fill="url(#grid)"/>
    <rect x="54" y="58" width="1092" height="514" rx="42" fill="#FFFFFF" fill-opacity="0.06" stroke="#FFFFFF" stroke-opacity="0.14"/>
    <g transform="translate(90, 120)"><rect width="1020" height="330" rx="32" fill="#F7FBFF"/></g>
    <text x="600" y="518" text-anchor="middle" fill="#DCEBFA" font-family="Segoe UI, Arial" font-size="27" letter-spacing="1">منصة الرعاية الصحية الرقمية · Digital care, one pulse</text>
    <text x="600" y="570" text-anchor="middle" fill="#7FA8C9" font-family="Segoe UI, Arial" font-size="18" letter-spacing="3">NABD · NABD-SABLE.VERCEL.APP</text>
  </svg>`;
  await sharp(Buffer.from(ogSvg))
    .composite([{ input: ogLogo, left: 220, top: 138 }])
    .png()
    .toFile(path.join(webApp, 'opengraph-image.png'));

  // Mobile app icon: brand navy tile, no black.
  const mobileTile = await circularGlow(1024, ['#0B6FB8', '#D91F35']);
  await sharp({ create: { width: 1024, height: 1024, channels: 4, background: '#071A2B' } })
    .composite([
      { input: await sharp(mobileTile).resize(1024, 1024).png().toBuffer(), blend: 'screen' },
      {
        input: await sharp(transparentIcon).resize(700, 700, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(),
        gravity: 'center',
      },
    ])
    .png()
    .toFile(path.join(mobileAssets, 'icon.png'));

  // Android adaptive foreground: transparent mark inside the 66% safe zone.
  await sharp({ create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([
      {
        input: await sharp(transparentIcon).resize(620, 620, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(),
        gravity: 'center',
      },
    ])
    .png()
    .toFile(path.join(mobileAssets, 'adaptive-icon.png'));

  // Transparent full wordmark for the mobile splash.
  await sharp(transparentSplash)
    .resize({ width: 1100, fit: 'inside' })
    .png()
    .toFile(path.join(mobileAssets, 'splash.png'));
  await sharp(transparentIcon)
    .resize({ width: 512, height: 512, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(mobileAssets, 'logo-mark.png'));

  // Light wordmark variant for dark surfaces. The red pulse dot is preserved.
  {
    const { data, info } = await sharp(transparentSplash).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const out = Buffer.from(data);
    const wordmarkStart = Math.floor(info.width * 0.45);
    for (let y = 0; y < info.height; y += 1) {
      for (let x = wordmarkStart; x < info.width; x += 1) {
        const i = (y * info.width + x) * 4;
        const [r, g, b, a] = [out[i], out[i + 1], out[i + 2], out[i + 3]];
        if (a === 0) continue;
        const isRed = r > g + 36 && r > b + 24;
        if (isRed) continue;
        out[i] = 244;
        out[i + 1] = 250;
        out[i + 2] = 255;
      }
    }
    await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(webBrand, 'nabd-logo-light.png'));
  }

  // Copy the web logo for reuse by other packages.
  fs.copyFileSync(transparentSplash, path.join(webBrand, 'nabd-logo.png'));

  for (const file of [
    transparentSplash,
    transparentIcon,
    path.join(webApp, 'icon.png'),
    path.join(webApp, 'apple-icon.png'),
    path.join(webApp, 'opengraph-image.png'),
    path.join(mobileAssets, 'icon.png'),
    path.join(mobileAssets, 'adaptive-icon.png'),
    path.join(mobileAssets, 'splash.png'),
  ]) {
    const meta = await sharp(file).metadata();
    console.log(`${path.relative(root, file)} ${meta.width}x${meta.height} ${meta.hasAlpha ? 'alpha' : 'opaque'}`);
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
