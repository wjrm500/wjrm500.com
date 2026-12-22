import ids from '../globe/ids.webp?url';
import lines from '../globe/lines.webp?url';

// Terraken's own globe, brought over from the app: one WebGL mesh of the whole world that is a
// sphere at t = 0 and a flat Mercator map at t = 1, and slides from one to the other in between.
// It wears two pictures: `lines` (coast, border and land as red, green and blue) and `ids` (which
// country each pixel is in). The colours go on in the shader, so changing one is a few numbers.
const R = Math.PI / 180;
const MAX_LAT = 85.06 * R;
/** Mercator's y for a latitude in radians. */
export const merc = (lat: number) => Math.log(Math.tan(Math.PI / 4 + Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) / 2));
/** The other way round, y back to latitude. */
export const unmerc = (y: number) => 2 * Math.atan(Math.exp(y)) - Math.PI / 2;
// The pictures run from 84.6 degrees north to 62 south: these maps leave Antarctica off.
const NORTH = merc(84.6 * R);
const SOUTH = merc(-62 * R);

/** What one frame shows: the place facing you (radians), how flat it is, its scale in pixels to a radian, and its middle. */
export interface View { lam: number; phi: number; t: number; zoom: number; cx: number; cy: number }
export type RGB = readonly [number, number, number];

export const wrap = (a: number) => { const x = (a + Math.PI) % (2 * Math.PI); return (x <= 0 ? x + 2 * Math.PI : x) - Math.PI; };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Where a place on the flat map is drawn. The shader does the same sum for every corner of the mesh. */
export function place(lon: number, lat: number, v: View): [number, number] {
  return [v.cx + wrap(lon - v.lam) * v.zoom, v.cy - (merc(lat) - merc(v.phi)) * v.zoom];
}

const VERTEX = `
attribute vec2 a;
uniform float uLam, uPhi, uT, uZoom, uTexN, uTexK, uMax;
uniform vec2 uC, uRes;
varying vec2 vUv;
varying vec3 vN;
float merc(float l) { return log(tan(0.7853981634 + 0.5 * clamp(l, -uMax, uMax))); }
void main() {
  float d = a.x, l = a.y, m = merc(l);
  vec3 s = vec3(cos(l) * sin(d), sin(l), cos(l) * cos(d));
  float cp = cos(uPhi), sp = sin(uPhi);
  vec3 S = vec3(s.x, s.y * cp - s.z * sp, s.y * sp + s.z * cp);
  vec3 P = vec3(d, m - merc(uPhi), 0.0);
  vec3 p = mix(S, P, uT);
  vN = S;
  vUv = vec2((uLam + d) / 6.28318530718 + 0.5, (uTexN - m) * uTexK);
  vec2 px = vec2(uC.x + p.x * uZoom, uC.y - p.y * uZoom);
  gl_Position = vec4(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0, -p.z * 0.5, 1.0);
}`;
const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uLines, uIds, uHers;
uniform vec3 uSea, uLand, uBorder, uCoast;
uniform float uT, uZoom, uDpr;
varying vec2 vUv;
varying vec3 vN;
void main() {
  vec3 n = normalize(vN);
  if (uT == 0.0 && n.z < 0.0) discard;
  vec2 uv = vec2(vUv.x, clamp(vUv.y, 0.0, 1.0));
  vec3 m = texture2D(uLines, uv, -0.5).rgb;
  vec4 hers = texture2D(uHers, vec2((texture2D(uIds, uv).r * 255.0 + 0.5) / 256.0, 0.5));
  vec3 c = mix(uSea, mix(uLand, hers.rgb, hers.a), m.b);
  c = mix(c, uBorder, m.g);
  c = mix(c, uCoast, m.r);
  float lit = 0.84 + 0.22 * max(dot(n, normalize(vec3(-0.45, 0.55, 0.70))), 0.0);
  lit *= mix(0.86, 1.0, smoothstep(0.0, 0.5, n.z));
  c *= mix(1.0, lit, 1.0 - smoothstep(0.0, 0.25, uT));
  float rim = mix(clamp(n.z * n.z * uZoom * uDpr * 0.5, 0.0, 1.0), 1.0, clamp(uT * 12.0, 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0) * rim;
}`;

// The app's light map colours, from its stylesheet.
export const LOOK: Record<'sea' | 'land' | 'border' | 'coast', RGB> = { sea: [159, 203, 230], land: [245, 241, 227], border: [130, 143, 126], coast: [53, 101, 125] };

// About two degrees a cell. The mesh laps past the back of the globe so that no crack opens over
// the pole as it unrolls.
const NX = 230, NY = 96, REACH = 1.28 * Math.PI;

async function picture(url: string): Promise<ImageBitmap | HTMLImageElement> {
  try {
    // `ids` holds numbers, not colours: nothing may adjust them on the way in.
    return await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  } catch {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  }
}

export interface Globe {
  canvas: HTMLCanvasElement;
  size(w: number, h: number): void;
  /** Colours for countries by number; anything left out is plain land. */
  paint(colours: Map<number, RGB>): void;
  draw(v: View): void;
  /** The number of the country at a place in radians, or 0 for sea. */
  country(lon: number, lat: number): number;
}

/** A globe on its own canvas, or null where the browser won't draw one. */
export async function makeGlobe(): Promise<Globe | null> {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!g) return null;
  const prog = g.createProgram()!;
  for (const [type, source] of [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = g.createShader(type)!;
    g.shaderSource(shader, source);
    g.compileShader(shader);
    g.attachShader(prog, shader);
  }
  g.bindAttribLocation(prog, 0, 'a');
  g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) return null;
  const [linesPicture, idsPicture] = await Promise.all([picture(lines), picture(ids)]);

  const verts = new Float32Array((NX + 1) * (NY + 1) * 2);
  const index = new Uint16Array(NX * NY * 6);
  let k = 0;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    verts[k++] = -REACH + (2 * REACH * i) / NX;
    verts[k++] = -Math.PI / 2 + (Math.PI * j) / NY;
  }
  k = 0;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const p = j * (NX + 1) + i;
    for (const corner of [p, p + 1, p + NX + 1, p + 1, p + NX + 2, p + NX + 1]) index[k++] = corner;
  }
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, verts, g.STATIC_DRAW);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ELEMENT_ARRAY_BUFFER, index, g.STATIC_DRAW);
  g.enableVertexAttribArray(0);
  g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  g.useProgram(prog);

  const at = (name: string) => g.getUniformLocation(prog, name);
  const u = { lam: at('uLam'), phi: at('uPhi'), t: at('uT'), zoom: at('uZoom'), c: at('uC'), res: at('uRes'), dpr: at('uDpr') };
  g.uniform1f(at('uTexN'), NORTH);
  g.uniform1f(at('uTexK'), 1 / (NORTH - SOUTH));
  g.uniform1f(at('uMax'), MAX_LAT);
  for (const [name, [r, gr, b]] of Object.entries({ uSea: LOOK.sea, uLand: LOOK.land, uBorder: LOOK.border, uCoast: LOOK.coast })) g.uniform3f(at(name), r / 255, gr / 255, b / 255);
  ['uLines', 'uIds', 'uHers'].forEach((name, i) => g.uniform1i(at(name), i));

  g.enable(g.DEPTH_TEST);
  g.depthFunc(g.LEQUAL);
  g.enable(g.BLEND);
  g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
  g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
  const texture = (unit: number, min: number, mag: number, round: number) => {
    g.activeTexture(g.TEXTURE0 + unit);
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, min);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, mag);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, round);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  };
  texture(0, g.LINEAR_MIPMAP_LINEAR, g.LINEAR, g.REPEAT);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, linesPicture);
  g.generateMipmap(g.TEXTURE_2D);
  texture(1, g.NEAREST, g.NEAREST, g.REPEAT);
  g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, g.LUMINANCE, g.UNSIGNED_BYTE, idsPicture);
  texture(2, g.NEAREST, g.NEAREST, g.CLAMP_TO_EDGE);

  const dot = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  dot.canvas.width = dot.canvas.height = 1;
  let [w, h, dpr] = [1, 1, 1];

  const globe: Globe = {
    canvas,
    size(width, height) {
      [w, h, dpr] = [width, height, Math.min(3, devicePixelRatio || 1)];
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      g.viewport(0, 0, canvas.width, canvas.height);
    },
    paint(colours) {
      const row = new Uint8Array(256 * 4);
      for (const [n, rgb] of colours) row.set([...rgb, 255], n * 4);
      g.activeTexture(g.TEXTURE2);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 256, 1, 0, g.RGBA, g.UNSIGNED_BYTE, row);
    },
    draw(v) {
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      g.uniform1f(u.lam, v.lam);
      g.uniform1f(u.phi, v.phi);
      g.uniform1f(u.t, v.t);
      g.uniform1f(u.zoom, v.zoom);
      g.uniform2f(u.c, v.cx, v.cy);
      g.uniform2f(u.res, w, h);
      g.uniform1f(u.dpr, dpr);
      g.drawElements(g.TRIANGLES, index.length, g.UNSIGNED_SHORT, 0);
    },
    country(lon, lat) {
      const x = Math.floor((wrap(lon) / (2 * Math.PI) + 0.5) * idsPicture.width);
      const y = Math.floor(((NORTH - merc(lat)) / (NORTH - SOUTH)) * idsPicture.height);
      if (y < 0 || y >= idsPicture.height) return 0;
      dot.drawImage(idsPicture, x, y, 1, 1, 0, 0, 1, 1);
      return dot.getImageData(0, 0, 1, 1).data[0]!;
    },
  };
  globe.paint(new Map());
  return globe;
}
