import { calm, h, status, wait } from './lib/el';

// Club names are ones Soccer Simulation invented; you can see them in the screenshot on its page.
const CLUBS = ['Ocnești-Jiu', 'Bălanele', 'Murcenești', 'Iloiu', 'Piatra-Oltenii', 'Curzicang', 'Negredea'];
interface Club { name: string; skill: number; won: number; drawn: number; lost: number; scored: number; conceded: number; row: HTMLTableRowElement }
const points = (c: Club) => c.won * 3 + c.drawn;
const diff = (c: Club) => c.scored - c.conceded;

/** Goals from a Poisson draw, the usual first guess at how football scores behave. */
function goals(mean: number) {
  let n = 0;
  for (let p = Math.random(), limit = Math.exp(-mean); p > limit; p *= Math.random()) n++;
  return n;
}

/** Each club meets each other once, by the circle method; the second half swaps home and away. */
export function fixtures(n: number): [number, number][][] {
  const ring = Array.from({ length: n - 1 }, (_, i) => i + 1);
  const half: [number, number][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const order = [0, ...ring];
    half.push(Array.from({ length: n / 2 }, (_, i) => (r % 2 ? [order[n - 1 - i]!, order[i]!] : [order[i]!, order[n - 1 - i]!])));
    ring.push(ring.shift()!);
  }
  return [...half, ...half.map((round) => round.map(([a, b]): [number, number] => [b, a]))];
}

export default function mount(root: HTMLElement) {
  const say = status();
  const field = h('input', { type: 'text', id: 'club-name', maxlength: 18, value: 'Harrogate', autocomplete: 'off' });
  const go = h('button', { type: 'submit', class: 'toy-go' }, 'Simulate');
  const form = h('form', { class: 'f-form', onsubmit: (e: Event) => { e.preventDefault(); void season(); } },
    h('label', { for: 'club-name' }, 'Add custom club'), field, go);
  const body = h('tbody');
  const table = h('table', { class: 'f-table' },
    h('thead', {}, h('tr', {}, ...['#', 'Name', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'Pts'].map((t) => h('th', { scope: 'col' }, t)))), body);
  root.append(form, h('div', { class: 'f-panel' }, h('p', { class: 'f-head' }, 'Standings'), table), say);

  let clubs: Club[] = [];
  function reset() {
    const name = field.value.trim() || 'Harrogate';
    clubs = [name, ...CLUBS].map((n) => ({ name: n, skill: 0.75 + Math.random() * 1.1, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0, row: h('tr') }));
    clubs[0]!.row.className = 'mine';
    body.replaceChildren(...clubs.map((c) => c.row));
  }

  function draw() {
    const before = new Map(clubs.map((c) => [c, c.row.offsetTop]));
    const order = [...clubs].sort((a, b) => points(b) - points(a) || diff(b) - diff(a) || b.scored - a.scored || b.skill - a.skill);
    order.forEach((c, i) => {
      c.row.replaceChildren(...[i + 1, c.name, c.won, c.drawn, c.lost, c.scored, c.conceded, String(diff(c)).replace('-', '−'), points(c)].map(String).map((t) => h('td', {}, t)));
      body.append(c.row);
    });
    if (!calm()) for (const c of clubs) {
      const shift = before.get(c)! - c.row.offsetTop;
      if (shift) c.row.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
    }
    return order;
  }

  async function season() {
    go.disabled = field.disabled = true;
    reset();
    const mine = clubs[0]!;
    let order = draw();
    for (const [r, round] of fixtures(clubs.length).entries()) {
      for (const [a, b] of round) {
        const [home, away] = [clubs[a]!, clubs[b]!];
        const [x, y] = [goals((1.5 * home.skill) / away.skill), goals((1.15 * away.skill) / home.skill)];
        for (const [club, by, against] of [[home, x, y], [away, y, x]] as const) {
          club.scored += by;
          club.conceded += against;
          club[by > against ? 'won' : by === against ? 'drawn' : 'lost']++;
        }
        if (home === mine || away === mine) say.replaceChildren(`Week ${r + 1}`, h('span', {}, home.name), h('b', {}, `${x} – ${y}`), h('span', {}, away.name));
      }
      order = draw();
      await wait(calm() ? 0 : 480);
    }
    const place = order.indexOf(mine) + 1;
    say.textContent = place === 1 ? `${mine.name} win the league with ${points(mine)} points!` : `${mine.name} finish ${['', '', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][place]}. ${order[0]!.name} are champions.`;
    go.disabled = field.disabled = false;
    go.textContent = 'Simulate again';
  }

  reset();
  draw();
  say.textContent = 'Eight clubs, fourteen weeks.';
}
