import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const PDF_FONTS = {
  regular: 'IBMPlexSansArabic-Regular.ttf',
  semiBold: 'IBMPlexSansArabic-SemiBold.ttf',
} as const;

const cache = new Map<string, Uint8Array>();

function candidateDirectories() {
  const dirs = new Set<string>();
  const configured = process.env.NABD_PDF_FONT_DIR?.trim();
  if (configured) dirs.add(path.resolve(configured));
  dirs.add(path.resolve(process.cwd(), 'src/assets/fonts'));
  dirs.add(path.resolve(process.cwd(), 'services/api/src/assets/fonts'));
  return [...dirs];
}

/**
 * Load bundled Noto/IBM Plex Arabic font bytes. Fonts ship with the API service
 * (OFL licensed) and are included in Vercel output tracing via next.config.ts.
 */
export async function loadPdfFontBytes(fileName: string): Promise<Uint8Array> {
  const cached = cache.get(fileName);
  if (cached) return cached;
  const attempts: string[] = [];
  for (const directory of candidateDirectories()) {
    const filePath = path.join(directory, fileName);
    attempts.push(filePath);
    try {
      const bytes = await readFile(filePath);
      cache.set(fileName, bytes);
      return bytes;
    } catch {
      // Try the next candidate path.
    }
  }
  throw new Error(`PDF font not found (${fileName}). Looked in: ${attempts.join(', ')}`);
}
