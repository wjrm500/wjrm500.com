import { h, status } from './lib/el';

// WordleWise counts guesses, so low is good, and a failed Wordle counts as 8.
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const FAILED = 8;
const label = (n: number) => (n === FAILED ? '✕' : String(n));
const rivalScore = () => [2, 3, 3, 4, 4, 4, 4, 5, 5, 6][Math.floor(Math.random() * 10)]!;

export default function mount(root: HTMLElement) {
  const say = status();
  const keys = h('div', { class: 'w-keys' });
  const chart = h('div', { class: 'w-chart' });
  const go = h('button', { type: 'button', class: 'toy-go', onclick: start }, 'New week');
  root.append(say, keys, chart, h('p', { class: 'w-key' }, h('i', { class: 'you' }), ' You ', h('i', { class: 'them' }), ' Rival'), go);
  for (const n of [1, 2, 3, 4, 5, 6, FAILED]) {
    keys.append(h('button', { type: 'button', 'aria-label': n === FAILED ? 'Failed' : `${n} guess${n > 1 ? 'es' : ''}`, onclick: () => log(n) }, label(n)));
  }

  let you: number[] = [];
  let them: number[] = [];
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const ask = () => `${DAYS[you.length]}: how many guesses did it take you?`;

  function log(n: number) {
    if (you.length === DAYS.length) return;
    you.push(n);
    them.push(rivalScore());
    const [a, b] = [sum(you), sum(them)];
    say.textContent = you.length < DAYS.length ? ask() : `You ${a}, rival ${b}. ${a < b ? 'You win the week.' : a > b ? 'Your rival wins the week.' : 'A draw.'}`;
    draw();
  }
  function draw() {
    const done = you.length === DAYS.length;
    chart.replaceChildren(...DAYS.map((day, i) => {
      const bar = (score: number | undefined, who: string) => h('b', { class: who, style: `height:${score ? (score / FAILED) * 100 : 0}%` }, score ? label(score) : '');
      return h('div', { class: 'w-day' }, h('div', { class: 'w-bars' }, bar(you[i], 'you'), bar(them[i], 'them')), h('span', {}, day.slice(0, 3)));
    }));
    for (const b of keys.querySelectorAll('button')) b.disabled = done;
    go.style.visibility = done ? '' : 'hidden';
  }
  function start() {
    you = [];
    them = [];
    say.textContent = ask();
    draw();
  }
  start();
}
