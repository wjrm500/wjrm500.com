import { h, shuffle, status } from './lib/el';

// Six images from streetscape.wjrm500.com (all minor roads, coloured by speed limit, with elevation).
const images = import.meta.glob<string>('./streets/*.webp', { eager: true, query: '?url', import: 'default' });
const PLACES: { file: string; name: string; others: [string, string]; note: string }[] = [
  { file: 'spaghetti-junction', name: 'Spaghetti Junction, Birmingham', others: ['M25 at Heathrow, London', 'M8 through Glasgow'], note: 'The red dashes are motorway.' },
  { file: 'seven-dials', name: 'Seven Dials, London', others: ['The Lanes, Brighton', 'The Shambles, York'], note: 'Seven streets meet at one small circle.' },
  { file: 'moray-place', name: 'Moray Place, Edinburgh', others: ['Park Circus, Glasgow', 'Royal Crescent, Bath'], note: 'The dark strip on the left is the Water of Leith’s valley.' },
  { file: 'magic-roundabout', name: 'The Magic Roundabout, Swindon', others: ['Hanger Lane, London', 'Marble Arch, London'], note: 'Five little roundabouts around a sixth.' },
  { file: 'the-circus', name: 'The Circus, Bath', others: ['Grey Street, Newcastle', 'The centre of Oxford'], note: 'The Royal Crescent is off to its left.' },
  { file: 'harrogate', name: 'Harrogate', others: ['York', 'Milton Keynes'], note: 'Parliament Street runs down the middle.' },
];

export default function mount(root: HTMLElement) {
  const say = status();
  const image = h('img', { alt: 'Road network drawn by Streetscape', width: 750, height: 750 });
  const ask = h('p', { class: 's-ask' });
  const options = h('div', { class: 's-options' });
  const go = h('button', { type: 'button', class: 'toy-go', onclick: () => show() }, 'Next');
  root.append(h('div', { class: 's-table' }, image, h('div', { class: 's-side' }, ask, options, h('div', { class: 's-foot' }, say, go), h('p', { class: 'toy-small' }, 'Road shapes © OpenStreetMap contributors'))));

  let deck: typeof PLACES = [];
  let right = 0;
  function show() {
    if (!deck.length) { deck = shuffle(PLACES); right = 0; }
    const place = deck.pop()!;
    image.src = images[`./streets/${place.file}.webp`]!;
    ask.replaceChildren('Where is this?', h('span', {}, `${PLACES.length - deck.length} of ${PLACES.length}`));
    say.textContent = 'Tap a place.';
    go.style.visibility = 'hidden';
    options.replaceChildren(
      ...shuffle([place.name, ...place.others]).map((name) =>
        h('button', { type: 'button', onclick: (e: Event) => {
          const chosen = e.currentTarget as HTMLElement;
          const ok = name === place.name;
          if (ok) right++;
          else chosen.classList.add('no');
          for (const b of options.querySelectorAll('button')) {
            b.disabled = true;
            if (b.textContent === place.name) b.classList.add('yes');
          }
          say.textContent = `${ok ? 'Yes.' : 'No.'} ${place.note}`;
          if (!deck.length) ask.textContent = `You got ${right} out of ${PLACES.length}.`;
          go.textContent = deck.length ? 'Next' : 'Go again';
          go.style.visibility = '';
        } }, name)),
    );
  }
  show();
}
