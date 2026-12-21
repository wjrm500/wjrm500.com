import { h, s, shuffle, status } from './lib/el';

// The standard 19-hex island: four each of wood, wheat and sheep, three each of brick and ore, one desert.
const LAND = ['Wood', 'Wood', 'Wood', 'Wood', 'Wheat', 'Wheat', 'Wheat', 'Wheat', 'Sheep', 'Sheep', 'Sheep', 'Sheep', 'Brick', 'Brick', 'Brick', 'Ore', 'Ore', 'Ore', 'Desert'];
const TOKENS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
const ROWS = [3, 4, 5, 4, 3];
const R = 40;
const W = Math.sqrt(3) * R;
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
          s('text', { x, y: y - 14, class: 'c-land' }, kind),
          ...(token ? [s('circle', { cx: x, cy: y + 8, r: 13 }), s('text', { x, y: y + 13.5, class: `c-token${token === 6 || token === 8 ? ' hot' : ''}` }, String(token))] : []));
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
