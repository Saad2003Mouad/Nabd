import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'brand/source/logo.jpeg');
const output = path.join(root, 'apps/mobile/assets/images');
const metadata = await sharp(source).metadata();
const side = Math.min(metadata.height ?? 800, 750);

await sharp(source)
  .extract({ left: 0, top: 0, width: side, height: side })
  .resize(1024, 1024, { fit: 'cover' })
  .png()
  .toFile(path.join(output, 'icon.png'));

await sharp(source)
  .resize({ width: 1200, height: 600, fit: 'inside', withoutEnlargement: true })
  .png()
  .toFile(path.join(output, 'splash.png'));

process.stdout.write('Generated NABD mobile icon and splash assets.\n');
