import { calm, h, status, wait } from './lib/el';

// Club names are ones Soccer Simulation invented; you can see them in the screenshot on its page.
const CLUBS = ['Ocnești-Jiu', 'Bălanele', 'Murcenești', 'Iloiu', 'Piatra-Oltenii', 'Curzicang', 'Negredea'];
interface Club { name: string; skill: number; played: number; diff: number; points: number; row: HTMLTableRowElement }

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
  const go = h('button', { type: 'submit', class: 'toy-go' }, 'Play a season');
  const form = h('form', { class: 'f-form', onsubmit: (e: Event) => { e.preventDefault(); void season(); } },
    h('label', { for: 'club-name' }, 'Name your club'), field, go);
  const body = h('tbody');
  const table = h('table', { class: 'f-table' },
    h('thead', {}, h('tr', {}, ...['#', 'Club', 'P', 'GD', 'Pts'].map((t) => h('th', { scope: 'col' }, t)))), body);
  root.append(form, say, table);

  let clubs: Club[] = [];
  function reset() {
    const name = field.value.trim() || 'Harrogate';
    clubs = [name, ...CLUBS].map((n) => ({ name: n, skill: 0.75 + Math.random() * 1.1, played: 0, diff: 0, points: 0, row: h('tr') }));
    clubs[0]!.row.className = 'mine';
    body.replaceChildren(...clubs.map((c) => c.row));
  }

  function draw() {
    const before = new Map(clubs.map((c) => [c, c.row.offsetTop]));
    const order = [...clubs].sort((a, b) => b.points - a.points || b.diff - a.diff || b.skill - a.skill);
    order.forEach((c, i) => {
      c.row.replaceChildren(...[String(i + 1), c.name, String(c.played), (c.diff > 0 ? '+' : '') + String(c.diff).replace('-', '−'), String(c.points)].map((t) => h('td', {}, t)));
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
        home.played++; away.played++;
        home.diff += x - y; away.diff += y - x;
        home.points += x > y ? 3 : x === y ? 1 : 0;
        away.points += y > x ? 3 : x === y ? 1 : 0;
        if (home === mine || away === mine) say.textContent = `Week ${r + 1}: ${home.name} ${x} – ${y} ${away.name}`;
      }
      order = draw();
      await wait(calm() ? 0 : 480);
    }
    const place = order.indexOf(mine) + 1;
    say.textContent = place === 1 ? `${mine.name} win the league with ${mine.points} points!` : `${mine.name} finish ${['', '', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][place]}. ${order[0]!.name} are champions.`;
    go.disabled = field.disabled = false;
    go.textContent = 'Play another';
  }

  reset();
  draw();
  say.textContent = 'Eight clubs, fourteen weeks.';
}
