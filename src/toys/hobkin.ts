import { calm, h, wait } from './lib/el';

// The example questions and answers are the ones on hobkin.co.uk's own home page.
const EXAMPLES: [string, string][] = [
  ['How do I turn the heating up?', 'The thermostat is on the wall in the hallway. Just turn the dial up to the temperature you want.'],
  ['Which bin goes out tonight?', 'The grey one. Collection is Thursday morning, so wheel it to the gate tonight.'],
  ['What is the key safe code?', 'I keep codes off the speaker. Scan the card behind me and I will check your booking first.'],
  ['¿Dónde podemos aparcar?', 'Hay una plaza en la entrada, a la izquierda de la casa.'],
  ['The shower has gone cold.', 'Sorry about that. My notes do not cover it, so I have told your host just now.'],
];

const BELL = `<svg viewBox="120 270 480 390" aria-hidden="true"><defs>
<radialGradient id="hb-e" cx="36%" cy="24%" r="82%"><stop offset="0" stop-color="#7f9fc4"/><stop offset=".3" stop-color="#456890"/><stop offset=".68" stop-color="#2c4766"/><stop offset="1" stop-color="#16273b"/></radialGradient>
<linearGradient id="hb-b" x1="0" x2="1"><stop offset="0" stop-color="#7d5f1e"/><stop offset=".22" stop-color="#d9b85c"/><stop offset=".4" stop-color="#fff3c2"/><stop offset=".58" stop-color="#cfa94a"/><stop offset="1" stop-color="#6f531a"/></linearGradient>
<linearGradient id="hb-o" x1="0" x2="1"><stop offset="0" stop-color="#96714a"/><stop offset=".28" stop-color="#c9a577"/><stop offset="1" stop-color="#86623c"/></linearGradient>
<radialGradient id="hb-g"><stop offset="0" stop-color="#ffc45c" stop-opacity=".95"/><stop offset=".45" stop-color="#f6a01e" stop-opacity=".4"/><stop offset="1" stop-color="#e8930c" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="366" cy="612" rx="226" ry="30" fill="#1c2b3b" opacity=".18"/>
<path d="M150 520V554A210 65 0 0 0 570 554V520Z" fill="url(#hb-o)"/><ellipse cx="360" cy="520" rx="210" ry="65" fill="#dcbb8d"/><ellipse cx="360" cy="523" rx="191" ry="58" fill="#3a2a1a" opacity=".6"/>
<g class="hb-move"><circle class="hb-glow" cx="360" cy="346" r="96" fill="url(#hb-g)"/>
<path d="M174 509A186 148.5 0 0 1 546 509A186 57.5 0 0 1 174 509Z" fill="url(#hb-e)"/><path d="M174 509A186 57.5 0 0 0 546 509" fill="none" stroke="#a9c2de" stroke-width="2.4" opacity=".5"/><path d="M226 474A150 120 0 0 1 296 392" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".28"/>
<path d="M321 360V378A39 12 0 0 0 399 378V360Z" fill="#2f4a66"/><ellipse cx="360" cy="360" rx="39" ry="12" fill="#35557a"/><rect class="hb-stem" x="340" y="330" width="40" height="30" fill="#f6ad2c"/>
<path d="M324 317V331A36 11 0 0 0 396 331V317Z" fill="url(#hb-b)"/><ellipse cx="360" cy="317" rx="36" ry="11" fill="#ecd286"/></g></svg>`;

let audio: AudioContext | null = null;
/** Two quick strikes of a desk bell, made in the browser. Only ever played after a press. */
function ding() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const now = audio.currentTime;
    for (const [pitch, loud, ring] of [[1568, 0.09, 1.6], [3136, 0.035, 0.9], [4186, 0.015, 0.5]] as const) {
      const tone = audio.createOscillator();
      const level = audio.createGain();
      tone.frequency.value = pitch;
      level.gain.setValueAtTime(0.0001, now);
      level.gain.exponentialRampToValueAtTime(loud, now + 0.008);
      level.gain.exponentialRampToValueAtTime(0.0001, now + ring);
      tone.connect(level).connect(audio.destination);
      tone.start(now);
      tone.stop(now + ring + 0.05);
    }
  } catch { /* a silent bell is fine */ }
}

export default function mount(root: HTMLElement) {
  const hint = h('span', { class: 'h-hint' }, 'Press the bell');
  const bell = h('button', { type: 'button', class: 'h-bell', 'aria-label': 'Press the bell', onclick: press }, hint);
  bell.insertAdjacentHTML('afterbegin', BELL);
  const guest = h('p', { class: 'h-guest' }, EXAMPLES[0]![0]);
  const reply = h('p', { class: 'h-reply' });
  root.append(h('div', { class: 'h-table' }, bell, h('div', { class: 'h-talk', role: 'status' }, guest, reply)));

  let next = 0;
  let run = 0;
  async function write(line: HTMLElement, text: string, pace: number, mine: number) {
    if (calm()) { line.textContent = text; return; }
    for (const word of text.split(' ')) {
      if (mine !== run) return;
      line.textContent += (line.textContent ? ' ' : '') + word;
      await wait(pace);
    }
  }
  async function press() {
    const mine = ++run;
    const [ask, answer] = EXAMPLES[next++ % EXAMPLES.length]!;
    ding();
    // The first question is already on show, so a first press goes straight to its answer.
    const asked = guest.textContent === ask && !reply.textContent;
    if (!asked) guest.textContent = '';
    reply.textContent = '';
    hint.textContent = 'Listening';
    bell.dataset.state = 'on';
    if (!asked) await write(guest, ask, 110, mine);
    if (!calm()) await wait(500);
    if (mine !== run) return;
    hint.textContent = 'Answering';
    await write(reply, answer, 85, mine);
    if (mine !== run) return;
    hint.textContent = 'Press it again';
    delete bell.dataset.state;
  }
}
