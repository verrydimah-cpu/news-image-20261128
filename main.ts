// Poster entry for news-image-20261128 (Node 22, standard library only).
// The artwork lives in entry.png next to this file; all this program does is
// deliver those exact bytes to the output folder, then warn on stderr when
// the picture would fall foul of the gate's size limits.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, copyFileSync, fstatSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Where this file sits on disk is the anchor: the PNG is resolved relative to
// it, never relative to whatever directory the caller happens to stand in.
const here = fileURLToPath(new URL('.', import.meta.url));
const picturePath = join(here, 'entry.png');
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

copyFileSync(picturePath, join(outDir, 'entry.png'));

// The gate's caps for this competition. Exceeding one does not stop the copy;
// it only earns a warning here so the problem is visible before submitting.
const CAPS = { bytes: 1048576, width: 1024, height: 1024 };
for (const warning of gateWarnings(picturePath, CAPS)) console.error(warning);

/** One warning line per gate limit the picture breaks; an empty list when it fits. */
function gateWarnings(path: string, caps: { bytes: number; width: number; height: number }): string[] {
  const fd = openSync(path, 'r');
  let byteCount = 0;
  let head: Buffer = Buffer.alloc(0);
  try {
    byteCount = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(byteCount, 4 * 1024 * 1024));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const dim = readDimensions(head);
  const problems: string[] = [];
  if (byteCount > caps.bytes) problems.push(`entry.png weighs ${byteCount} bytes, over the ${caps.bytes} byte cap`);
  if (dim === null) problems.push('entry.png is neither a PNG nor a JPEG with a readable size header');
  else if (dim.width > caps.width || dim.height > caps.height) problems.push(`entry.png measures ${dim.width}x${dim.height} pixels, over the ${caps.width}x${caps.height} cap`);
  else if (dim.width < 1 || dim.height < 1) problems.push(`entry.png measures ${dim.width}x${dim.height} pixels, under the 1x1 minimum`);
  return problems.map((p) => `main.ts: warning: ${p}`);
}

/** Width and height from a PNG IHDR or the first JPEG frame header; null when unrecognised. */
function readDimensions(b: Buffer): { width: number; height: number } | null {
  const be16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const be32 = (at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const isPng = b.length >= 24 && sig.every((v, i) => b[i] === v) && b.toString('latin1', 12, 16) === 'IHDR';
  if (isPng) return { width: be32(16), height: be32(20) };
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  // Walk JPEG segments until a start-of-frame marker turns up.
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const marker = b[at + 1]!;
    if (marker === 0xff) { at += 1; continue; }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { at += 2; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: be16(at + 7), height: be16(at + 5) };
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    at += 2 + be16(at + 2);
  }
  return null;
}
