import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { PassThrough, Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createInflateRaw } from 'node:zlib';

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});

function crc32Update(crc, bytes) {
  let next = crc;
  for (const byte of bytes) next = CRC_TABLE[(next ^ byte) & 0xff] ^ (next >>> 8);
  return next >>> 0;
}

export async function listZipEntries(path) {
  const file = await open(path, 'r');
  try {
    const { size } = await file.stat();
    const tailSize = Math.min(size, 65_557);
    const tail = Buffer.alloc(tailSize);
    await file.read(tail, 0, tailSize, size - tailSize);
    const endOffset = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    if (endOffset < 0 || endOffset + 22 > tail.length) throw new Error('ZIP end-of-central-directory record not found');

    const disk = tail.readUInt16LE(endOffset + 4);
    const centralDisk = tail.readUInt16LE(endOffset + 6);
    const diskEntries = tail.readUInt16LE(endOffset + 8);
    const totalEntries = tail.readUInt16LE(endOffset + 10);
    const centralSize = tail.readUInt32LE(endOffset + 12);
    const centralOffset = tail.readUInt32LE(endOffset + 16);
    if (disk !== 0 || centralDisk !== 0 || diskEntries !== totalEntries) throw new Error('Multi-disk ZIP files are not supported');
    if (totalEntries === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) {
      throw new Error('ZIP64 archives are not supported by the local streaming importer');
    }

    const central = Buffer.alloc(centralSize);
    await file.read(central, 0, centralSize, centralOffset);
    const entries = [];
    let offset = 0;
    while (offset + 46 <= central.length) {
      if (central.readUInt32LE(offset) !== 0x02014b50) throw new Error(`Invalid ZIP central directory at byte ${offset}`);
      const flags = central.readUInt16LE(offset + 8);
      const method = central.readUInt16LE(offset + 10);
      const crc = central.readUInt32LE(offset + 16);
      const compressedSize = central.readUInt32LE(offset + 20);
      const uncompressedSize = central.readUInt32LE(offset + 24);
      const nameLength = central.readUInt16LE(offset + 28);
      const extraLength = central.readUInt16LE(offset + 30);
      const commentLength = central.readUInt16LE(offset + 32);
      const localHeaderOffset = central.readUInt32LE(offset + 42);
      if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localHeaderOffset === 0xffffffff) {
        throw new Error('ZIP64 entry is not supported by the local streaming importer');
      }
      const name = central.subarray(offset + 46, offset + 46 + nameLength).toString(flags & 0x800 ? 'utf8' : 'latin1');
      if (flags & 1) throw new Error(`Encrypted ZIP entry is not supported: ${name}`);
      if (method !== 0 && method !== 8) throw new Error(`Unsupported ZIP compression method ${method}: ${name}`);
      entries.push({ name, method, crc, compressedSize, uncompressedSize, localHeaderOffset });
      offset += 46 + nameLength + extraLength + commentLength;
    }
    if (entries.length !== totalEntries || offset !== central.length) throw new Error('ZIP central directory entry count or length does not match');
    return entries;
  } finally {
    await file.close();
  }
}

export async function openZipEntry(path, entry) {
  const file = await open(path, 'r');
  try {
    const header = Buffer.alloc(30);
    await file.read(header, 0, header.length, entry.localHeaderOffset);
    if (header.readUInt32LE(0) !== 0x04034b50) throw new Error(`Invalid local ZIP header: ${entry.name}`);
    const nameLength = header.readUInt16LE(26);
    const extraLength = header.readUInt16LE(28);
    const start = entry.localHeaderOffset + 30 + nameLength + extraLength;
    const end = start + entry.compressedSize - 1;
    const compressed = entry.compressedSize === 0 ? Readable.from([]) : createReadStream(path, { start, end });
    const inflater = entry.method === 8 ? createInflateRaw() : new PassThrough();
    const verifier = new Transform({
      transform(chunk, _encoding, callback) {
        this.crc = crc32Update(this.crc ?? 0xffffffff, chunk);
        this.size = (this.size ?? 0) + chunk.length;
        callback(null, chunk);
      },
      flush(callback) {
        const actualCrc = (this.crc ?? 0xffffffff) ^ 0xffffffff;
        if (actualCrc >>> 0 !== entry.crc) return callback(new Error(`CRC32 mismatch in ${entry.name}`));
        if ((this.size ?? 0) !== entry.uncompressedSize) return callback(new Error(`Uncompressed size mismatch in ${entry.name}`));
        callback();
      },
    });
    const output = new PassThrough();
    const complete = pipeline(compressed, inflater, verifier, output);
    return { stream: output, complete };
  } finally {
    await file.close();
  }
}

export async function readZipEntry(path, entry) {
  const opened = await openZipEntry(path, entry);
  const chunks = [];
  for await (const chunk of opened.stream) chunks.push(Buffer.from(chunk));
  await opened.complete;
  return Buffer.concat(chunks);
}

export async function verifyZipArchive(path) {
  const entries = await listZipEntries(path);
  let bytes = 0;
  for (const entry of entries) {
    const opened = await openZipEntry(path, entry);
    for await (const chunk of opened.stream) bytes += chunk.length;
    await opened.complete;
  }
  return { entries: entries.length, uncompressedBytes: bytes };
}
