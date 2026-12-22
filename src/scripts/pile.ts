// The pile of pieces on the home page: every link becomes a circle that falls, rolls, stacks and
// can be thrown. Position-based: move, push overlaps apart, then read the speed back from how far
// each piece actually got, which stays stable when nine of them lean on each other.
interface Body { el: HTMLElement; x: number; y: number; px: number; py: number; vx: number; vy: number; a: number; w: number; held: boolean }

const STEP = 1 / 120;
const GRAVITY = 2600;
const BOUNCE = 0.35;
const TOP_SPEED = 2600;

export function tipOut(box: HTMLElement) {
  box.classList.add('loose');
  let [w, h, r] = [0, 0, 0];
  let [frame, before, spare, still] = [0, 0, 0, 0];
  let seen = true;

  const bodies: Body[] = [...box.querySelectorAll('a')].map((el) => ({ el, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, a: 0, w: 0, held: false }));

  function measure() {
    [w, h] = [box.clientWidth, box.clientHeight];
    // The pieces fill just under half the box, whatever its shape.
    r = Math.max(30, Math.min(78, Math.sqrt((w * h * 0.46) / (bodies.length * Math.PI))));
    box.style.setProperty('--r', `${r}px`);
  }
  measure();
  bodies.forEach((b, i) => {
    b.x = r + Math.random() * (w - 2 * r);
    b.y = -r - i * r * 1.5;
    b.a = (Math.random() - 0.5) * 2;
    b.w = (Math.random() - 0.5) * 4;
  });

  function step() {
    for (const b of bodies) {
      [b.px, b.py] = [b.x, b.y];
      if (b.held) continue;
      b.vy += GRAVITY * STEP;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > TOP_SPEED) { b.vx *= TOP_SPEED / speed; b.vy *= TOP_SPEED / speed; }
      b.x += b.vx * STEP;
      b.y += b.vy * STEP;
    }
    const hits: [Body, number, number, number][] = [];
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
        const [a, b] = [bodies[i]!, bodies[j]!];
        const [dx, dy] = [b.x - a.x || 0.01, b.y - a.y];
        const d = Math.hypot(dx, dy);
        if (d >= 2 * r) continue;
        const [nx, ny, over] = [dx / d, dy / d, 2 * r - d];
        const share = a.held || b.held ? 1 : 0.5;
        if (!a.held) { a.x -= nx * over * share; a.y -= ny * over * share; }
        if (!b.held) { b.x += nx * over * share; b.y += ny * over * share; }
        if (!pass) {
          const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (closing < -120) { hits.push([a, nx, ny, closing], [b, nx, ny, -closing]); }
          // Touching pieces turn each other like gears.
          const slip = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx - (a.w + b.w) * r;
          a.w += (slip / r) * 0.04;
          b.w += (slip / r) * 0.04;
        }
      }
      for (const b of bodies) {
        if (b.held) continue;
        if (b.x < r) { if (!pass && b.vx < -120) hits.push([b, 1, 0, -b.vx * 2]); b.x = r; }
        if (b.x > w - r) { if (!pass && b.vx > 120) hits.push([b, 1, 0, -b.vx * 2]); b.x = w - r; }
        if (b.y > h - r) { if (!pass && b.vy > 120) hits.push([b, 0, 1, -b.vy * 2]); b.y = h - r; }
      }
    }
    let quick = 0;
    for (const b of bodies) {
      if (!b.held) { b.vx = (b.x - b.px) / STEP; b.vy = (b.y - b.py) / STEP; }
      if (b.y > h - r - 1 && !b.held) {
        b.w += (b.vx / r - b.w) * 0.25;
        b.vx *= 0.992;
      }
      b.w *= 0.995;
      b.a += b.w * STEP;
      quick = Math.max(quick, Math.abs(b.vx), Math.abs(b.vy), Math.abs(b.w * r));
    }
    for (const [b, nx, ny, amount] of hits) if (!b.held) {
      b.vx += nx * amount * 0.5 * BOUNCE;
      b.vy += ny * amount * 0.5 * BOUNCE;
    }
    still = quick < 14 ? still + STEP : 0;
  }

  const draw = () => {
    for (const b of bodies) {
      b.el.style.transform = `translate(${(b.x - r).toFixed(1)}px,${(b.y - r).toFixed(1)}px)`;
      (b.el.firstElementChild as HTMLElement).style.transform = `rotate(${b.a.toFixed(3)}rad)`;
    }
  };
  function tick(now: number) {
    spare += Math.min(0.05, (now - before) / 1000);
    before = now;
    for (; spare >= STEP; spare -= STEP) step();
    draw();
    frame = seen && (still < 0.6 || bodies.some((b) => b.held)) ? requestAnimationFrame(tick) : 0;
  }
  function wake() {
    still = 0;
    if (frame || !seen) return;
    before = performance.now();
    frame = requestAnimationFrame(tick);
  }

  for (const b of bodies) {
    let grab: { x: number; y: number; dx: number; dy: number } | null = null;
    let dragged = false;
    let trail: [number, number, number][] = [];
    const at = (e: PointerEvent) => { const o = box.getBoundingClientRect(); return [e.clientX - o.left, e.clientY - o.top] as const; };
    b.el.addEventListener('dragstart', (e) => e.preventDefault());
    b.el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      const [x, y] = at(e);
      grab = { x, y, dx: b.x - x, dy: b.y - y };
      dragged = false;
      trail = [[x, y, e.timeStamp]];
    });
    b.el.addEventListener('pointermove', (e) => {
      if (!grab) return;
      const [x, y] = at(e);
      if (!dragged && Math.hypot(x - grab.x, y - grab.y) > 6) {
        dragged = b.held = true;
        b.el.setPointerCapture(e.pointerId);
      }
      if (!dragged) return;
      b.x = Math.max(r, Math.min(w - r, x + grab.dx));
      b.y = Math.min(h - r, y + grab.dy);
      trail = [...trail.filter(([, , t]) => e.timeStamp - t < 80), [x, y, e.timeStamp]];
      wake();
    });
    const drop = (e: PointerEvent) => {
      if (b.held) {
        const [x0, y0, t0] = trail[0]!;
        const [x, y] = at(e);
        const time = Math.max(16, e.timeStamp - t0) / 1000;
        const thrown = e.type === 'pointerup';
        b.vx = thrown ? (x - x0) / time : 0;
        b.vy = thrown ? (y - y0) / time : 0;
      }
      b.held = false;
      grab = null;
      wake();
    };
    b.el.addEventListener('pointerup', drop);
    b.el.addEventListener('pointercancel', drop);
    b.el.addEventListener('click', (e) => { if (dragged) e.preventDefault(); dragged = false; });
  }

  // A poke in a gap between pieces, or a scroll, shakes the pile.
  box.addEventListener('pointerdown', (e) => {
    if (e.target !== box) return;
    const o = box.getBoundingClientRect();
    for (const b of bodies) {
      const [dx, dy] = [b.x - (e.clientX - o.left), b.y - (e.clientY - o.top)];
      const d = Math.hypot(dx, dy) || 1;
      const push = Math.max(0, 1 - d / (r * 6)) * 1300;
      b.vx += (dx / d) * push;
      b.vy += (dy / d) * push - push * 0.5;
    }
    wake();
  });
  let scrolled = scrollY;
  addEventListener('scroll', () => {
    const by = Math.max(-40, Math.min(40, scrollY - scrolled));
    scrolled = scrollY;
    if (!seen || Math.abs(by) < 4) return;
    for (const b of bodies) if (b.y > h - r * 6) b.vy -= Math.abs(by) * (3 + Math.random() * 5);
    wake();
  }, { passive: true });

  new IntersectionObserver(([entry]) => { seen = !!entry?.isIntersecting; wake(); }).observe(box);
  new ResizeObserver(() => {
    if (box.clientWidth === w && box.clientHeight === h) return;
    const [ow, oh] = [w, h];
    measure();
    for (const b of bodies) { b.x *= w / ow; b.y += h - oh; }
    wake();
  }).observe(box);
}
