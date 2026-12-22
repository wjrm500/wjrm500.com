import { calm, h, pick, s, shuffle, status } from './lib/el';
import { makeAtlas, type Atlas } from './lib/atlas';
import { ease, lerp, LOOK, makeGlobe, merc, place, unmerc, wrap, type Globe, type RGB, type View } from './lib/globe';
import NAMES from './data/terraken.json';

// Two of Terraken's cards on its own globe. The names are in the order the globe numbers countries, from 1.
const RAD = Math.PI / 180;
const HOME = { name: 'London', country: 'United Kingdom', lon: -0.13, lat: 51.51 };
/** How far off a flick can be and still pass, in degrees, as in the app. */
const PASS = 22.5;
const CARDS = 6;

/** Each map: where its middle is, how many degrees across, and what it can ask for with a spot to write the name. */
type Place = [name: string, lon: number, lat: number];
const MAPS: { lon: number; lat: number; across: number; ask: Place[] }[] = [
  { lon: 13, lat: 50.5, across: 46, ask: [['Poland', 19.3, 52.1], ['Austria', 14.2, 47.5], ['Romania', 25, 45.9], ['Belarus', 28, 53.4], ['Czechia', 15.4, 49.8], ['Hungary', 19.3, 47.1], ['Bulgaria', 25.3, 42.7], ['Lithuania', 23.9, 55.3]] },
  { lon: 19, lat: 2, across: 78, ask: [['Kenya', 37.9, 0.4], ['Chad', 18.6, 15.3], ['Ghana', -1.1, 7.9], ['Zambia', 27.8, -13.6], ['Namibia', 17.2, -22], ['Ethiopia', 39.6, 8.6], ['Niger', 9.4, 17.4], ['Botswana', 23.8, -22.2]] },
  { lon: -60, lat: -22, across: 78, ask: [['Bolivia', -64.7, -16.7], ['Paraguay', -58.4, -23.3], ['Colombia', -73, 3.9], ['Peru', -74.4, -9.2], ['Uruguay', -56, -32.8], ['Ecuador', -78.4, -1.4], ['Guyana', -58.9, 4.8]] },
  { lon: 103, lat: 22, across: 82, ask: [['Mongolia', 103, 46.8], ['Myanmar', 96.5, 21.2], ['Thailand', 101, 15.2], ['Vietnam', 106, 16.5], ['Nepal', 84, 28.2], ['Laos', 103.5, 18.6], ['Kyrgyzstan', 74.6, 41.4]] },
];
// Far enough from London to be off the close-up a flick starts on. As in the app, only places whose way on a
// flat map is about their true way: Delhi or New York would mark down anyone who pictures the map.
const FLICKS: [...Place, country: string][] = [
  ['Reykjavik', -21.94, 64.15, 'Iceland'], ['Tromsø', 18.96, 69.65, 'Norway'], ['Helsinki', 24.94, 60.17, 'Finland'],
  ['Athens', 23.73, 37.98, 'Greece'], ['Cairo', 31.24, 30.04, 'Egypt'], ['Nairobi', 36.82, -1.29, 'Kenya'],
  ['Cape Town', 18.42, -33.92, 'South Africa'], ['Lagos', 3.38, 6.52, 'Nigeria'], ['Marrakesh', -7.99, 31.63, 'Morocco'],
  ['Dakar', -17.45, 14.69, 'Senegal'], ['Rio de Janeiro', -43.17, -22.9, 'Brazil'],
];
// The app's colours for a known country, one still being met, the answer and a wrong pick.
const KNOWN: RGB = [58, 128, 72], MET: RGB = [245, 188, 82], ANSWER: RGB = [45, 138, 95], WRONG: RGB = [230, 160, 193], PICKED: RGB = [209, 143, 23];

const number = (name: string) => NAMES.indexOf(name) + 1;
const the = (name: string) => (/^(United|Netherlands|Philippines|Bahamas|Gambia|Maldives|DR |Republic|Central|Solomon|Marshall)/.test(name) ? `the ${name}` : name);

/** The point a distance (radians) from London on a bearing (degrees), as longitude and latitude in radians. */
function along(bearing: number, far: number): [number, number] {
  const [lon, lat, b] = [HOME.lon * RAD, HOME.lat * RAD, bearing * RAD];
  const to = Math.asin(Math.sin(lat) * Math.cos(far) + Math.cos(lat) * Math.sin(far) * Math.cos(b));
  return [lon + Math.atan2(Math.sin(b) * Math.sin(far) * Math.cos(lat), Math.cos(far) - Math.sin(lat) * Math.sin(to)), to];
}
/** Great-circle bearing (degrees clockwise from north) and distance (radians) from London. */
function towards(lon: number, lat: number) {
  const [a, b, d] = [HOME.lat * RAD, lat * RAD, (lon - HOME.lon) * RAD];
  const bearing = Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) / RAD;
  return { bearing: (bearing + 360) % 360, far: Math.acos(Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(d)) };
}

export default async function mount(root: HTMLElement) {
  const globe = await makeGlobe().catch(() => null);
  if (!globe) {
    root.append(h('p', {}, 'This browser can’t draw Terraken’s globe.'));
    return;
  }
  play(root, globe);
}

function play(root: HTMLElement, globe: Globe) {
  const kind = h('b');
  const steps = h('span', { class: 't-steps', 'aria-hidden': 'true' });
  const bar = h('div', { class: 't-bar' }, kind, steps);
  const say = status();
  const ink = s('svg', { 'aria-hidden': 'true' });
  const stage = h('div', { class: 't-stage', tabindex: 0, role: 'application' }, globe.canvas);
  stage.append(ink);
  // The outlines are fetched while the globe turns. Until they come, or if they never do, its own picture shows.
  let atlas: Atlas | null = null;
  void makeAtlas(LOOK).then((made) => { atlas = made; ink.before(made.canvas); draw(); }, () => {});
  const main = h('button', { type: 'button', class: 't-main', onclick: () => press() });
  const unsure = h('button', { type: 'button', class: 't-unsure', onclick: () => giveUp() }, 'Not sure');
  root.append(h('div', { class: 't-app' }, bar, say, stage, main, unsure));

  let [w, tall] = [1, 1];
  let view: View = { lam: HOME.lon * RAD, phi: 38 * RAD, t: 0, zoom: 1, cx: 0, cy: 0 };
  let paint = new Map<number, RGB>();
  let press = () => {};
  let giveUp = () => {};
  // What the pointer and the keys do depends on the card in play.
  let hands: { down?(x: number, y: number): void; move?(x: number, y: number): void; up?(): void; key?(e: KeyboardEvent): boolean } = {};
  let refit = () => {};

  // ---------- drawing ----------
  let flying = false;
  function draw() {
    globe.draw(view);
    if (!atlas) return;
    const still = view.t === 1 && !flying;
    if (still) atlas.draw(view, w, tall, paint);
    atlas.canvas.classList.toggle('still', still);
  }
  const home = (): View => ({ lam: HOME.lon * RAD, phi: 38 * RAD, t: 0, zoom: Math.min(w, tall) / 2 - 6, cx: w / 2, cy: tall / 2 });
  let flight = 0;
  function fly(to: View, ms: number, after = () => {}, during = (_: number) => {}) {
    cancelAnimationFrame(flight);
    const from = view;
    const turn = wrap(to.lam - from.lam);
    const began = performance.now();
    const step = (now: number) => {
      const x = calm() ? 1 : Math.min(1, (now - began) / ms);
      const e = ease(x);
      view = { lam: from.lam + turn * e, phi: lerp(from.phi, to.phi, e), t: lerp(from.t, to.t, e), zoom: Math.exp(lerp(Math.log(from.zoom), Math.log(to.zoom), e)), cx: to.cx, cy: to.cy };
      if (x === 1) view = to;
      flying = x < 1;
      draw();
      during(x);
      if (x < 1) flight = requestAnimationFrame(step);
      else after();
    };
    step(began);
  }
  const flat = (lon: number, lat: number, zoom: number): View => ({ lam: lon * RAD, phi: lat * RAD, t: 1, zoom, cx: w / 2, cy: tall / 2 });
  const label = (text: string, x: number, y: number, kind = '') => {
    const room = text.length * 4.2 + 6;
    return s('text', { x: Math.max(room, Math.min(w - room, x)), y: Math.max(18, Math.min(tall - 8, y)), class: `t-name ${kind}` }, text);
  };

  // ---------- the globe at rest: it turns, and a drag spins it ----------
  let spin = 0;
  let turning = 0;
  let onScreen = true;
  let held = false;
  function turn() {
    cancelAnimationFrame(turning);
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      if (!held) {
        // Left alone it settles to a slow turn; a flung globe takes a moment to come back to it.
        spin += ((calm() ? 0 : 0.1) - spin) * Math.min(1, dt * 1.6);
        view = { ...view, lam: wrap(view.lam + spin * dt) };
      }
      draw();
      turning = onScreen && (!calm() || held || Math.abs(spin) > 0.01) ? requestAnimationFrame(step) : 0;
    };
    turning = requestAnimationFrame(step);
  }
  function rest() {
    let from: [number, number, number] | null = null;
    stage.dataset.mode = 'globe';
    stage.setAttribute('aria-label', 'Terraken’s globe. Turn it with the arrow keys.');
    hands = {
      down(x, y) { from = [x, y, performance.now()]; held = true; spin = 0; turn(); },
      move(x, y) {
        if (!from) return;
        const now = performance.now();
        const by = -(x - from[0]) / view.zoom;
        view = { ...view, lam: wrap(view.lam + by), phi: Math.max(-1.2, Math.min(1.2, view.phi + (y - from[1]) / view.zoom)) };
        spin = lerp(spin, (by / Math.max(8, now - from[2])) * 1000, 0.5);
        from = [x, y, now];
      },
      up() { from = null; held = false; },
      key(e) {
        const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
        if (!by) return false;
        view = { ...view, lam: wrap(view.lam + by[0]! * 0.15), phi: Math.max(-1.2, Math.min(1.2, view.phi + by[1]! * 0.15)) };
        draw();
        return true;
      },
    };
    refit = () => { view = { ...home(), lam: view.lam, phi: view.phi }; draw(); };
    turn();
  }

  // ---------- a run of six ----------
  let results: boolean[] = [];
  let deck: (() => void)[] = [];
  const learned = new Map<number, RGB>();
  function start() {
    cancelAnimationFrame(turning);
    results = [];
    learned.clear();
    const flicks = shuffle(FLICKS);
    // From home outwards: Europe, then two maps further off, with a flick after each.
    deck = [MAPS[0]!, ...shuffle(MAPS.slice(1)).slice(0, 2)].flatMap((map, i) => [() => tapCard(map), () => flickCard(flicks[i]!)]);
    next();
  }
  function next() {
    if (results.length === CARDS) return finish();
    ink.replaceChildren();
    paint = new Map();
    globe.paint(paint);
    marks();
    deck[results.length]!();
  }
  const marks = () => steps.replaceChildren(...Array.from({ length: CARDS }, (_, i) => h('i', { class: i < results.length ? (results[i] ? 'yes' : 'no') : i === results.length ? 'now' : '' })));
  function button(text: string, ready: boolean, action = () => {}) {
    main.textContent = text;
    main.setAttribute('aria-disabled', String(!ready));
    press = ready ? action : () => {};
  }
  function verdict(right: boolean, line: string, country: string) {
    results.push(right);
    learned.set(number(country), right ? KNOWN : MET);
    marks();
    hands = {};
    say.replaceChildren(h('b', { class: right ? 'yes' : 'no' }, right ? 'Right. ' : 'Not quite. '), line);
    unsure.style.visibility = 'hidden';
    button(results.length === CARDS ? 'See your globe' : 'Continue', true, next);
  }
  function finish() {
    const right = results.filter(Boolean).length;
    say.textContent = `${right} out of ${CARDS}. Green is what you knew, amber is what you’ve met.`;
    ink.replaceChildren();
    globe.paint(learned);
    unsure.style.visibility = 'hidden';
    button('Go again', true, start);
    hands = {};
    fly(home(), 1300, rest);
  }

  function tapCard(map: (typeof MAPS)[number]) {
    const [target, lon, lat] = pick(map.ask);
    const wanted = number(target);
    kind.textContent = 'Where it is';
    say.textContent = `Tap inside ${the(target)}.`;
    stage.dataset.mode = 'tap';
    stage.setAttribute('aria-label', 'A map with no names. Move the pointer with the arrow keys and press Enter to choose a country.');
    unsure.style.visibility = '';
    const frame = () => flat(map.lon, map.lat, w / (map.across * RAD));
    let spot: [number, number] | null = null;
    let chosen = 0;

    const show = (answered: boolean) => {
      paint = new Map(answered ? [[chosen, WRONG], [wanted, ANSWER]] : [[chosen, PICKED]]);
      paint.delete(0);
      globe.paint(paint);
      draw();
    };
    const answer = () => {
      const right = chosen === wanted;
      show(true);
      const [x, y] = place(lon * RAD, lat * RAD, view);
      ink.replaceChildren(label(target, x, y + 4, 'right'));
      if (!right && chosen && spot) ink.append(label(NAMES[chosen - 1]!, spot[0], Math.abs(spot[1] - y) < 18 ? y + 24 : spot[1] + 4));
      verdict(right, right ? `That’s ${the(target)}.` : chosen ? `You tapped ${the(NAMES[chosen - 1]!)}.` : `${target} is in green.`, target);
    };
    const choose = (x: number, y: number) => {
      const found = globe.country(view.lam + (x - view.cx) / view.zoom, unmerc(merc(view.phi) - (y - view.cy) / view.zoom));
      if (!found) return;
      chosen = found;
      spot = [x, y];
      ink.replaceChildren();
      show(false);
      button('Confirm', true, answer);
    };
    button('Confirm', false);
    giveUp = () => { chosen = 0; answer(); };
    refit = () => { view = frame(); ink.replaceChildren(); draw(); };
    hands = {};
    fly(frame(), view.t === 1 ? 900 : 1500, () => {
      let aim: [number, number] = [w / 2, tall / 2];
      hands = {
        down: choose,
        key(e) {
          const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (by) {
            aim = [Math.max(0, Math.min(w, aim[0] + by[0]! * 12)), Math.max(0, Math.min(tall, aim[1] + by[1]! * 12))];
            ink.replaceChildren(s('circle', { cx: aim[0], cy: aim[1], r: 8, class: 't-cross' }));
          } else if (e.key === 'Enter' || e.key === ' ') choose(...aim);
          else return false;
          return true;
        },
      };
    });
  }

  function flickCard([target, lon, lat, country]: (typeof FLICKS)[number]) {
    const truth = towards(lon, lat);
    kind.textContent = 'Which way';
    say.textContent = `You’re in ${HOME.name}. Flick towards ${target}.`;
    stage.dataset.mode = 'flick';
    stage.setAttribute('aria-label', `Flick from ${HOME.name} the way ${target} lies, or turn the line with the arrow keys and press Enter.`);
    unsure.style.visibility = '';
    button('Flick anywhere on the map', false);
    // Close in on London, with the place itself well off the map: the question is which way, not where.
    const close = () => flat(HOME.lon, HOME.lat, Math.max(w, tall) / (20 * RAD));
    // Then out to the globe with London facing you, where every way out of it is a straight line. For
    // a nearer place it stops closer in, with the globe filling the square.
    const far = Math.sin(truth.far);
    const out = (): View => {
      const whole = Math.min(w, tall) / 2 - 10;
      return { ...flat(HOME.lon, HOME.lat, far < 0.45 ? Math.hypot(w, tall) / 2 + 6 : whole), t: 0 };
    };
    const tip = (bearing: number, r: number) => [w / 2 + r * Math.sin(bearing * RAD), tall / 2 - r * Math.cos(bearing * RAD)] as const;
    const line = (bearing: number, r: number, look: string) => {
      const [x2, y2] = tip(bearing, r);
      return ['t-halo', look].map((kind) => s('line', { x1: w / 2, y1: tall / 2, x2, y2, class: kind }));
    };
    const dot = () => s('circle', { cx: w / 2, cy: tall / 2, r: 6.5, class: 't-start' });
    const from = () => [s('circle', { cx: w / 2, cy: tall / 2, r: 7, class: 't-ring' }), dot(), label(HOME.name, w / 2, tall / 2 + 26)];
    const reach = () => Math.min(w, tall) / 2 - 14;
    let aim: number | null = null;
    const pointing = (bearing: number, r: number) => ink.replaceChildren(...line(bearing, r, 't-ink'), dot());

    // The name goes past the end of the line, or to its side where the map stops first.
    const beside = (x: number, y: number) => (Math.cos(truth.bearing * RAD) > 0 ? [x, y - 14] : y + 25 < tall - 8 ? [x, y + 25] : [x + target.length * 4.2 + 16, y]) as [number, number];
    const land = (bearing: number | null) => {
      const turned = bearing === null ? 180 : ((bearing - truth.bearing + 540) % 360) - 180;
      const off = Math.round(Math.abs(turned));
      const right = Math.abs(turned) <= PASS;
      const show = () => {
        const long = far * view.zoom;
        const [x, y] = tip(truth.bearing, long);
        const parts: SVGElement[] = line(truth.bearing, long, 't-true');
        if (bearing !== null) {
          const [x2, y2] = tip(bearing, long);
          parts.push(...line(bearing, long, right ? 't-flown right' : 't-flown'));
          if (!right) {
            const [[ax, ay], [bx, by], [tx, ty]] = [tip(truth.bearing, 40), tip(bearing, 40), tip(truth.bearing + turned / 2, 60)];
            parts.push(s('path', { d: `M${ax} ${ay}A40 40 0 0 ${turned > 0 ? 1 : 0} ${bx} ${by}`, class: 't-off' }), label(`${off}°`, tx, ty + 5, 'off'), s('circle', { cx: x2, cy: y2, r: 5.5, class: 't-landed' }));
          }
        }
        ink.replaceChildren(...parts, s('circle', { cx: x, cy: y, r: 6, class: 't-answer' }), dot(), label(target, ...beside(x, y), 'right'));
      };
      globe.paint(new Map([[number(country), ANSWER]]));
      draw();
      show();
      refit = () => { view = out(); draw(); show(); };
      const km = (Math.round((truth.far * 6371) / 10) * 10).toLocaleString('en-GB');
      let words = `${target} is ${km} km that way.`;
      if (bearing !== null && right) words = `${off}° off. ${words}`;
      else if (bearing !== null) {
        const where = globe.country(...along(bearing, truth.far));
        words = `${off}° off. You’d have landed ${where ? `in ${the(NAMES[where - 1]!)}` : 'at sea'}.`;
      }
      verdict(right, words, country);
    };
    // The line runs on, straight, the way it was sent, while the map falls away behind it.
    const fire = (bearing: number | null, r: number) => {
      hands = {};
      giveUp = () => {};
      ink.replaceChildren(dot());
      fly(out(), 1500, () => land(bearing), (x) => {
        if (bearing === null) return;
        const edge = lerp(r, Math.max(r, reach()), 1 - (1 - Math.min(1, x * 4)) ** 2);
        pointing(bearing, lerp(edge, far * out().zoom, ease(Math.max(0, (x - 0.25) / 0.75))));
      });
    };
    giveUp = () => fire(null, 0);
    refit = () => { view = close(); ink.replaceChildren(...from()); draw(); };
    hands = {};
    fly(close(), 1100, () => {
      let start: [number, number] | null = null;
      let pulled = 0;
      ink.replaceChildren(...from());
      hands = {
        down(x, y) { start = [x, y]; aim = null; pulled = 0; },
        move(x, y) {
          if (!start) return;
          const [dx, dy] = [x - start[0], y - start[1]];
          pulled = Math.hypot(dx, dy);
          if (pulled < 4) return;
          aim = (Math.atan2(dx, -dy) / RAD + 360) % 360;
          pointing(aim, Math.min(reach(), pulled * 2));
        },
        up() {
          if (!start) return;
          start = null;
          if (pulled >= 16 && aim !== null) fire(aim, Math.min(reach(), pulled * 2));
          else ink.replaceChildren(...from());
        },
        key(e) {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            aim = ((aim ?? 0) + (e.key === 'ArrowLeft' ? -5 : 5) + 360) % 360;
            pointing(aim, reach());
          } else if (e.key === 'Enter' && aim !== null) fire(aim, reach());
          else return false;
          return true;
        },
      };
    });
  }

  // ---------- pointer, keys and size ----------
  const at = (e: PointerEvent) => { const box = stage.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top] as const; };
  stage.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    if (stage.dataset.mode !== 'tap') stage.setPointerCapture(e.pointerId);
    else return;
    hands.down?.(...at(e));
  });
  // A tap on a map waits for the click, so that a finger scrolling the page past it chooses nothing.
  stage.addEventListener('click', (e) => { if (stage.dataset.mode === 'tap') hands.down?.(...at(e as PointerEvent)); });
  stage.addEventListener('pointermove', (e) => hands.move?.(...at(e)));
  for (const end of ['pointerup', 'pointercancel']) stage.addEventListener(end, () => hands.up?.());
  stage.addEventListener('keydown', (e) => { if (hands.key?.(e)) e.preventDefault(); });

  new ResizeObserver(() => {
    const [width, height] = [stage.clientWidth, stage.clientHeight];
    if (!width || (width === w && height === tall)) return;
    [w, tall] = [width, height];
    ink.setAttribute('viewBox', `0 0 ${w} ${tall}`);
    globe.size(w, tall);
    refit();
  }).observe(stage);
  new IntersectionObserver(([entry]) => {
    onScreen = !!entry?.isIntersecting;
    if (onScreen && !turning && stage.dataset.mode === 'globe') turn();
  }).observe(stage);

  kind.textContent = 'Six cards';
  marks();
  say.textContent = 'Give it a spin, or start from home and work outwards.';
  unsure.style.visibility = 'hidden';
  button(`Start from the ${HOME.country}`, true, start);
  globe.paint(new Map([[number(HOME.country), KNOWN]]));
  refit = () => { view = home(); draw(); };
  rest();
}
