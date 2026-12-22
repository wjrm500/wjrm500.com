import { calm, h, s, status, wait } from './lib/el';
import data from './data/gramlet.json';
import MARLING from './art/marling.svg?raw';

// Gramlet's own rules on a smaller board: start on the edge, claim a neighbour (diagonals count),
// spell a word from any of the letters you hold. Six letters or more earn a bonus.
const SIZE = 5;
const TURNS = 5;
/** How long to sit on a turn before the hint, in milliseconds. */
const STUCK = 12000;
const words = new Set<string>();
for (const [length, joined] of Object.entries(data.words)) {
  for (let i = 0; i < joined.length; i += +length) words.add(joined.slice(i, i + +length));
}
const longestFirst = [...words].sort((a, b) => b.length - a.length);
const score = (word: string) => word.length + (word.length >= 6 ? 1 : 0);
const near = (a: number, b: number) =>
  a !== b && Math.abs((a % SIZE) - (b % SIZE)) < 2 && Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)) < 2;
const onEdge = (i: number) => i < SIZE || i >= SIZE * (SIZE - 1) || i % SIZE === 0 || i % SIZE === SIZE - 1;
const spells = (word: string, letters: string) => {
  let left = letters;
  for (const letter of word) {
    if (!left.includes(letter)) return false;
    left = left.replace(letter, '');
  }
  return true;
};

// The app's own marks for its three buttons.
const ICONS = {
  Delete: 'M22 3H7c-.69 0-1.3.35-1.66.89L0 12l5.34 8.11c.36.54.97.89 1.66.89h15c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-3.41 12.59L17.17 17 14 13.83 10.83 17 9.41 15.59 12.59 12.41 9.41 9.24 10.83 7.83 14 11l3.17-3.17 1.42 1.41L15.41 12.41z',
  Clear: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4 12.6L14.6 16 12 13.4 9.4 16 8 14.6 10.6 12 8 9.4 9.4 8 12 10.6 14.6 8 16 9.4 13.4 12 16 14.6z',
  Cancel: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z',
};

export default function mount(root: HTMLElement) {
  let game = Math.floor(Math.random() * data.boards.length);
  let held: number[] = [];
  let typed: number[] = [];
  let played: string[] = [];
  let phase: 'start' | 'claim' | 'spell' | 'done' = 'start';
  /** A tile has just been claimed, and the letters are about to come up. */
  let turning = false;
  /** Said in place of the instruction until the next move: a refusal, or a hint. */
  let aside: { text: string; refusal?: boolean } | null = null;
  let stuck = 0;
  /** The word is being typed on a keyboard, where Enter plays it. */
  let keyed = false;

  const turn = h('span', { class: 'g-turn' });
  const arcs = Array.from({ length: TURNS }, (_, i) => s('circle', { cx: 29, cy: 29, r: 25, pathLength: 100, 'stroke-dasharray': '15 85', 'stroke-dashoffset': -20 * i - 2.5 }));
  const total = h('b');
  const dial = h('div', { class: 'g-dial' }, s('svg', { viewBox: '0 0 58 58', 'aria-hidden': 'true' }, ...arcs), total);
  // Marling, Gramlet's guide, stands on the board. `data-mood` picks his face.
  const marling = h('div', { class: 'g-marling', 'aria-hidden': 'true' });
  marling.innerHTML = MARLING;
  const say = status();

  const cells = Array.from({ length: SIZE * SIZE }, (_, i) => h('button', { type: 'button', onclick: () => void claim(i) }));
  const grid = h('div', { class: 'g-grid', role: 'group', 'aria-label': 'Letter grid' }, ...cells);
  const slots = Array.from({ length: TURNS + 1 }, (_, i) => h('button', { type: 'button', onclick: () => { keyed = false; if (typed.includes(i)) untype(i); else type(i); } }));
  const key = h('button', { type: 'button', class: 'g-key', onclick: play });
  const hint = h('span', { class: 'g-hint', 'aria-hidden': 'true' }, '▸ Tap the word to play it');
  const action = (name: keyof typeof ICONS, run: () => void) =>
    h('button', { type: 'button', class: `g-${name.toLowerCase()}`, onclick: run }, s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: ICONS[name] })), name);
  const remove = action('Delete', () => { typed.pop(); moved(); });
  const clear = action('Clear', () => { typed = []; moved(); });
  const cancel = action('Cancel', () => { held.pop(); typed = []; phase = 'claim'; moved(); });
  const entry = h('div', { class: 'g-entry' },
    h('div', { class: 'g-bank', role: 'group', 'aria-label': 'Your letters' }, ...slots),
    h('div', { class: 'g-word' }, key, hint),
    h('div', { class: 'g-actions' }, remove, clear, cancel));
  const gain = h('span', { class: 'g-gain', 'aria-hidden': 'true' });

  const mine = h('div', { class: 'g-held', 'aria-hidden': 'true' });
  const result = h('p');
  const end = h('div', { class: 'g-end' }, result, h('button', { type: 'button', class: 'toy-go', onclick: next }, 'New grid'));
  const list = h('ul', { class: 'g-played', 'aria-label': 'Words played' });
  root.append(h('div', { class: 'g-app' },
    h('div', { class: 'g-head' }, turn, dial, marling), say,
    h('div', { class: 'g-stage' }, grid, entry, gain),
    h('div', { class: 'g-foot' }, mine, end), list));

  const board = () => data.boards[game]!;
  const letter = (i: number) => board().letters[i]!;
  const hand = (more = '') => held.map(letter).join('') + more;
  const points = () => played.reduce((sum, word) => sum + score(word), 0);
  /** The longest word not yet played in some letters. */
  const best = (letters: string) => longestFirst.find((word) => word.length <= letters.length && !played.includes(word) && spells(word, letters));
  const open = (i: number) => (phase === 'start' ? onEdge(i) : phase === 'claim' && !held.includes(i) && held.some((x) => near(x, i)));

  function moved() {
    aside = null;
    draw();
    clearTimeout(stuck);
    if (phase === 'claim' || phase === 'spell') stuck = window.setTimeout(help, STUCK);
  }

  function help() {
    if (phase === 'spell') {
      const word = best(hand());
      if (word) aside = { text: `Stuck? Try ${word.toUpperCase()}` };
    } else if (phase === 'claim') {
      const [i, word] = cells.map((_, i) => [i, open(i) ? best(hand(letter(i))) ?? '' : ''] as const).reduce((a, b) => (b[1].length > a[1].length ? b : a));
      if (word) aside = { text: `Stuck? Tap ${letter(i).toUpperCase()}, then play ${word.toUpperCase()}` };
    }
    draw();
  }

  function refuse(text: string, shaken: HTMLElement) {
    aside = { text, refusal: true };
    draw();
    if (!calm()) shaken.animate([0, -6, 6, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 300);
  }

  async function claim(i: number) {
    if (turning || !open(i)) return;
    if (phase === 'start') {
      // A few edge letters make no word with anything beside them, and the first turn would be stuck.
      if (!cells.some((_, j) => near(i, j) && best(letter(i) + letter(j)))) return refuse(`No words from ${letter(i).toUpperCase()}. Try another`, cells[i]!);
      held = [i];
      phase = 'claim';
      return moved();
    }
    held.push(i);
    turning = true;
    draw();
    // Long enough to see the tile turn green before the board gives way to the letters.
    await wait(calm() ? 0 : 380);
    turning = false;
    const here = grid.contains(document.activeElement);
    phase = 'spell';
    moved();
    if (here) slots[0]!.focus({ preventScroll: true });
    if (!best(hand())) aside = { text: 'No new word there. Tap Cancel' };
    draw();
  }

  function type(i: number) {
    if (phase !== 'spell' || i < 0 || i >= held.length || typed.includes(i)) return;
    typed.push(i);
    moved();
  }

  function untype(i: number) {
    typed = typed.filter((x) => x !== i);
    moved();
  }

  function play() {
    if (phase !== 'spell' || typed.length < 2) return;
    const word = typed.map((i) => letter(held[i]!)).join('');
    if (played.includes(word)) return refuse(`You’ve already played ${word.toUpperCase()}`, key);
    if (!words.has(word)) return refuse(`${word.toUpperCase()} isn’t in the word list`, key);
    const here = entry.contains(document.activeElement);
    played.push(word);
    typed = [];
    phase = played.length === TURNS ? 'done' : 'claim';
    moved();
    if (here) (cells.find((_, i) => open(i)) ?? end.querySelector('button'))?.focus({ preventScroll: true });
    gain.textContent = `+${score(word)}`;
    if (!calm()) gain.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.1)', offset: 0.2 }, { opacity: 1, offset: 0.6 }, { opacity: 0, transform: 'translateY(-1.5rem)' }], 1100);
  }

  function next() {
    game = (game + 1) % data.boards.length;
    held = [];
    typed = [];
    played = [];
    phase = 'start';
    moved();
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
    const spelling = phase === 'spell';
    const over = phase === 'done';
    const tap = matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click';
    say.textContent = aside?.text ?? {
      start: `${tap} any letter on the edge to start`,
      claim: `${tap} a letter next to one of yours`,
      spell: 'Spell a word from your letters',
      done: 'Game complete!',
    }[phase];
    say.classList.toggle('refusal', !!aside?.refusal);
    marling.dataset.mood = aside ? 'think' : over ? 'cheer' : spelling ? 'happy' : 'point';
    turn.textContent = `Turn ${Math.min(TURNS, played.length + 1)} of ${TURNS}`;
    total.textContent = String(points());
    total.setAttribute('aria-label', `${points()} points`);
    arcs.forEach((arc, i) => arc.setAttribute('class', i < played.length ? 'taken' : i === played.length ? 'now' : ''));

    grid.classList.toggle('away', spelling);
    entry.classList.toggle('away', !spelling);
    grid.classList.toggle('active', phase === 'start' || phase === 'claim');
    cells.forEach((cell, i) => {
      const owned = held.includes(i);
      const seen = over || onEdge(i) || owned || held.some((x) => near(x, i));
      const ready = open(i) && !turning;
      set(cell, seen ? letter(i) : '🔒', owned ? 'mine' : !seen ? 'fog' : open(i) ? 'open' : '', ready, seen ? `${letter(i).toUpperCase()}${owned ? ', yours' : ''}` : 'Hidden letter');
    });
    slots.forEach((slot, i) => {
      const has = i < held.length;
      const used = typed.includes(i);
      set(slot, has ? letter(held[i]!) : '', !has ? 'empty' : used ? 'used' : '', has && spelling, has ? `${letter(held[i]!).toUpperCase()}${used ? ', in your word' : ''}` : 'Empty slot');
    });
    const word = typed.map((i) => letter(held[i]!)).join('');
    key.textContent = word || 'Tap your letters';
    key.classList.toggle('empty', !word);
    key.setAttribute('aria-label', word ? `Play ${word.toUpperCase()}` : 'Your word');
    key.setAttribute('aria-disabled', String(word.length < 2));
    hint.classList.toggle('empty', word.length < 2);
    for (const b of [remove, clear]) b.setAttribute('aria-disabled', String(!word));

    mine.hidden = over;
    mine.replaceChildren(...(spelling ? [] : held.map((i) => h('span', {}, letter(i)))));
    end.hidden = !over;
    result.replaceChildren(h('b', {}, String(points())), ` of a possible ${board().best}`);
    list.replaceChildren(...played.map((p) => h('li', {}, p)));
  }

  root.addEventListener('keydown', (e) => {
    if (phase !== 'spell' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Backspace') { typed.pop(); moved(); }
    else if (e.key === 'Escape') (typed.length ? clear : cancel).click();
    else if (e.key === 'Enter' && keyed && typed.length) { e.preventDefault(); play(); }
    else if (/^[a-z]$/i.test(e.key)) { keyed = true; type(held.findIndex((cell, i) => letter(cell) === e.key.toLowerCase() && !typed.includes(i))); }
  });
  next();
}
