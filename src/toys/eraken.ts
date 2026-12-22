import { h, shuffle, status } from './lib/el';

// Year and month each happened. Pairs are drawn so the two are never in the same year.
const EVENTS: [string, number, string][] = [
  ['The Yalta Conference', 1945, 'February 1945'],
  ['The Berlin Blockade begins', 1948, 'June 1948'],
  ['NATO is founded', 1949, 'April 1949'],
  ['The Korean War begins', 1950, 'June 1950'],
  ['Stalin dies', 1953, 'March 1953'],
  ['The Warsaw Pact is signed', 1955, 'May 1955'],
  ['The Hungarian Uprising', 1956, 'October 1956'],
  ['Sputnik is launched', 1957, 'October 1957'],
  ['The Berlin Wall goes up', 1961, 'August 1961'],
  ['The Cuban Missile Crisis', 1962, 'October 1962'],
  ['The Prague Spring is crushed', 1968, 'August 1968'],
  ['The first Moon landing', 1969, 'July 1969'],
  ['The Soviet Union invades Afghanistan', 1979, 'December 1979'],
  ['The Chernobyl disaster', 1986, 'April 1986'],
  ['The Berlin Wall falls', 1989, 'November 1989'],
  ['The Soviet Union is dissolved', 1991, 'December 1991'],
];
const ROUNDS = 6;

export default function mount(root: HTMLElement) {
  const say = status();
  const pair = h('div', { class: 'e-pair' });
  const go = h('button', { type: 'button', class: 'toy-go', onclick: () => next() }, 'Next');
  const count = h('span', { class: 'e-count' });
  root.append(
    h('p', { class: 'e-brand' }, h('b', {}, 'Eraken'), ' · The Cold War, 1945–91'),
    h('div', { class: 'e-card' }, h('p', { class: 'e-eyebrow' }, h('span', {}, 'New'), 'In order', count), h('p', { class: 'e-ask' }, 'Which came first?'), pair, h('div', { class: 'e-foot' }, say, go)));

  let deck: typeof EVENTS = [];
  let round = 0;
  let right = 0;
  function next() {
    if (round === ROUNDS || round === 0) { deck = shuffle(EVENTS); round = 0; right = 0; }
    round++;
    const two = [deck.pop()!, deck.pop()!];
    const first = two[0]![1] < two[1]![1] ? two[0]! : two[1]!;
    say.textContent = 'Tap your answer.';
    count.textContent = `${round} of ${ROUNDS}`;
    go.style.visibility = 'hidden';
    pair.replaceChildren(...two.map((event) => {
      const button = h('button', { type: 'button', onclick: () => {
        const ok = event === first;
        if (ok) right++;
        for (const [i, b] of [...pair.querySelectorAll('button')].entries()) {
          b.disabled = true;
          b.append(h('small', {}, two[i]![2]));
          if (two[i] === first) b.classList.add('yes');
        }
        if (!ok) button.classList.add('no');
        say.textContent = `${ok ? 'Right.' : 'The other one.'}${round === ROUNDS ? ` ${right} out of ${ROUNDS}.` : ''}`;
        go.textContent = round === ROUNDS ? 'Go again' : 'Next';
        go.style.visibility = '';
      } }, event[0]);
      return button;
    }));
  }
  next();
}
