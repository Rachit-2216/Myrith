import sharp from "sharp";
import { readFile, writeFile } from "node:fs/promises";
const svg = await readFile("assets/icons/myrith.svg");
const sizes = [16, 32, 48, 256];
const images = await Promise.all(
  sizes.map((size) => sharp(svg).resize(size, size).png().toBuffer()),
);
const header = Buffer.alloc(6 + sizes.length * 16);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
for (const [i, size] of sizes.entries()) {
  const img = images[i];
  const start = 6 + i * 16;
  header[start] = size === 256 ? 0 : size;
  header[start + 1] = header[start];
  header.writeUInt16LE(1, start + 4);
  header.writeUInt16LE(32, start + 6);
  header.writeUInt32LE(img.length, start + 8);
  header.writeUInt32LE(offset, start + 12);
  offset += img.length;
}
await writeFile("assets/icons/myrith.ico", Buffer.concat([header, ...images]));
await sharp(svg).resize(512, 512).png().toFile("assets/icons/myrith.png");
