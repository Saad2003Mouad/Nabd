import { StringDecoder } from 'node:string_decoder';

export function normalizeName(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u00a0\u2007\u202f]/g, ' ')
    .replace(/[‐‑‒–—]/g, '-')
    .replace(/[\s\u200e\u200f]+/g, ' ')
    .trim();
}

export function nameMatchKey(value) {
  return normalizeName(value)
    .toLocaleLowerCase('en-US')
    .replace(/[()[\]{}.,;:'"`]/g, '')
    .replace(/\s*[-/]\s*/g, ' ')
    .replace(/\s+/g, ' ');
}

export async function* iterateLines(stream) {
  const decoder = new StringDecoder('utf8');
  let pending = '';
  for await (const chunk of stream) {
    pending += decoder.write(chunk);
    let newline;
    while ((newline = pending.indexOf('\n')) >= 0) {
      let line = pending.slice(0, newline);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      yield line;
      pending = pending.slice(newline + 1);
    }
  }
  pending += decoder.end();
  if (pending.length) yield pending.endsWith('\r') ? pending.slice(0, -1) : pending;
}

export async function parseRrf(stream, onRecord) {
  let lineNumber = 0;
  let malformed = 0;
  for await (const line of iterateLines(stream)) {
    lineNumber += 1;
    if (!line) continue;
    if (!line.endsWith('|')) {
      malformed += 1;
      continue;
    }
    await onRecord(line.slice(0, -1).split('|'), lineNumber);
  }
  return { lines: lineNumber, malformed };
}

export async function* parseCsv(stream) {
  const decoder = new StringDecoder('utf8');
  let field = '';
  let row = [];
  let quoted = false;
  let afterQuote = false;
  let first = true;

  const emitRow = () => {
    row.push(field);
    const next = row;
    row = [];
    field = '';
    afterQuote = false;
    if (first) {
      first = false;
      if (next[0]?.startsWith('\ufeff')) next[0] = next[0].slice(1);
    }
    return next;
  };

  const pushChunk = async function* (input) {
    for (let i = 0; i < input.length; i += 1) {
      const char = input[i];
      if (quoted) {
        if (char === '"') {
          if (i + 1 < input.length) {
            if (input[i + 1] === '"') {
              field += '"';
              i += 1;
            } else {
              quoted = false;
              afterQuote = true;
            }
          } else {
            quoted = false;
            afterQuote = true;
          }
        } else {
          field += char;
        }
        continue;
      }

      if (afterQuote && char === '"') {
        field += '"';
        quoted = true;
        afterQuote = false;
        continue;
      }
      if (char === '"' && field.length === 0 && !afterQuote) {
        quoted = true;
        continue;
      }
      if (char === ',') {
        row.push(field);
        field = '';
        afterQuote = false;
        continue;
      }
      if (char === '\n' || char === '\r') {
        if (char === '\r' && input[i + 1] === '\n') i += 1;
        if (field.endsWith('\r')) field = field.slice(0, -1);
        yield emitRow();
        continue;
      }
      field += char;
      afterQuote = false;
    }
  };

  for await (const chunk of stream) {
    yield* pushChunk(decoder.write(chunk));
  }
  yield* pushChunk(decoder.end());
  if (quoted) throw new Error('CSV ended inside a quoted field');
  if (field.length || row.length) yield emitRow();
}

/** Streams objects from an openFDA-style top-level JSON `results` array. */
export async function parseJsonArrayField(stream, fieldName, onRecord) {
  const decoder = new StringDecoder('utf8');
  const fieldMarker = `"${fieldName}"`;
  const structuralPattern = /["{}]/g;
  let prelude = '';
  let foundArray = false;
  let inArray = false;
  let arrayEnded = false;
  let objectDepth = 0;
  let inString = false;
  let stringBackslashParity = 0;
  let recordParts = [];
  let records = 0;
  let malformed = 0;

  const consume = async (text) => {
    if (!foundArray) {
      prelude += text;
      const marker = prelude.indexOf(fieldMarker);
      if (marker < 0) {
        if (prelude.length > fieldMarker.length + 32) prelude = prelude.slice(-(fieldMarker.length + 32));
        return;
      }
      const arrayStart = prelude.indexOf('[', marker + fieldMarker.length);
      if (arrayStart < 0) {
        if (prelude.length > 256) throw new Error(`JSON field ${fieldName} did not contain an array`);
        return;
      }
      foundArray = true;
      inArray = true;
      text = prelude.slice(arrayStart + 1);
      prelude = '';
    }
    if (!inArray || arrayEnded || !text.length) return;

    let i = 0;
    let segmentStart = objectDepth > 0 ? 0 : -1;
    while (i < text.length) {
      if (objectDepth === 0) {
        while (i < text.length) {
          const code = text.charCodeAt(i);
          if (code === 32 || code === 9 || code === 10 || code === 13 || code === 44) i += 1;
          else break;
        }
        if (i >= text.length) break;
        const char = text[i];
        if (char === ']') {
          arrayEnded = true;
          inArray = false;
          return;
        }
        if (char !== '{') {
          malformed += 1;
          throw new Error(`Expected an object in JSON ${fieldName} array, got ${JSON.stringify(char)}`);
        }
        objectDepth = 1;
        inString = false;
        stringBackslashParity = 0;
        segmentStart = i;
        i += 1;
      }

      let closed = false;
      let endPos = text.length;
      while (i < text.length) {
        if (inString) {
          const quote = text.indexOf('"', i);
          if (quote < 0) {
            let run = 0;
            let cursor = text.length - 1;
            while (cursor >= i && text.charCodeAt(cursor) === 92) {
              run += 1;
              cursor -= 1;
            }
            if (run === text.length - i) stringBackslashParity = (stringBackslashParity + (run % 2)) % 2;
            else stringBackslashParity = run % 2;
            i = text.length;
            break;
          }
          let run = 0;
          let cursor = quote - 1;
          while (cursor >= i && text.charCodeAt(cursor) === 92) {
            run += 1;
            cursor -= 1;
          }
          const totalParity = cursor < i ? (run + stringBackslashParity) % 2 : run % 2;
          stringBackslashParity = 0;
          i = quote + 1;
          if (totalParity === 0) inString = false;
        } else {
          structuralPattern.lastIndex = i;
          const match = structuralPattern.exec(text);
          if (!match) {
            i = text.length;
            break;
          }
          const pos = match.index;
          const char = match[0];
          i = pos + 1;
          if (char === '"') {
            inString = true;
            stringBackslashParity = 0;
          } else if (char === '{') {
            objectDepth += 1;
          } else {
            objectDepth -= 1;
            if (objectDepth === 0) {
              closed = true;
              endPos = i;
              break;
            }
          }
        }
      }

      if (!closed) {
        if (objectDepth > 0) {
          recordParts.push(text.slice(segmentStart));
          segmentStart = -1;
        }
        break;
      }

      recordParts.push(text.slice(segmentStart, endPos));
      const record = recordParts.join('');
      recordParts = [];
      segmentStart = -1;
      try {
        await onRecord(JSON.parse(record), records + 1);
        records += 1;
      } catch (error) {
        malformed += 1;
        throw error;
      }
    }
  };

  for await (const chunk of stream) await consume(decoder.write(chunk));
  await consume(decoder.end());
  if (!foundArray || !arrayEnded || objectDepth !== 0) throw new Error(`Incomplete or missing JSON array field: ${fieldName}`);
  return { records, malformed };
}

export function xmlDecode(value) {
  return String(value)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_match, decimal) => String.fromCodePoint(Number.parseInt(decimal, 10)));
}

export function parseXlsxWorksheet(xml, sharedStrings = []) {
  const rows = [];
  const rowPattern = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch;
  while ((rowMatch = rowPattern.exec(xml))) {
    const row = [];
    const cellPattern = /<c\b([^>]*)>([\s\S]*?)<\/c>|<c\b([^>]*)\/>/g;
    let cellMatch;
    while ((cellMatch = cellPattern.exec(rowMatch[1]))) {
      const attributes = cellMatch[1] ?? cellMatch[3] ?? '';
      const body = cellMatch[2] ?? '';
      const ref = attributes.match(/\br="([A-Z]+)\d+"/)?.[1];
      if (!ref) continue;
      let column = 0;
      for (const char of ref) column = column * 26 + char.charCodeAt(0) - 64;
      column -= 1;
      const type = attributes.match(/\bt="([^"]+)"/)?.[1];
      const raw = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      const inline = body.match(/<is>([\s\S]*?)<\/is>/)?.[1];
      let value = '';
      if (type === 's' && raw !== undefined) value = sharedStrings[Number(raw)] ?? '';
      else if (type === 'inlineStr' && inline !== undefined) value = xmlDecode([...inline.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((match) => match[1]).join(''));
      else if (raw !== undefined) value = xmlDecode(raw);
      row[column] = value;
    }
    rows.push(Array.from(row, (value) => value ?? ''));
  }
  return rows;
}

export function parseXlsxSharedStrings(xml) {
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((item) =>
    xmlDecode([...item[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((match) => match[1]).join('')),
  );
}
