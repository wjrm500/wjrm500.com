import { calm, h, status } from './lib/el';

// Each answer is Stockfish 19's first choice for the position after a five-second search.
const CARDS = [
  { name: 'Two Knights Defence', fen: 'r1bqkb1r/ppp2ppp/2n2n2/3Pp1N1/2B5/8/PPPP1PPP/RNBQK2R b', move: 'c6a5', said: 'Na5 chases the bishop.' },
  { name: 'Philidor Defence', fen: 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w', move: 'f3e5', said: 'Nxe5. If Black takes the queen, Bxf7+ and Nd5 is mate.' },
  { name: 'Englund Gambit', fen: 'r1b1kbnr/pppp1ppp/2n5/4P3/8/5N2/PqPBPPPP/RN1QKB1R w', move: 'b1c3', said: 'Nc3. Bc3 looks natural and loses to Bb4.' },
  { name: 'Damiano Defence', fen: 'rnbqkbnr/pppp2pp/5p2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w', move: 'f3e5', said: 'Nxe5. If Black takes the knight, Qh5+ follows.' },
];
// The pieces are Pawnfork's own images.
const PIECES = import.meta.glob<string>('./art/chess/*.webp', { eager: true, query: '?url', import: 'default' });
const NAME: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

export default function mount(root: HTMLElement) {
  const title = h('p', { class: 'p-title' });
  const say = status();
  const board = h('div', { class: 'p-board', role: 'group', 'aria-label': 'Chess board' });
  const go = h('button', { type: 'button', class: 'toy-go', onclick: () => { card = (card + 1) % CARDS.length; deal(); } }, 'Next flashcard');
  const show = h('button', { type: 'button', class: 'toy-quiet', onclick: () => solve(false) }, 'Show me');
  root.append(h('div', { class: 'p-app' }, title, board, say, h('div', { class: 'toy-row' }, show, go)));

  // The 64 squares stay in the page, so the keyboard keeps its place and a piece can be dragged.
  const squares = Array.from({ length: 64 }, (_, i) => h('button', { type: 'button', class: (i + (i >> 3)) % 2 ? 'dark' : '', onclick: () => { if (!dragged) tap(square(i)); } }));
  board.append(...squares);

  let card = 0;
  let found = 0;
  let pieces = new Map<string, string>();
  let from = '';
  let last: string[] = [];
  let solved = false;
  let dragged = false;

  const black = () => CARDS[card]!.fen.endsWith(' b');
  /** Square names and places on the board, which turns so that the side to move is at the bottom. */
  const square = (i: number) => (black() ? 'hgfedcba'[i % 8]! + (1 + (i >> 3)) : 'abcdefgh'[i % 8]! + (8 - (i >> 3)));
  const button = (sq: string) => squares.find((_, i) => square(i) === sq)!;
  const mine = (sq: string) => {
    const p = pieces.get(sq);
    return !!p && (p === p.toLowerCase()) === black();
  };

  function deal() {
    const { fen, name } = CARDS[card]!;
    if (!card) found = 0;
    pieces = new Map();
    fen.split(' ')[0]!.split('/').forEach((row, r) => {
      let file = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) file += +ch;
        else pieces.set('abcdefgh'[file++]! + (8 - r), ch);
      }
    });
    from = '';
    last = [];
    solved = false;
    title.replaceChildren(h('b', {}, name), `${card + 1} of ${CARDS.length}`);
    say.textContent = `${black() ? 'Black' : 'White'} to move. Find the best one.`;
    draw();
  }
  function solve(byHand: boolean, slide = true) {
    const { move, said } = CARDS[card]!;
    const [a, b] = [move.slice(0, 2), move.slice(2)];
    pieces.set(b, pieces.get(a)!);
    pieces.delete(a);
    last = [a, b];
    from = '';
    solved = true;
    if (byHand) found++;
    const score = card === CARDS.length - 1 ? ` You found ${found} of ${CARDS.length}.` : '';
    say.replaceChildren(h('span', {}, byHand && h('b', {}, 'Correct! '), said + score));
    draw();
    if (slide) glide(b, a, b);
  }
  /** Moves the picture of the piece now on `sq` from one square to another. */
  function glide(sq: string, a: string, b: string, back = false) {
    const img = button(sq).querySelector('img');
    if (!img || calm()) return;
    const [p, q, home] = [a, b, sq].map((x) => button(x).getBoundingClientRect()) as [DOMRect, DOMRect, DOMRect];
    const at = (r: DOMRect) => ({ transform: `translate(${r.left - home.left}px, ${r.top - home.top}px)` });
    img.animate(back ? [at(p), at(q), at(q), at(p)] : [at(p), at(q)], { duration: back ? 520 : 260, easing: 'ease-in-out' });
  }
  function tap(sq: string, slide = true) {
    if (solved) return;
    if (mine(sq)) from = from === sq ? '' : sq;
    else if (from) {
      const tried = from;
      if (tried + sq === CARDS[card]!.move) return solve(true, slide);
      from = '';
      say.textContent = 'Not that one. Have another look.';
      if (slide) glide(tried, tried, sq, true);
    }
    draw();
  }
  function draw() {
    squares.forEach((b, i) => {
      const sq = square(i);
      const p = pieces.get(sq);
      const name = p && `${p === p.toUpperCase() ? 'white' : 'black'} ${NAME[p.toLowerCase()]}`;
      if (b.dataset.piece !== (name ?? '')) {
        b.dataset.piece = name ?? '';
        b.replaceChildren(...(name ? [h('img', { src: PIECES[`./art/chess/${name.replace(' ', '-')}.webp`], alt: '', draggable: 'false' })] : []));
      }
      b.classList.toggle('from', sq === from);
      b.classList.toggle('last', last.includes(sq));
      b.classList.toggle('mine', !solved && mine(sq));
      b.setAttribute('aria-label', name ? `${sq}, ${name}` : sq);
    });
    show.hidden = solved;
    go.hidden = !solved;
    go.textContent = card === CARDS.length - 1 ? 'Start again' : 'Next flashcard';
  }

  // ---------- dragging ----------
  board.addEventListener('pointerdown', (e) => {
    dragged = false;
    const i = squares.indexOf((e.target as Element).closest('button')!);
    if (e.button || i < 0 || solved || !mine(square(i))) return;
    const img = squares[i]!.querySelector('img')!;
    const hands = new AbortController();
    const listen = (type: 'pointermove' | 'pointerup' | 'pointercancel', then: (e: PointerEvent) => void) => addEventListener(type, then, { signal: hands.signal });
    listen('pointermove', (m) => {
      const [x, y] = [m.clientX - e.clientX, m.clientY - e.clientY];
      if (!dragged && Math.hypot(x, y) < 6) return;
      if (!dragged) {
        dragged = true;
        from = square(i);
        draw();
      }
      img.style.cssText = `transform: translate(${x}px, ${y}px) scale(1.25); z-index: 1`;
    });
    listen('pointerup', (u) => {
      hands.abort();
      img.style.cssText = '';
      if (!dragged) return;
      const over = squares.indexOf(document.elementFromPoint(u.clientX, u.clientY)?.closest('button') as HTMLButtonElement);
      if (over >= 0 && over !== i && !mine(square(over))) tap(square(over), false);
      // The click that follows a drag is not a tap; one on the next turn is.
      setTimeout(() => { dragged = false; });
    });
    listen('pointercancel', () => { hands.abort(); img.style.cssText = ''; });
  });
  deal();
}
