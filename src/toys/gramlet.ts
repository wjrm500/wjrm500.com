import { h, status } from './lib/el';
import data from './data/gramlet.json';

// Gramlet's own rules on a smaller board: start on the edge, claim a neighbour (diagonals count),
// spell the best word you can from every letter you hold. Six letters or more earn a bonus.
const SIZE = 5;
const TURNS = 5;
const words = new Set<string>();
for (const [length, joined] of Object.entries(data.words)) {
  for (let i = 0; i < joined.length; i += +length) words.add(joined.slice(i, i + +length));
}
const score = (word: string) => word.length + (word.length >= 6 ? 1 : 0);
const near = (a: number, b: number) =>
  a !== b && Math.abs((a % SIZE) - (b % SIZE)) < 2 && Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)) < 2;
const onEdge = (i: number) => i < SIZE || i >= SIZE * (SIZE - 1) || i % SIZE === 0 || i % SIZE === SIZE - 1;

export default function mount(root: HTMLElement) {
  let game = Math.floor(Math.random() * data.boards.length);
  let held: number[] = [];
  let typed: number[] = [];
  let played: { word: string; points: number }[] = [];
  let phase: 'start' | 'claim' | 'spell' | 'done' = 'start';

  const say = status();
  const grid = h('div', { class: 'g-grid', role: 'group', 'aria-label': 'Letter grid' });
  const cells = Array.from({ length: SIZE * SIZE }, (_, i) => h('button', { type: 'button', onclick: () => claim(i) }));
  grid.append(...cells);
  const word = h('p', { class: 'g-word', 'aria-live': 'polite' });
  const bank = h('div', { class: 'g-bank' });
  const submit = h('button', { type: 'button', class: 'toy-go', onclick: play }, 'Play word');
  const clear = h('button', { type: 'button', class: 'toy-quiet', onclick: () => { typed = []; draw(); } }, 'Clear');
  const skip = h('button', { type: 'button', class: 'toy-quiet', onclick: () => endTurn('') }, 'Skip');
  const again = h('button', { type: 'button', class: 'toy-go', onclick: next }, 'New grid');
  const controls = h('div', { class: 'toy-row' }, submit, clear, skip, again);
  const list = h('ol', { class: 'g-played' });
  const rules = h('ol', { class: 'g-rules' },
    h('li', {}, 'Claim a letter next to one of yours.'),
    h('li', {}, 'Spell a word from any letters you hold.'),
    h('li', {}, 'Longer words score more. Five turns.'));
  root.append(say, h('div', { class: 'g-table' }, grid, h('div', { class: 'g-side' }, rules, word, bank, controls, list)));

  const board = () => data.boards[game]!;
  const letter = (i: number) => board().letters[i]!;
  const total = () => played.reduce((sum, p) => sum + p.points, 0);

  function claim(i: number) {
    if (phase === 'start' && onEdge(i)) {
      held = [i];
      phase = 'claim';
      say.textContent = 'Now claim a letter next to it.';
    } else if (phase === 'claim' && !held.includes(i) && held.some((x) => near(x, i))) {
      held.push(i);
      phase = 'spell';
      say.textContent = `Turn ${played.length + 1} of ${TURNS}. Spell the longest word you can.`;
    }
    draw();
  }

  function play() {
    const w = typed.map((i) => letter(held[i]!)).join('');
    if (w.length < 2) say.textContent = 'Words need at least two letters.';
    else if (played.some((p) => p.word === w)) say.textContent = `You’ve already played ${w.toUpperCase()}.`;
    else if (!words.has(w)) say.textContent = `${w.toUpperCase()} isn’t in this grid’s word list. No penalty.`;
    else return endTurn(w);
    typed = [];
    draw();
  }

  function endTurn(w: string) {
    played.push({ word: w, points: w ? score(w) : 0 });
    typed = [];
    phase = played.length === TURNS ? 'done' : 'claim';
    say.textContent =
      phase === 'done'
        ? `${total()} out of a possible ${board().best}.`
        : `${w ? `${w.toUpperCase()}, ${score(w)} points. ` : ''}Claim another letter.`;
    draw();
  }

  function next() {
    game = (game + 1) % data.boards.length;
    held = [];
    typed = [];
    played = [];
    phase = 'start';
    say.textContent = 'Tap any letter on the edge to start.';
    draw();
  }

  function draw() {
    cells.forEach((cell, i) => {
      const mine = held.includes(i);
      const reachable = held.some((x) => near(x, i));
      const seen = phase === 'done' || onEdge(i) || mine || reachable;
      const open = phase === 'start' ? onEdge(i) : phase === 'claim' && !mine && reachable;
      cell.textContent = seen ? letter(i).toUpperCase() : '';
      cell.className = [mine && 'mine', !seen && 'fog', open && 'open'].filter(Boolean).join(' ');
      cell.disabled = !open;
      cell.setAttribute('aria-label', seen ? `${letter(i).toUpperCase()}${mine ? ', yours' : ''}` : 'Hidden letter');
    });
    word.textContent = typed.map((i) => letter(held[i]!)).join('').toUpperCase();
    word.hidden = phase !== 'spell';
    bank.replaceChildren(
      ...held.map((cell, i) =>
        h('button', {
          type: 'button',
          disabled: phase !== 'spell' || typed.includes(i),
          onclick: () => { typed.push(i); draw(); },
        }, letter(cell).toUpperCase()),
      ),
    );
    for (const b of [submit, clear, skip]) b.hidden = phase !== 'spell';
    rules.hidden = played.length > 0 || phase === 'spell';
    again.hidden = phase !== 'done';
    list.replaceChildren(
      ...played.map((p) => h('li', {}, h('span', {}, p.word ? p.word.toUpperCase() : 'Skipped'), h('b', {}, String(p.points)))),
    );
  }

  next();
}
