import { calm, h, wait } from './lib/el';
import BELL from './art/bell.svg?raw';

// The bell and its five examples are the ones on hobkin.co.uk's own home page.
const EXAMPLES: [string, string][] = [
  ['How do I turn the heating up?', 'The thermostat is on the wall in the hallway. Just turn the dial up to the temperature you want.'],
  ['Which bin goes out tonight?', 'The grey one. Collection is Thursday morning, so wheel it to the gate tonight.'],
  ['What is the key safe code?', 'I keep codes off the speaker. Scan the card behind me and I will check your booking first.'],
  ['¿Dónde podemos aparcar?', 'Hay una plaza en la entrada, a la izquierda de la casa.'],
  ['The shower has gone cold.', 'Sorry about that. My notes do not cover it, so I have told your host just now.'],
];
const LABELS = { idle: 'Resting', listening: 'Listening', thinking: 'Finding the answer', speaking: 'Answering' };

let audio: AudioContext | null = null;
/** A soft desk-bell note, made in the browser. Only ever played after a press. */
function ding() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const now = audio.currentTime;
    for (const [pitch, loud, ring] of [[1568, 0.07, 1.5], [3136, 0.03, 0.9], [4186, 0.014, 0.5]] as const) {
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
  const bell = h('button', { type: 'button', class: 'h-bell', 'aria-label': 'Press the bell to hear an example question and answer', onclick: () => press(true) }, hint);
  bell.insertAdjacentHTML('afterbegin', BELL);
  bell.querySelector('svg')!.setAttribute('aria-hidden', 'true');
  const state = h('p', { class: 'h-state' });
  const guest = h('p', { class: 'h-guest' });
  const reply = h('p', { class: 'h-reply' });
  // The words arrive one at a time on screen; a screen reader gets the whole exchange at once.
  const whole = h('p', { class: 'toy-unseen', role: 'status' });
  root.append(h('div', { class: 'h-table' }, bell, h('div', { class: 'h-talk', 'aria-hidden': 'true' }, state, guest, reply)), whole);

  let next = 0;
  let run = 0;
  function set(to: keyof typeof LABELS) {
    root.dataset.state = to;
    state.textContent = LABELS[to];
  }
  /** Writes a line a word at a time, and stops if a newer press has taken over. */
  async function write(line: HTMLElement, text: string, pace: number, mine: number) {
    for (const word of text.split(' ')) {
      if (mine !== run) return false;
      line.textContent += (line.textContent ? ' ' : '') + word;
      await wait(pace);
    }
    return mine === run;
  }
  async function press(asked: boolean) {
    const mine = ++run;
    const [ask, answer] = EXAMPLES[next++ % EXAMPLES.length]!;
    if (asked) {
      ding();
      hint.classList.add('gone');
      whole.textContent = `A guest asks: ${ask} Hobkin answers: ${answer}`;
    }
    guest.textContent = reply.textContent = '';
    if (calm()) {
      [guest.textContent, reply.textContent] = [ask, answer];
      return;
    }
    set('listening');
    await wait(500);
    if (!(await write(guest, ask, 130, mine))) return;
    await wait(400);
    if (mine !== run) return;
    set('thinking');
    await wait(1000);
    if (mine !== run) return;
    set('speaking');
    if (!(await write(reply, answer, 105, mine))) return;
    await wait(600);
    if (mine !== run) return;
    set('idle');
    if (asked) hint.textContent = 'Ask another';
    hint.classList.remove('gone');
  }

  set('idle');
  // As on hobkin.co.uk, one example plays unasked and in silence, so the idea is clear without a press.
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return;
    seen.disconnect();
    if (!run) void press(false);
  }, { threshold: 0.6 });
  seen.observe(bell);
}
