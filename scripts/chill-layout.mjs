import fs from 'node:fs';
import path from 'node:path';

const DIR = path.join(import.meta.dirname, '../components/Mascot/chill');
const COAT = new Set(
  [
    '#DA9149',
    '#C77D37',
    '#CE8C4A',
    '#D28D48',
    '#D38D48',
    '#CE8946',
    '#D38945',
    '#D08D4E',
    '#C98039',
    '#D18C4C',
  ].map((c) => c.toUpperCase())
);

function isCoatFill(fill) {
  return Boolean(fill && COAT.has(fill.toUpperCase()));
}
const POSES = ['bath', 'blanket', 'cushion', 'fish', 'float', 'read', 'sleep', 'tub'];
const PAD = 8;

function add(box, x, y) {
  box.minX = Math.min(box.minX, x);
  box.minY = Math.min(box.minY, y);
  box.maxX = Math.max(box.maxX, x);
  box.maxY = Math.max(box.maxY, y);
}

function bboxFromPath(d) {
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  const take = () => Number(tokens[i++]);
  while (i < tokens.length) {
    const t = tokens[i];
    if (/^[a-zA-Z]$/.test(t)) {
      cmd = t;
      i += 1;
      if (cmd === 'Z' || cmd === 'z') {
        cx = sx;
        cy = sy;
        continue;
      }
    }
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === 'M' || C === 'L' || C === 'T') {
      const x = take();
      const y = take();
      cx = rel ? cx + x : x;
      cy = rel ? cy + y : y;
      add(box, cx, cy);
      if (C === 'M') {
        sx = cx;
        sy = cy;
        cmd = rel ? 'l' : 'L';
      }
    } else if (C === 'H') {
      const x = take();
      cx = rel ? cx + x : x;
      add(box, cx, cy);
    } else if (C === 'V') {
      const y = take();
      cy = rel ? cy + y : y;
      add(box, cx, cy);
    } else if (C === 'C') {
      const x1 = take();
      const y1 = take();
      const x2 = take();
      const y2 = take();
      const x = take();
      const y = take();
      const ax1 = rel ? cx + x1 : x1;
      const ay1 = rel ? cy + y1 : y1;
      const ax2 = rel ? cx + x2 : x2;
      const ay2 = rel ? cy + y2 : y2;
      cx = rel ? cx + x : x;
      cy = rel ? cy + y : y;
      add(box, ax1, ay1);
      add(box, ax2, ay2);
      add(box, cx, cy);
    } else if (C === 'S' || C === 'Q') {
      const x1 = take();
      const y1 = take();
      const x = take();
      const y = take();
      const ax1 = rel ? cx + x1 : x1;
      const ay1 = rel ? cy + y1 : y1;
      cx = rel ? cx + x : x;
      cy = rel ? cy + y : y;
      add(box, ax1, ay1);
      add(box, cx, cy);
    } else if (C === 'A') {
      take();
      take();
      take();
      take();
      take();
      const x = take();
      const y = take();
      cx = rel ? cx + x : x;
      cy = rel ? cy + y : y;
      add(box, cx, cy);
    } else {
      i += 1;
    }
  }
  if (!Number.isFinite(box.minX)) return null;
  return box;
}

function union(a, b) {
  if (!a) return b;
  if (!b) return a;
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY),
  };
}

function unwrap(src) {
  const xml = src.replace(/^export const xml = `/, '').replace(/`;\s*$/, '');
  const inner = xml
    .replace(/^<svg\b[^>]*>\n?/, '')
    .replace(/\n?<\/svg>\s*$/, '')
    .replace(/^<g transform="[^"]+">\n/, '')
    .replace(/\n<\/g>\s*$/, (close) =>
      /<g transform=/.test(xml) ? '' : close
    );
  return inner;
}

const layouts = {};

for (const pose of POSES) {
  const file = path.join(DIR, `${pose}.ts`);
  const src = fs.readFileSync(file, 'utf8');
  const inner = unwrap(src);
  console.log(pose, 'inner', inner.length, 'paths', (inner.match(/<path /g) || []).length);

  let scene = null;
  let body = null;
  const dRe = /\sd="([^"]+)"/g;
  const fillRe = /\sfill="([^"]+)"/g;
  const ds = [...inner.matchAll(dRe)].map((x) => x[1]);
  const fills = [...inner.matchAll(fillRe)].map((x) => x[1]);
  const coatFills = new Set();
  for (let i = 0; i < ds.length; i += 1) {
    const box = bboxFromPath(ds[i]);
    scene = union(scene, box);
    if (isCoatFill(fills[i])) {
      coatFills.add(fills[i].toUpperCase());
      body = union(body, box);
    }
  }
  console.log('  coats', [...coatFills].join(' '));
  if (!scene || !body) {
    throw new Error(`Missing bbox for ${pose} scene=${!!scene} body=${!!body} fills=${[...inner.matchAll(/fill="([^"]+)"/g)].slice(0, 8).map((x) => x[1]).join(',')}`);
  }

  const vbX = scene.minX - PAD;
  const vbY = scene.minY - PAD;
  const vbW = scene.maxX - scene.minX + PAD * 2;
  const vbH = scene.maxY - scene.minY + PAD * 2;
  const xml = `<svg viewBox="${vbX.toFixed(3)} ${vbY.toFixed(3)} ${vbW.toFixed(3)} ${vbH.toFixed(3)}" fill="none" xmlns="http://www.w3.org/2000/svg">
${inner}
</svg>`;
  fs.writeFileSync(file, `export const xml = \`${xml}\`;\n`);

  layouts[pose] = {
    viewBox: `${vbX.toFixed(3)} ${vbY.toFixed(3)} ${vbW.toFixed(3)} ${vbH.toFixed(3)}`,
    sceneW: Number(vbW.toFixed(3)),
    sceneH: Number(vbH.toFixed(3)),
    bodyW: Number((body.maxX - body.minX).toFixed(3)),
    bodyH: Number((body.maxY - body.minY).toFixed(3)),
  };
  console.log(
    pose,
    'scene',
    layouts[pose].sceneW.toFixed(1),
    'x',
    layouts[pose].sceneH.toFixed(1),
    'body',
    layouts[pose].bodyW.toFixed(1),
    'x',
    layouts[pose].bodyH.toFixed(1),
    'mean',
    Math.sqrt(layouts[pose].bodyW * layouts[pose].bodyH).toFixed(1)
  );
}

const out = `import type { ChillPoseId } from './rotation';

export type ChillLayout = {
  viewBox: string;
  sceneW: number;
  sceneH: number;
  bodyW: number;
  bodyH: number;
};

export const CHILL_LAYOUT: Record<ChillPoseId, ChillLayout> = ${JSON.stringify(layouts, null, 2)};
`;
fs.writeFileSync(path.join(DIR, 'layout.ts'), out);
