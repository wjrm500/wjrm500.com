import { calm, h, status } from './lib/el';

// WordleWise counts guesses, so low is good, and a failed Wordle counts as 8.
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const FAILED = 8;
const rivalScore = () => [2, 3, 3, 4, 4, 4, 4, 5, 5, 6][Math.floor(Math.random() * 10)]!;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

export default function mount(root: HTMLElement) {
  const say = status();
  const lead = h('p', { class: 'w-lead' });
  const keys = h('div', { class: 'w-keys' });
  for (const n of [1, 2, 3, 4, 5, 6, FAILED]) {
    keys.append(h('button', { type: 'button', 'aria-label': n === FAILED ? 'Failed' : `${n} guess${n > 1 ? 'es' : ''}`, onclick: () => log(n) }, n === FAILED ? '✕' : String(n)));
  }
  const go = h('button', { type: 'button', class: 'toy-go', onclick: start }, 'New week');
  const body = h('tbody');
  const foot = h('tfoot');
  root.append(
    h('div', { class: 'w-add' }, say, lead, keys, go),
    h('table', { class: 'w-table' }, h('thead', {}, h('tr', {}, ...['Date', 'You', 'Rival'].map((t) => h('th', { scope: 'col' }, t)))), body, foot));

  let you: number[] = [];
  let them: number[] = [];
  const ask = () => `${DAYS[you.length]}: how many guesses?`;

  function log(n: number) {
    if (you.length === DAYS.length) return;
    you.push(n);
    them.push(rivalScore());
    const [a, b] = [sum(you), sum(them)];
    say.textContent = you.length < DAYS.length ? ask() : a < b ? 'You win the week!' : a > b ? 'Your rival wins the week.' : 'The week is a draw.';
    draw();
    if (!calm()) body.rows[you.length - 1]!.animate([{ opacity: 0.2 }, { opacity: 1 }], 450);
  }
  const score = (mine: number | undefined, other: number | undefined) => h('td', { class: mine! < other! ? 'won' : '' }, mine ? String(mine) : '');
  function draw() {
    body.replaceChildren(...DAYS.map((day, i) => h('tr', { class: i === you.length ? 'now' : '' }, h('td', {}, day), score(you[i], them[i]), score(them[i], you[i]))));
    foot.replaceChildren(h('tr', {}, ...['Total', sum(you), sum(them)].map((t) => h('td', {}, String(t)))));
    const gap = sum(them) - sum(you);
    const over = you.length === DAYS.length;
    lead.textContent = over ? `${sum(you)} guesses to ${sum(them)}.` : !you.length ? 'Tap your score. Fewer is better.' : gap ? `${gap > 0 ? 'You lead' : 'Your rival leads'} by ${Math.abs(gap)}.` : 'All square.';
    keys.hidden = over;
    go.hidden = !over;
  }
  function start() {
    you = [];
    them = [];
    say.textContent = ask();
    draw();
  }
  start();
}
