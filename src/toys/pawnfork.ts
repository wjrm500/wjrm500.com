import { h, status } from './lib/el';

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
  const say = status();
  const board = h('div', { class: 'p-board', role: 'group', 'aria-label': 'Chess board' });
  const go = h('button', { type: 'button', class: 'toy-go', onclick: () => { card = (card + 1) % CARDS.length; deal(); } }, 'Next flashcard');
  const show = h('button', { type: 'button', class: 'toy-quiet', onclick: () => solve(false) }, 'Show me');
  root.append(h('div', { class: 'p-app' }, board, say, h('div', { class: 'toy-row' }, show, go)));

  let card = 0;
  let pieces = new Map<string, string>();
  let from = '';
  let last: string[] = [];
  let solved = false;

  function deal() {
    const { fen, name } = CARDS[card]!;
    const [rows, turn] = fen.split(' ');
    pieces = new Map();
    rows!.split('/').forEach((row, r) => {
      let file = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) file += +ch;
        else pieces.set('abcdefgh'[file++]! + (8 - r), ch);
      }
    });
    from = '';
    last = [];
    solved = false;
    say.textContent = `${name}. ${turn === 'w' ? 'White' : 'Black'} to move.`;
    draw();
  }
  const mine = (sq: string) => {
    const p = pieces.get(sq);
    return !!p && (p === p.toUpperCase()) === CARDS[card]!.fen.endsWith(' w');
  };
  function solve(found: boolean) {
    const { move, said } = CARDS[card]!;
    const [a, b] = [move.slice(0, 2), move.slice(2)];
    pieces.set(b, pieces.get(a)!);
    pieces.delete(a);
    last = [a, b];
    from = '';
    solved = true;
    say.textContent = `${found ? 'Correct – you found the best move! ' : ''}${said}`;
    draw();
  }
  function tap(sq: string) {
    if (solved) return;
    if (mine(sq)) from = from === sq ? '' : sq;
    else if (from) {
      if (from + sq === CARDS[card]!.move) return solve(true);
      from = '';
      say.textContent = 'Not the best move. Have another look.';
    }
    draw();
  }
  function draw() {
    const focused = (document.activeElement as HTMLElement | null)?.dataset.sq;
    const flip = CARDS[card]!.fen.endsWith(' b');
    const squares: HTMLElement[] = [];
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const [rank, file] = flip ? [r + 1, 7 - f] : [8 - r, f];
      const sq = 'abcdefgh'[file]! + rank;
      const p = pieces.get(sq);
      const white = !!p && p === p.toUpperCase();
      squares.push(h('button', {
        type: 'button',
        'data-sq': sq,
        class: [(file + rank) % 2 ? 'dark' : '', sq === from && 'from', last.includes(sq) && 'last', ].filter(Boolean).join(' '),
        'aria-label': p ? `${sq}, ${white ? 'white' : 'black'} ${NAME[p.toLowerCase()]}` : sq,
        onclick: () => tap(sq),
      }, p && h('img', { src: PIECES[`./art/chess/${white ? 'white' : 'black'}-${NAME[p.toLowerCase()]}.webp`], alt: '', draggable: 'false' })));
    }
    board.replaceChildren(...squares);
    if (focused) board.querySelector<HTMLElement>(`[data-sq="${focused}"]`)?.focus();
    show.hidden = solved;
    go.hidden = !solved;
  }
  deal();
}
