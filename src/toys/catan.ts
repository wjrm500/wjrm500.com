import { calm, h, s, shuffle, status, wait } from './lib/el';

// The opening of a game: pick two corners, then see what ten rolls bring. The standard 19-hex island,
// with the app's names for things. Its hexagons, their colours (toys.css), numbers that grow with the
// odds of rolling them and square villages all follow the app's own drawing code.
const CARDS = ['Brick', 'Grain', 'Lumber', 'Ore', 'Wool'];
const LAND = [...Array(4).fill('Lumber'), ...Array(4).fill('Grain'), ...Array(4).fill('Wool'), ...Array(3).fill('Brick'), ...Array(3).fill('Ore'), 'Desert'] as string[];
const TOKENS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
const ROWS = [3, 4, 5, 4, 3];
const R = 40;
const W = Math.sqrt(3) * R;
const ROLLS = 10;
/** How many of the 36 throws of two dice give a number. */
const pips = (n: number) => 6 - Math.abs(7 - n);
const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const throwOne = () => 1 + Math.floor(Math.random() * 6);

interface Hex { land: string; token: number; node: SVGGElement }
interface Corner { x: number; y: number; hexes: Hex[]; node: SVGGElement }

export default function mount(root: HTMLElement) {
  const say = status();
  const svg = s('svg', { viewBox: '-184 -168 368 336', class: 'c-board', role: 'group', 'aria-label': 'Catan island. Arrow keys move between corners, Enter builds a village.' });
  const dice = [h('span', { class: 'c-die' }), h('span', { class: 'c-die' })];
  const go = h('button', { type: 'button', class: 'toy-go' });
  const other = h('button', { type: 'button', class: 'toy-quiet' });
  const hand = CARDS.map((land) => ({ land, count: h('b', {}, '0') }));
  const cards = hand.map(({ land, count }) => h('li', { class: land.toLowerCase() }, land, count));
  root.append(svg,
    h('div', { class: 'c-line' }, h('span', { class: 'c-dice', 'aria-hidden': 'true' }, ...dice), say),
    h('ul', { class: 'c-hand', 'aria-label': 'Your cards' }, ...cards),
    h('div', { class: 'toy-row' }, go, other));

  let hexes: Hex[] = [];
  let corners: Corner[] = [];
  let mine: Corner[] = [];
  let rolled: number[] = [];
  let busy = false;

  const apart = (a: Corner, b: Corner) => Math.hypot(a.x - b.x, a.y - b.y);
  /** Villages need at least one empty corner between them. */
  const free = (c: Corner) => mine.every((m) => apart(m, c) > R * 1.1);
  const earned = (c: Corner, n: number) => c.hexes.filter((x) => x.token === n).length;
  const haul = (c: Corner) => rolled.reduce((sum, n) => sum + earned(c, n), 0);

  function newIsland() {
    const land = shuffle(LAND);
    const tokens = shuffle(TOKENS);
    const found = new Map<string, Corner>();
    hexes = [];
    svg.replaceChildren();
    ROWS.forEach((n, row) => {
      for (let col = 0; col < n; col++) {
        const [x, y] = [(col - (n - 1) / 2) * W, (row - 2) * R * 1.5];
        const kind = land[hexes.length]!;
        const token = kind === 'Desert' ? 0 : tokens.pop()!;
        const points = Array.from({ length: 6 }, (_, k): [number, number] => [x + R * Math.sin((k * Math.PI) / 3), y - R * Math.cos((k * Math.PI) / 3)]);
        const node = s('g', { class: `c-hex ${kind.toLowerCase()}`, style: `--i:${hexes.length}` },
          s('polygon', { points: points.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ') }),
          s('text', { x, y: y + (token ? 14 : 4), class: 'c-land' }, kind),
          ...(token ? [s('text', { x, y: y - 4, style: `font-size:${(10.5 * Math.sqrt(pips(token))).toFixed(1)}px` }, String(token)), s('text', { x, y: y + 25, class: 'c-pips' }, '·'.repeat(pips(token)))] : []));
        const hex = { land: kind, token, node };
        svg.append(node);
        hexes.push(hex);
        for (const [px, py] of points) {
          const key = `${Math.round(px)},${Math.round(py)}`;
          if (!found.has(key)) found.set(key, { x: px, y: py, hexes: [], node: s('g') });
          found.get(key)!.hexes.push(hex);
        }
      }
    });
    corners = [...found.values()];
    settle();
  }

  // ---------- two villages ----------
  function settle() {
    mine = [];
    rolled = [];
    for (const c of corners) {
      c.node.remove();
      c.node = s('g', {
        class: 'c-corner', role: 'button', tabindex: -1,
        'aria-label': `Corner: ${c.hexes.map((x) => (x.token ? `${x.land} ${x.token}` : x.land)).join(', ')}`,
        onclick: () => build(c),
        onkeydown: (e: KeyboardEvent) => steer(e, c),
      }, s('circle', { cx: c.x, cy: c.y, r: 19 }), s('rect', { x: c.x - 9, y: c.y - 9, width: 18, height: 18 }));
      svg.append(c.node);
    }
    corners[0]!.node.setAttribute('tabindex', '0');
    svg.classList.remove('rolled');
    for (const x of hexes) x.node.classList.remove('hit');
    for (const die of dice) face(die, 0);
    count();
    say.textContent = 'Build a village! Tap a corner.';
    buttons('Roll the dice', false, 'New island', newIsland);
  }
  function build(c: Corner) {
    if (mine.length === 2 || !free(c)) return;
    mine.push(c);
    c.node.classList.add('village');
    for (const x of corners) if (!mine.includes(x) && (mine.length === 2 || !free(x))) x.node.remove();
    if (mine.length === 1) {
      say.textContent = 'Now a second. Bigger numbers come up more.';
      return;
    }
    say.textContent = `Ten rolls. Your corners’ numbers win you cards.`;
    buttons('Roll the dice', true, 'New island', newIsland);
  }
  function steer(e: KeyboardEvent, from: Corner) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      build(from);
      if (mine.length === 2) go.focus();
      return;
    }
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!way) return;
    e.preventDefault();
    const ahead = corners
      .filter((c) => c.node.isConnected && (c.x - from.x) * way[0]! + (c.y - from.y) * way[1]! > 5)
      .sort((a, b) => apart(a, from) - apart(b, from) || a.y - b.y)[0];
    if (!ahead) return;
    from.node.setAttribute('tabindex', '-1');
    ahead.node.setAttribute('tabindex', '0');
    ahead.node.focus();
  }

  // ---------- ten rolls ----------
  async function roll() {
    if (busy) return;
    busy = true;
    svg.classList.remove('rolled');
    if (!calm()) for (let i = 0; i < 6; i++) {
      for (const die of dice) face(die, throwOne());
      await wait(60);
    }
    const [a, b] = [throwOne(), throwOne()];
    const n = a + b;
    face(dice[0]!, a);
    face(dice[1]!, b);
    rolled.push(n);
    for (const x of hexes) x.node.classList.toggle('hit', x.token === n);
    svg.classList.add('rolled');
    const won = mine.flatMap((c) => c.hexes.filter((x) => x.token === n).map((x) => x.land));
    count(won);
    say.textContent = n === 7 ? '7. The robber comes, so no cards.' : won.length ? `${n}. You get ${list(won)}.` : `${n}. Nothing for you.`;
    if (rolled.length === ROLLS) finish();
    else buttons(`Roll again (${ROLLS - rolled.length} left)`, true, 'New island', newIsland);
    busy = false;
  }
  const list = (won: string[]) => [...new Set(won)].map((land) => `${won.filter((x) => x === land).length} ${land}`).join(' and ');
  function finish() {
    const total = mine.reduce((sum, c) => sum + haul(c), 0);
    let best = 0;
    for (const a of corners) for (const b of corners) if (apart(a, b) > R * 1.1) best = Math.max(best, haul(a) + haul(b));
    const cardsWon = `${total} card${total === 1 ? '' : 's'}`;
    say.textContent = total === best ? `${cardsWon}. No two corners did better!` : `${cardsWon}. The best two corners got ${best}.`;
    buttons('New island', true, 'Same island', settle, newIsland);
  }

  // ---------- drawing ----------
  function buttons(text: string, ready: boolean, second: string, onSecond: () => void, onGo: () => void = () => void roll()) {
    go.textContent = text;
    go.setAttribute('aria-disabled', String(!ready));
    go.onclick = () => { if (ready) onGo(); };
    other.textContent = second;
    other.onclick = () => { if (!busy) onSecond(); };
  }
  function count(fresh: string[] = []) {
    hand.forEach(({ land, count: n }, i) => {
      const held = mine.reduce((sum, c) => sum + rolled.reduce((t, r) => t + c.hexes.filter((x) => x.land === land && x.token === r).length, 0), 0);
      n.textContent = String(held);
      cards[i]!.classList.toggle('none', !held);
      if (fresh.includes(land) && !calm()) cards[i]!.animate([{ transform: 'translateY(-0.5rem) scale(1.08)' }, { transform: 'none' }], { duration: 350, easing: 'ease-out' });
    });
  }
  function face(die: HTMLElement, n: number) {
    die.replaceChildren(...Array.from({ length: 9 }, (_, i) => h('i', { class: n && PIPS[n - 1]!.includes(i) ? 'on' : '' })));
  }
  newIsland();
}
