type Props = Record<string, unknown>;
type Kid = Node | string | null | undefined | false;

const SVG = 'http://www.w3.org/2000/svg';

function fill(node: Element, props: Props, kids: Kid[]) {
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false || v === null) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v as EventListener);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  node.append(...kids.filter((x): x is Node | string => !!x));
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Kid[]) {
  const node = document.createElement(tag);
  fill(node, props, kids);
  return node;
}

export function s<K extends keyof SVGElementTagNameMap>(tag: K, props: Props = {}, ...kids: Kid[]) {
  const node = document.createElementNS(SVG, tag);
  fill(node, props, kids);
  return node;
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
export const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

export function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The line at the top of a toy that says what to do or what just happened. Read out as it changes. */
export const status = () => h('p', { class: 'toy-status', role: 'status' });
