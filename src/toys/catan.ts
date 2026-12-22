import { h, s, shuffle, status } from './lib/el';

// The standard 19-hex island, with the app's names for things. Its hexagons, their colours (toys.css)
// and numbers that grow with the odds of rolling them all follow the app's own drawing code.
const LAND = [...Array(4).fill('Lumber'), ...Array(4).fill('Grain'), ...Array(4).fill('Wool'), ...Array(3).fill('Brick'), ...Array(3).fill('Ore'), 'Desert'] as string[];
const TOKENS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
const ROWS = [3, 4, 5, 4, 3];
const R = 40;
const W = Math.sqrt(3) * R;
/** How many of the 36 throws of two dice give a number. */
const pips = (n: number) => 6 - Math.abs(7 - n);
const DIE = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export default function mount(root: HTMLElement) {
  const say = status();
  const svg = s('svg', { viewBox: '-184 -164 368 328', class: 'c-board', role: 'img', 'aria-label': 'A shuffled Catan board' });
  const dice = h('span', { class: 'c-dice', 'aria-hidden': 'true' });
  const roll = h('button', { type: 'button', class: 'toy-go', onclick: throwDice }, 'Roll the dice');
  const deal = h('button', { type: 'button', class: 'toy-quiet', onclick: shuffleBoard }, 'New island');
  root.append(svg, h('div', { class: 'c-line' }, dice, say), h('div', { class: 'toy-row' }, roll, deal));

  let hexes: { land: string; token: number; node: SVGGElement }[] = [];
  function shuffleBoard() {
    const land = shuffle(LAND);
    const tokens = shuffle(TOKENS);
    svg.replaceChildren();
    hexes = [];
    let i = 0;
    ROWS.forEach((n, row) => {
      for (let col = 0; col < n; col++) {
        const [x, y] = [(col - (n - 1) / 2) * W, (row - 2) * R * 1.5];
        const kind = land[i++]!;
        const token = kind === 'Desert' ? 0 : tokens.pop()!;
        const corners = Array.from({ length: 6 }, (_, k) => [x + R * Math.sin((k * Math.PI) / 3), y - R * Math.cos((k * Math.PI) / 3)].map((v) => v.toFixed(1)).join(',')).join(' ');
        const node = s('g', { class: `c-hex ${kind.toLowerCase()}`, style: `--i:${i}` },
          s('polygon', { points: corners }),
          s('text', { x, y: y + (token ? 14 : 4), class: 'c-land' }, kind),
          ...(token ? [s('text', { x, y: y - 4, style: `font-size:${(10.5 * Math.sqrt(pips(token))).toFixed(1)}px` }, String(token)), s('text', { x, y: y + 25, class: 'c-pips' }, '·'.repeat(pips(token)))] : []));
        svg.append(node);
        hexes.push({ land: kind, token, node });
      }
    });
    dice.textContent = '';
    say.textContent = 'Roll to see what the island gives you.';
  }
  function throwDice() {
    const [a, b] = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    const total = a + b;
    dice.textContent = DIE[a - 1]! + DIE[b - 1]!;
    const hit = hexes.filter((x) => x.token === total);
    for (const x of hexes) x.node.classList.toggle('hit', hit.includes(x));
    svg.classList.add('rolled');
    say.textContent = total === 7 ? '7. The robber moves.' : `${total}. ${hit.map((x) => x.land).join(' and ')}.`;
  }
  shuffleBoard();
}
