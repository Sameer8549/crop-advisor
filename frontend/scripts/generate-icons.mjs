import { writeFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";

// Generate install icons at build time; raster assets stay Git-ignored.
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length);
  body.copy(result, 4);
  result.writeUInt32BE(crc32(body), data.length + 8);
  return result;
}
for (const size of [192, 512]) {
  const pixels = Buffer.alloc((size * 4 + 1) * size);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const x = column / size;
      const y = row / size;
      const stem = Math.abs(x - 0.5) < 0.025 && y > 0.35 && y < 0.72;
      const leftLeaf = ((x - 0.39) / 0.13) ** 2 + ((y - 0.39) / 0.075) ** 2 < 1;
      const rightLeaf = ((x - 0.61) / 0.13) ** 2 + ((y - 0.3) / 0.075) ** 2 < 1;
      const seed = ((x - 0.5) / 0.095) ** 2 + ((y - 0.73) / 0.065) ** 2 < 1;
      const color = seed
        ? [255, 176, 0]
        : stem || leftLeaf || rightLeaf
          ? [184, 240, 74]
          : [27, 18, 48];
      const offset = row * (size * 4 + 1) + column * 4 + 1;
      pixels.set([...color, 255], offset);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  await writeFile(new URL(`../public/icon-${size}.png`, import.meta.url), png);
}
