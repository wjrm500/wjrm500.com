import { calm, h, status } from './lib/el';
import data from './data/gramlet.json';
import MARLING from './art/marling.svg?raw';

// Gramlet's own rules on a smaller board: start on the edge, claim a neighbour (diagonals count),
// spell a word from any of the letters you hold. Six letters or more earn a bonus.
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
const points = (n: number) => `${n} point${n === 1 ? '' : 's'}`;

export default function mount(root: HTMLElement) {
  let game = Math.floor(Math.random() * data.boards.length);
  let held: number[] = [];
  let typed: number[] = [];
  let played: { word: string; points: number }[] = [];
  let phase: 'start' | 'claim' | 'spell' | 'done' = 'start';

  // Marling, who explains the first game in Gramlet, does the same here. `data-mood` picks his face.
  const marling = h('div', { class: 'g-marling', 'aria-hidden': 'true' });
  marling.innerHTML = MARLING;
  const say = status();
  const more = h('p');
  const grid = h('div', { class: 'g-grid', role: 'group', 'aria-label': 'Letter grid' });
  const cells = Array.from({ length: SIZE * SIZE }, (_, i) => h('button', { type: 'button', onclick: () => claim(i) }));
  grid.append(...cells);
  const word = h('p', { class: 'g-word', 'aria-live': 'polite' });
  const slots = Array.from({ length: TURNS + 1 }, (_, i) => h('button', { type: 'button', onclick: () => (typed.includes(i) ? untype(i) : type(i)) }));
  const bank = h('div', { class: 'g-bank', role: 'group', 'aria-label': 'Your letters' }, ...slots);
  const submit = h('button', { type: 'button', class: 'toy-go', onclick: play }, 'Play word');
  const clear = h('button', { type: 'button', class: 'toy-quiet', onclick: () => { if (phase === 'spell') { typed = []; draw(); } } }, 'Clear');
  const skip = h('button', { type: 'button', class: 'toy-quiet', onclick: () => { if (phase === 'spell') endTurn(''); } }, 'Skip');
  const again = h('button', { type: 'button', class: 'toy-go', onclick: next }, 'New grid');
  const actions = h('div', { class: 'toy-row' }, submit, clear, skip, again);
  const list = h('ol', { class: 'g-played', 'aria-label': 'Words played' });
  root.append(h('div', { class: 'g-table' }, grid,
    h('div', { class: 'g-side' },
      h('div', { class: 'g-guide' }, marling, h('div', { class: 'g-tip' }, say, more)),
      h('div', { class: 'g-hand' }, word, bank, actions), list)));

  const board = () => data.boards[game]!;
  const letter = (i: number) => board().letters[i]!;
  const total = () => played.reduce((sum, p) => sum + p.points, 0);
  function tip(mood: string, title: string, body: string) {
    marling.dataset.mood = mood;
    say.textContent = title;
    more.textContent = body;
  }

  function claim(i: number) {
    if (phase === 'spell') return type(held.indexOf(i));
    if (phase === 'start' && onEdge(i)) {
      held = [i];
      phase = 'claim';
      tip('point', 'Now claim a letter next to it', 'Diagonals count, and it unlocks more of the grid.');
    } else if (phase === 'claim' && !held.includes(i) && held.some((x) => near(x, i))) {
      held.push(i);
      phase = 'spell';
      tip('happy', `Turn ${played.length + 1} of ${TURNS}: spell a word`, 'Use any of the letters you hold. Longer words score more.');
    }
    draw();
  }

  function type(i: number) {
    if (phase !== 'spell' || i < 0 || i >= held.length || typed.includes(i)) return;
    typed.push(i);
    draw();
  }

  function untype(i: number) {
    typed = typed.filter((x) => x !== i);
    draw();
  }

  function play() {
    if (phase !== 'spell') return;
    const w = typed.map((i) => letter(held[i]!)).join('');
    if (w.length < 2) tip('think', 'Two letters or more', 'Tap the tiles you hold to spell.');
    else if (played.some((p) => p.word === w)) tip('think', `You’ve played ${w.toUpperCase()}`, 'Each word counts once.');
    else if (!words.has(w)) tip('think', `No ${w.toUpperCase()} in this grid’s list`, 'No harm done. Try another.');
    else return endTurn(w);
    typed = [];
    draw();
    if (!calm()) word.animate([0, -6, 6, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 300);
  }

  function endTurn(w: string) {
    played.push({ word: w, points: w ? score(w) : 0 });
    typed = [];
    phase = played.length === TURNS ? 'done' : 'claim';
    if (phase === 'done') tip('cheer', `${total()} out of a possible ${board().best}`, 'The real grid is 8x8, and new every day.');
    else tip(w.length > 3 ? 'cheer' : w ? 'happy' : 'think', w ? `${w.toUpperCase()}: ${points(score(w))}` : 'Skipped', 'Claim another letter next to any of yours.');
    draw();
  }

  function next() {
    game = (game + 1) % data.boards.length;
    held = [];
    typed = [];
    played = [];
    phase = 'start';
    tip('point', 'Tap an edge letter to start', 'Each letter you claim unlocks the ones next to it.');
    draw();
  }

  // Tiles stay in the page and are only relabelled, so the keyboard never loses its place. For the
  // same reason a tile that can't be used is marked with aria-disabled and not disabled outright.
  function set(tile: HTMLButtonElement, text: string, look: string, ready: boolean, name: string) {
    tile.textContent = text;
    tile.className = look;
    tile.setAttribute('aria-disabled', String(!ready));
    tile.setAttribute('aria-label', name);
    tile.tabIndex = ready || tile === document.activeElement ? 0 : -1;
  }
  function draw() {
    grid.classList.toggle('active', phase === 'start' || phase === 'claim');
    cells.forEach((cell, i) => {
      const mine = held.includes(i);
      const reachable = held.some((x) => near(x, i));
      const seen = phase === 'done' || onEdge(i) || mine || reachable;
      const open = phase === 'start' ? onEdge(i) : phase === 'claim' && !mine && reachable;
      set(cell, seen ? letter(i) : '🔒', mine ? 'mine' : !seen ? 'fog' : open ? 'open' : '', open || (phase === 'spell' && mine && !typed.includes(held.indexOf(i))), seen ? `${letter(i).toUpperCase()}${mine ? ', yours' : ''}` : 'Hidden letter');
    });
    slots.forEach((slot, i) => {
      const has = i < held.length;
      const used = typed.includes(i);
      set(slot, has ? letter(held[i]!) : '', !has ? 'empty' : used ? 'used' : '', has && phase === 'spell', has ? `${letter(held[i]!).toUpperCase()}${used ? ', in your word' : ''}` : 'Empty slot');
    });
    word.textContent = typed.map((i) => letter(held[i]!)).join('') || (phase === 'spell' ? 'Tap your letters' : phase === 'claim' && played.length ? `${points(total())} so far` : 'Your letters');
    word.classList.toggle('waiting', !typed.length);
    for (const b of [submit, clear, skip]) {
      b.hidden = phase === 'done';
      b.setAttribute('aria-disabled', String(phase !== 'spell' || (b !== skip && !typed.length)));
    }
    again.hidden = phase !== 'done';
    list.replaceChildren(
      ...Array.from({ length: TURNS }, (_, i) => {
        const p = played[i];
        return h('li', { class: p ? '' : 'empty' }, p && h('span', {}, p.word || '–'), p && h('b', {}, String(p.points)));
      }),
    );
  }

  root.addEventListener('keydown', (e) => {
    if (phase !== 'spell' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Backspace') { typed.pop(); draw(); }
    else if (/^[a-z]$/i.test(e.key)) type(held.findIndex((cell, i) => letter(cell) === e.key.toLowerCase() && !typed.includes(i)));
  });
  next();
}
