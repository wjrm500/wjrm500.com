import { h, s, shuffle, status } from './lib/el';
import map from './data/terraken.json';

// Two of Terraken's card forms. The maps are Natural Earth outlines (public domain): Europe in an
// equal-area projection, and the world drawn around Harrogate so that every bearing from the
// middle is true. Coordinates in the JSON are in half pixels.
const HOME = { name: 'Harrogate', lat: 53.99, lon: -1.54 };
const COUNTRIES = ['Austria', 'Belarus', 'Bulgaria', 'Croatia', 'Czechia', 'Denmark', 'Estonia', 'Greece', 'Hungary', 'Iceland', 'Latvia', 'Lithuania', 'Netherlands', 'Poland', 'Portugal', 'Romania', 'Serbia', 'Slovakia', 'Switzerland', 'Tunisia'];
const PLACES = [
  { name: 'Reykjavik', lat: 64.15, lon: -21.94 },
  { name: 'New York', lat: 40.71, lon: -74.01 },
  { name: 'Los Angeles', lat: 34.05, lon: -118.24 },
  { name: 'Tokyo', lat: 35.68, lon: 139.69 },
  { name: 'Cape Town', lat: -33.92, lon: 18.42 },
  { name: 'Moscow', lat: 55.76, lon: 37.62 },
  { name: 'Delhi', lat: 28.61, lon: 77.21 },
  { name: 'Buenos Aires', lat: -34.6, lon: -58.38 },
  { name: 'Cairo', lat: 30.04, lon: 31.24 },
  { name: 'Singapore', lat: 1.35, lon: 103.82 },
];
const FULL_NAMES: Record<string, string> = { Macedonia: 'North Macedonia', 'Bosnia and Herz.': 'Bosnia and Herzegovina', 'Faeroe Is.': 'the Faroe Islands' };
const MID = 180;
const rad = Math.PI / 180;

/** Great-circle bearing (degrees clockwise from north) and distance (km) from home. */
export function towards(to: { lat: number; lon: number }) {
  const [a, b, d] = [HOME.lat * rad, to.lat * rad, (to.lon - HOME.lon) * rad];
  const bearing = Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) / rad;
  const arc = Math.acos(Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(d));
  return { bearing: (bearing + 360) % 360, km: arc * 6371 };
}
const at = (bearing: number, r: number): [number, number] => [MID + r * Math.sin(bearing * rad), MID - r * Math.cos(bearing * rad)];

export default function mount(root: HTMLElement) {
  const say = status();
  const stage = h('div', { class: 't-stage' });
  const dots = h('div', { class: 't-dots', 'aria-hidden': 'true' });
  const go = h('button', { type: 'button', class: 'toy-go', onclick: () => next() }, 'Continue');
  root.append(h('div', { class: 't-top' }, dots, say), stage, h('div', { class: 'toy-row' }, go));

  let deck: (() => void)[] = [];
  let results: boolean[] = [];

  function start() {
    results = [];
    const tap = shuffle(COUNTRIES).slice(0, 3).map((c) => () => tapCard(c));
    const flick = shuffle(PLACES).slice(0, 3).map((p) => () => flickCard(p));
    deck = tap.flatMap((t, i) => [t, flick[i]!]);
    next();
  }

  function next() {
    if (results.length === 6) return start();
    dots.replaceChildren(...Array.from({ length: 6 }, (_, i) => h('i', { class: i < results.length ? (results[i] ? 'yes' : 'no') : i === results.length ? 'now' : '' })));
    go.style.visibility = 'hidden';
    deck[results.length]!();
  }

  function answer(right: boolean, line: string) {
    results.push(right);
    const last = results.length === 6;
    dots.children[results.length - 1]!.className = right ? 'yes' : 'no';
    say.textContent = line + (last ? ` ${results.filter(Boolean).length} out of 6.` : '');
    go.textContent = last ? 'Go again' : 'Continue';
    go.style.visibility = '';
  }

  function tapCard(target: string) {
    say.textContent = `Tap ${target === 'Netherlands' ? 'the ' : ''}${target}.`;
    let done = false;
    const svg = s('svg', { viewBox: '0 0 720 760', class: 't-map', role: 'group', 'aria-label': 'Map of Europe' });
    for (const [name, d] of map.europe as [string, string][]) {
      const shape = s('path', { d, tabindex: 0, role: 'button', 'aria-label': 'Unlabelled country' });
      const choose = () => {
        if (done) return;
        done = true;
        const right = name === target;
        if (!right) shape.classList.add('no');
        svg.querySelector(`[data-name="${target}"]`)!.classList.add('yes');
        const full = FULL_NAMES[name] ?? name;
        answer(right, right ? 'Yes.' : `That’s ${full}. ${target} is in green.`);
      };
      shape.dataset.name = name;
      shape.addEventListener('click', choose);
      shape.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
      svg.append(shape);
    }
    stage.replaceChildren(svg);
  }

  function flickCard(place: (typeof PLACES)[number]) {
    say.textContent = `You’re in ${HOME.name}. Flick towards ${place.name}.`;
    const truth = towards(place);
    let aim: number | null = null;
    let from: [number, number] | null = null;
    let done = false;

    const world = s('path', { d: map.land, transform: 'scale(.5)', class: 't-land' });
    const arrow = s('line', { x1: MID, y1: MID, x2: MID, y2: MID, class: 't-aim' });
    const svg = s('svg', { viewBox: '0 0 360 360', class: 't-pad', tabindex: 0, role: 'application', 'aria-label': `Compass around ${HOME.name}. Turn with the left and right arrow keys, press Enter to flick.` },
      s('circle', { cx: MID, cy: MID, r: 178, class: 't-sea' }), world,
      ...['N', 'E', 'S', 'W'].map((c, i) => { const [x, y] = at(i * 90, 163); return s('text', { x, y: y + 6, class: 't-compass' }, c); }),
      arrow, s('circle', { cx: MID, cy: MID, r: 7, class: 't-home' }));

    const point = (bearing: number, r: number) => {
      const [x, y] = at(bearing, r);
      arrow.setAttribute('x2', String(x));
      arrow.setAttribute('y2', String(y));
    };
    const fire = () => {
      if (done || aim === null) return;
      done = true;
      svg.classList.add('shown');
      point(aim, 176);
      const [x, y] = at(truth.bearing, (truth.km / 6371 / rad));
      svg.append(s('line', { x1: MID, y1: MID, x2: x, y2: y, class: 't-true' }), s('circle', { cx: x, cy: y, r: 6, class: 't-place' }));
      const off = Math.round(Math.abs(((aim - truth.bearing + 540) % 360) - 180));
      const km = (Math.round(truth.km / 10) * 10).toLocaleString('en-GB');
      answer(off <= 20, `${off <= 20 ? 'Good.' : 'Not quite.'} ${off}° out. ${place.name} is ${km} km that way.`);
    };
    svg.addEventListener('pointerdown', (e) => { if (!done) { from = [e.clientX, e.clientY]; svg.setPointerCapture(e.pointerId); } });
    svg.addEventListener('pointermove', (e) => {
      if (!from || done) return;
      const [dx, dy] = [e.clientX - from[0], e.clientY - from[1]];
      if (Math.hypot(dx, dy) < 12) return;
      aim = (Math.atan2(dx, -dy) / rad + 360) % 360;
      point(aim, Math.min(150, Math.hypot(dx, dy)));
    });
    svg.addEventListener('pointerup', () => { from = null; fire(); });
    svg.addEventListener('pointercancel', () => { from = null; });
    svg.addEventListener('keydown', (e) => {
      if (done) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        aim = ((aim ?? 0) + (e.key === 'ArrowLeft' ? -10 : 10) + 360) % 360;
        point(aim, 120);
      } else if (e.key === 'Enter') { e.preventDefault(); fire(); }
    });
    stage.replaceChildren(svg);
  }

  start();
}
