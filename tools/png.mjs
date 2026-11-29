// Leitura e gravação de PNG sem dependências (usado por car-sheet e car-upscale).
import fs from 'node:fs';
import zlib from 'node:zlib';

export /** Lê um PNG (8 bits por canal, RGB ou RGBA, ou indexado) e devolve {w, h, px: Uint8Array RGBA}. */
function readPng(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) !== 0x89504e47) throw new Error(file + ': não é PNG');
  let o = 8, w = 0, h = 0, depth = 0, type = 0, inter = 0, plte = null, trns = null;
  const idat = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), tp = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len);
    if (tp === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; inter = d[12]; }
    else if (tp === 'PLTE') plte = d;
    else if (tp === 'tRNS') trns = d;
    else if (tp === 'IDAT') idat.push(d);
    else if (tp === 'IEND') break;
    o += 12 + len;
  }
  if (depth !== 8 || inter) throw new Error(file + ': salve o PNG com 8 bits por canal e sem entrelaçamento');
  const ch = { 2: 3, 6: 4, 3: 1, 0: 1, 4: 2 }[type];
  if (!ch) throw new Error(file + ': tipo de PNG não suportado (' + type + ')');
  const raw = zlib.inflateSync(Buffer.concat(idat)), st = w * ch, img = Buffer.alloc(st * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (st + 1)], src = raw.subarray(y * (st + 1) + 1, (y + 1) * (st + 1));
    for (let x = 0; x < st; x++) {
      const a = x >= ch ? img[y * st + x - ch] : 0, up = y ? img[(y - 1) * st + x] : 0, c = x >= ch && y ? img[(y - 1) * st + x - ch] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      img[y * st + x] = v & 255;
    }
  }
  const px = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    if (type === 3) { const k = img[i]; px.set([plte[k * 3], plte[k * 3 + 1], plte[k * 3 + 2], trns && k < trns.length ? trns[k] : 255], i * 4); }
    else if (type === 0) px.set([img[i], img[i], img[i], 255], i * 4);
    else if (type === 4) px.set([img[i * 2], img[i * 2], img[i * 2], img[i * 2 + 1]], i * 4);
    else px.set([img[i * ch], img[i * ch + 1], img[i * ch + 2], ch === 4 ? img[i * ch + 3] : 255], i * 4);
  }
  return { w, h, px };
}

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (b) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
/** Grava RGBA 8 bits (px: Uint8Array w*h*4). */
export function writePng(file, w, h, px) {
  const chunk = (tp, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(tp, 'latin1'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, c]); };
  const hdr = Buffer.alloc(13); hdr.writeUInt32BE(w, 0); hdr.writeUInt32BE(h, 4); hdr[8] = 8; hdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  fs.writeFileSync(file, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', hdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}
