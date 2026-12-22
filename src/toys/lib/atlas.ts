import borders from '../globe/borders.json?url';
import { merc, type RGB, type View } from './globe';

// Terraken's country outlines, drawn as lines over the globe once it has flattened into a map. The
// globe's own picture is a whole world in 2,048 pixels, which blurs this close up.
const RAD = Math.PI / 180;
const css = ([r, g, b]: RGB) => `rgb(${r} ${g} ${b})`;

/** Outlines as arcs that neighbours share, each a start then steps, in fractions of a degree. A negative number is an arc run backwards. */
interface Outlines { steps: number; arcs: number[][]; countries: Record<string, number[][][]> }

export interface Atlas { canvas: HTMLCanvasElement; draw(v: View, w: number, h: number, colours: Map<number, RGB>): void }

/** `look` is the globe's plain colours, so that one gives way to the other without a change. */
export async function makeAtlas(look: { sea: RGB; land: RGB; border: RGB; coast: RGB }): Promise<Atlas> {
  const { steps, arcs, countries }: Outlines = await (await fetch(borders)).json();
  const lines = arcs.map((arc) => {
    const points: [number, number][] = [];
    let [x, y] = [0, 0];
    for (let i = 0; i < arc.length; i += 2) {
      x += arc[i]!;
      y += arc[i + 1]!;
      points.push([(x / steps) * RAD, -merc((y / steps) * RAD)]);
    }
    return points;
  });
  const shared = new Uint8Array(lines.length);
  const shapes = new Map(Object.entries(countries).map(([n, parts]) => {
    const path = new Path2D();
    for (const ring of parts.flat()) {
      ring.forEach((arc, i) => {
        const at = arc < 0 ? ~arc : arc;
        shared[at]!++;
        const line = arc < 0 ? [...lines[at]!].reverse() : lines[at]!;
        line.forEach(([x, y], j) => { if (i || j) path.lineTo(x, y); else path.moveTo(x, y); });
      });
      path.closePath();
    }
    return [+n, path];
  }));
  const [land, border, coast] = [new Path2D(), new Path2D(), new Path2D()];
  for (const shape of shapes.values()) land.addPath(shape);
  lines.forEach((line, i) => line.forEach(([x, y], j) => (shared[i]! > 1 ? border : coast)[j ? 'lineTo' : 'moveTo'](x, y)));

  const canvas = document.createElement('canvas');
  canvas.className = 't-atlas';
  const c = canvas.getContext('2d')!;
  return {
    canvas,
    draw(v, w, h, colours) {
      const dpr = Math.min(3, devicePixelRatio || 1);
      [canvas.width, canvas.height] = [Math.round(w * dpr), Math.round(h * dpr)];
      c.fillStyle = css(look.sea);
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.lineJoin = 'round';
      // Three worlds side by side, for a map that reaches past the date line.
      for (const round of [-1, 0, 1]) {
        const left = (round * 2 * Math.PI - v.lam) * v.zoom + v.cx;
        if (left + Math.PI * v.zoom < 0 || left - Math.PI * v.zoom > w) continue;
        c.setTransform(dpr * v.zoom, 0, 0, dpr * v.zoom, dpr * left, dpr * (v.cy + merc(v.phi) * v.zoom));
        c.fillStyle = css(look.land);
        c.fill(land, 'evenodd');
        for (const [n, colour] of colours) {
          c.fillStyle = css(colour);
          if (shapes.has(n)) c.fill(shapes.get(n)!, 'evenodd');
        }
        for (const [path, colour, wide] of [[border, look.border, 0.9], [coast, look.coast, 1.1]] as const) {
          c.strokeStyle = css(colour);
          c.lineWidth = wide / v.zoom;
          c.stroke(path);
        }
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
}
