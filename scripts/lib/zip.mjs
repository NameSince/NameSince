// Minimal zip reader: End of Central Directory -> central directory -> local headers.
// Supports stored (0) and deflate (8). No zip64, no encryption. Node built-ins only.
import fs from 'node:fs';
import zlib from 'node:zlib';

function dosDate(d) {
  const y = 1980 + (d >> 9), m = (d >> 5) & 15, day = d & 31;
  return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** readZip(pathOrBuffer) -> [{ name, base, mtime:'YYYY-MM-DD', size, getBuffer(), getText() }] */
export function readZip(src) {
  const buf = Buffer.isBuffer(src) ? src : fs.readFileSync(src);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('zip: end of central directory not found');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  if (count === 0xffff || p === 0xffffffff) throw new Error('zip: zip64 not supported');
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('zip: bad central directory entry');
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const date = buf.readUInt16LE(p + 14);
    const compSize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.toString(flags & 0x800 ? 'utf8' : 'latin1', p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/')) continue;
    if (flags & 1) throw new Error(`zip: encrypted entry ${name}`);
    const getBuffer = () => {
      if (buf.readUInt32LE(localOff) !== 0x04034b50) throw new Error(`zip: bad local header for ${name}`);
      const start = localOff + 30 + buf.readUInt16LE(localOff + 26) + buf.readUInt16LE(localOff + 28);
      const raw = buf.subarray(start, start + compSize);
      if (method === 0) return raw;
      if (method === 8) return zlib.inflateRawSync(raw);
      throw new Error(`zip: unsupported method ${method} for ${name}`);
    };
    entries.push({
      name, base: name.split('/').pop(), mtime: dosDate(date), size, method,
      getBuffer, getText: () => getBuffer().toString('latin1'),
    });
  }
  return entries;
}
