import '@fontsource-variable/overpass';
import '@fontsource/overpass-mono/700.css';
import './style.css';
import {
  LIMITS, PEOPLE, SAMPLE, checks, clamp, fmt, fromHash, judge, phaseAt, release, secondsNeeded, toHash,
  type Crossing, type Person,
} from './engine';
import { LOOKS } from './figures';
import { resetLed } from './led';
import { Scene } from './scene';
import { writeLetter, type Source } from './letter';
import { openClock } from './clock';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const shared = fromHash(location.hash);
const state = {
  crossing: shared?.crossing ?? { ...SAMPLE },
  name: shared?.name ?? '',
  you: shared?.you ?? null as number | null,
  source: (shared ? 'link' : 'sample') as Source,
  time: 0,
  playing: !calm,
  rate: 4,
  hold: 0,
  beforeFix: null as Crossing | null,
  letterEdited: false,
};

const people = (): Person[] =>
  state.you ? [...PEOPLE, { id: 'you', label: 'Person you timed', speed: state.you, kind: 'you' }] : PEOPLE;

const scene = new Scene($<HTMLCanvasElement>('scene'));

// ---------- time axis ----------

/** The axis stays put while something is being dragged, otherwise the handle would run from the pointer. */
let frozenSpan: number | null = null;
function span(): number {
  if (frozenSpan) return frozenSpan;
  const c = state.crossing;
  const last = Math.max(...people().map((p) => c.stepOff + c.width / p.speed));
  return Math.min(Math.max(release(c) + 5, last + 2), release(c) * 2 + 12);
}

// ---------- rendering ----------

interface Stepper { key: 'width' | 'walk' | 'flash' | 'buffer'; label: string; unit: string; input: HTMLInputElement }
const steppers: Stepper[] = ([
  ['width', 'Road width', 'ft'], ['walk', 'Walk', 's'], ['flash', 'Flashing hand', 's'], ['buffer', 'Solid hand', 's'],
] as const).map(([key, label, unit]) => {
  const box = document.createElement('div');
  box.className = 'stepper';
  box.innerHTML = `<label for="in-${key}">${label}</label><div><button aria-label="Less ${label.toLowerCase()}">−</button><input id="in-${key}" type="number" inputmode="decimal" step="any"><span>${unit}</span><button aria-label="More ${label.toLowerCase()}">+</button></div>`;
  const input = box.querySelector('input')!;
  const [less, more] = box.querySelectorAll('button');
  less.onclick = () => edit({ [key]: state.crossing[key] - 1 });
  more.onclick = () => edit({ [key]: state.crossing[key] + 1 });
  input.onchange = () => {
    if (input.value.trim() !== '' && Number.isFinite(input.valueAsNumber)) edit({ [key]: input.valueAsNumber });
    else render();
  };
  $('steppers').append(box);
  return { key, label, unit, input };
});

function edit(change: Partial<Crossing>, keepFix = false) {
  const next = { ...state.crossing, ...change };
  for (const k of ['width', 'walk', 'flash', 'buffer'] as const) next[k] = Math.round(clamp(next[k], LIMITS[k]) * 10) / 10;
  next.stepOff = Math.round(clamp(next.stepOff, [0, next.walk]) * 10) / 10;
  state.crossing = next;
  if (!keepFix) state.beforeFix = null;
  const timing = 'walk' in change || 'flash' in change || 'buffer' in change;
  if (!keepFix && (state.source === 'sample' || timing)) state.source = 'edited';
  render();
}

let hashTimer = 0;
function syncHash() {
  clearTimeout(hashTimer);
  hashTimer = window.setTimeout(() => {
    if (state.source === 'sample') return;
    history.replaceState(null, '', '#' + toHash(state.crossing, state.name, state.you));
  }, 300);
}

function verdictText(): string {
  const c = state.crossing;
  const late = people().filter((p) => judge(c, p.speed).outcome === 'stranded');
  const wait = people().filter((p) => judge(c, p.speed).outcome === 'island');
  const names = (l: Person[]) => l.map((p) => p.label.toLowerCase()).join(', ');
  if (late.length) return `${late.length} of ${people().length} still in the road when cars get a green: ${names(late)}.`;
  if (wait.length) return `${wait.length} of ${people().length} must wait on the island: ${names(wait)}.`;
  return 'Everyone reaches the far curb in time.';
}

const pinsEl = $('pins');
function render() {
  const c = state.crossing;
  const s = span();
  const pct = (t: number) => `${Math.min(100, Math.max(0, (t / s) * 100))}%`;
  const bar = $('bar');
  const end = release(c);
  bar.style.setProperty('--walk', pct(c.walk));
  bar.style.setProperty('--flash', pct(c.walk + c.flash));
  bar.style.setProperty('--end', pct(end));
  bar.style.setProperty('--off', pct(c.stepOff));

  const slider = (id: string, v: number, [lo, hi]: readonly [number, number], text: string) => {
    const el = $(id);
    el.setAttribute('aria-valuemin', String(lo));
    el.setAttribute('aria-valuemax', String(hi));
    el.setAttribute('aria-valuenow', fmt(v));
    el.setAttribute('aria-valuetext', text);
  };
  slider('grip-walk', c.walk, LIMITS.walk, `${fmt(c.walk)} seconds`);
  slider('grip-flash', c.flash, LIMITS.flash, `${fmt(c.flash)} seconds`);
  slider('grip-off', c.stepOff, [0, c.walk], `${fmt(c.stepOff)} seconds`);
  slider('curb', c.width, LIMITS.width, `${fmt(c.width)} feet`);
  $('curb-ft').textContent = `${fmt(c.width)} ft`;

  pinsEl.replaceChildren(...people().map((p, i) => {
    const r = judge(c, p.speed);
    const pin = document.createElement('div');
    pin.className = `pin ${r.outcome}`;
    pin.style.left = pct(r.arrival);
    pin.style.setProperty('--coat', LOOKS[p.kind].coat);
    pin.style.setProperty('--row', String(i));
    pin.title = `${p.label} reaches the far curb at ${fmt(r.arrival)} s`;
    pin.innerHTML = `<i></i><span>${fmt(r.arrival, 0)} s</span>`;
    return pin;
  }));

  for (const st of steppers) if (document.activeElement !== st.input || Number(st.input.value) !== c[st.key]) st.input.value = fmt(c[st.key]);
  $<HTMLInputElement>('island').checked = c.island;

  const add = secondsNeeded(c, people());
  const fix = $<HTMLButtonElement>('fix');
  fix.disabled = !state.beforeFix && add === 0;
  fix.textContent = state.beforeFix ? `Undo the extra ${fmt(c.walk - state.beforeFix.walk)} s`
    : add ? `Add ${add} s for everyone` : 'Everyone makes it';

  $('place-label').textContent = state.name || (state.source === 'sample' ? 'Sample crossing' : 'Your crossing');
  $('verdict').textContent = verdictText();

  const rows = checks(c);
  const main = rows.slice(0, 3).filter((k) => !k.pass).length;
  const late = people().filter((p) => judge(c, p.speed).outcome !== 'across').length;
  $('book-sum').textContent = main ? `This timing misses ${main} of the 3 national checks.`
    : late ? `This timing passes all 3 national checks, and ${late} of ${people().length} people still don’t make it.`
      : 'This timing passes all 3 national checks, and everyone makes it.';
  $('checks').innerHTML = rows.map((k) => `<tr class="${k.pass ? 'ok' : 'no'}"><th scope="row">${k.title}<small>${k.how}</small></th><td>${fmt(k.need)} s</td><td>${fmt(k.have)} s</td><td><b>${k.pass ? 'Meets' : `Short ${fmt(k.need - k.have)} s`}</b></td></tr>`).join('');

  $('people').innerHTML = people().map((p) => {
    const r = judge(c, p.speed);
    const says = r.outcome === 'across' ? `across with ${fmt(-r.lateBy)} s to spare`
      : r.outcome === 'island' ? 'waits on the island' : `${Math.max(1, Math.round(r.shortBy))} ft short`;
    return `<li class="${r.outcome}"><i style="background:${LOOKS[p.kind].coat}"></i><span>${p.label}</span><span>${fmt(p.speed, 2)} ft/s</span><b>${says}</b></li>`;
  }).join('');
  $('pace-clear').hidden = !state.you;

  renderLetter();
  syncHash();
}

function renderLetter() {
  const box = $<HTMLTextAreaElement>('letter-text');
  if (!state.letterEdited) box.value = writeLetter(state.beforeFix ?? state.crossing, people(), state.name, state.source);
  box.style.height = 'auto';
  box.style.height = `${box.scrollHeight + 4}px`;
  const measured = state.source === 'tapped' || state.source === 'video';
  $('letter-note').textContent = state.letterEdited ? 'You edited this letter, so it no longer follows the numbers above. Clear the box to start over.'
    : state.source === 'sample' ? 'These are sample numbers. Clock a real crosswalk before you send this.'
      : measured ? 'Written from the numbers you measured. Check the road width before you send it.'
        : 'Written from the numbers above. Only send it if you measured them.';
  const place = state.name || 'a crossing';
  $<HTMLAnchorElement>('mail-letter').href = `mailto:?subject=${encodeURIComponent(`Walk signal timing at ${place}`)}&body=${encodeURIComponent(box.value)}`;
}

// ---------- playback ----------

const playBtn = $('play');
function setPlaying(on: boolean) {
  state.playing = on;
  state.hold = 0;
  playBtn.classList.toggle('on', on);
  playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play');
}
function restart() {
  state.time = 0;
  setPlaying(!calm);
  if (calm) state.time = release(state.crossing);
}
playBtn.onclick = () => {
  if (!state.playing && state.time >= span()) state.time = 0;
  setPlaying(!state.playing);
};
$('rate').onclick = () => {
  state.rate = state.rate === 4 ? 1 : 4;
  $('rate').textContent = state.rate === 4 ? 'Speed: fast' : 'Speed: real';
};

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const s = span();
  if (state.playing && !frozenSpan) {
    if (state.time >= s) {
      state.hold += dt;
      if (state.hold > 1.4) { state.time = 0; state.hold = 0; }
    } else {
      // Slow down as cars are released, so the moment that matters is readable.
      const near = Math.abs(state.time - release(state.crossing) - 0.6) < 1.1;
      state.time = Math.min(s, state.time + dt * (state.rate === 1 ? 1 : near ? 1 : 4));
    }
  }
  scene.draw({ crossing: state.crossing, people: people(), time: state.time });
  const g = scene.geo;
  if (g) {
    const curb = $('curb');
    curb.style.transform = `translate(${g.right}px, ${g.bandBottom}px)`;
  }
  $('playhead').style.left = `${Math.min(100, (state.time / s) * 100)}%`;
  $('now').textContent = `${state.time.toFixed(1)} s`;
  $('rail').dataset.phase = phaseAt(state.crossing, state.time);
  requestAnimationFrame(frame);
}

// ---------- direct manipulation ----------

function draggable(el: HTMLElement, opts: {
  start: () => number; perPx: () => number; set: (v: number) => void; step: number; freeze?: boolean;
}) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    const x0 = e.clientX;
    const v0 = opts.start();
    const k = opts.perPx();
    if (opts.freeze) frozenSpan = span();
    el.classList.add('held');
    const move = (ev: PointerEvent) => opts.set(v0 + (ev.clientX - x0) * k);
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.classList.remove('held');
      if (opts.freeze) { frozenSpan = null; render(); }
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });
  el.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 5, PageDown: -5 }[e.key];
    if (!d) return;
    e.preventDefault();
    opts.set(opts.start() + d * opts.step);
  });
}

const bar = $('bar');
const secPerPx = () => span() / bar.clientWidth;
const half = (v: number) => Math.round(v * 2) / 2;
draggable($('grip-walk'), { start: () => state.crossing.walk, perPx: secPerPx, step: 0.5, freeze: true, set: (v) => edit({ walk: half(v) }) });
draggable($('grip-flash'), { start: () => state.crossing.flash, perPx: secPerPx, step: 0.5, freeze: true, set: (v) => edit({ flash: half(v) }) });
draggable($('grip-off'), { start: () => state.crossing.stepOff, perPx: secPerPx, step: 0.5, freeze: true, set: (v) => edit({ stepOff: half(v) }) });
draggable($('curb'), { start: () => state.crossing.width, perPx: () => 1 / scene.geo.ppf, step: 1, set: (v) => edit({ width: Math.round(v) }) });

bar.addEventListener('pointerdown', (e) => {
  setPlaying(false);
  bar.setPointerCapture(e.pointerId);
  const seek = (ev: PointerEvent) => {
    const r = bar.getBoundingClientRect();
    state.time = clamp(((ev.clientX - r.left) / r.width) * span(), [0, span()]);
  };
  seek(e);
  const up = () => { bar.removeEventListener('pointermove', seek); };
  bar.addEventListener('pointermove', seek);
  bar.addEventListener('pointerup', up, { once: true });
  bar.addEventListener('pointercancel', up, { once: true });
});

$<HTMLInputElement>('island').onchange = (e) => edit({ island: (e.target as HTMLInputElement).checked });
$('fix').onclick = () => {
  if (state.beforeFix) {
    const old = state.beforeFix;
    state.beforeFix = null;
    edit(old, true);
  } else {
    state.beforeFix = { ...state.crossing };
    edit({ walk: state.crossing.walk + secondsNeeded(state.crossing, people()) }, true);
  }
  restart();
};

// ---------- pace, letter, clock ----------

// On a phone the clock button would sit on top of the cars, so it moves down beside the transport.
const narrow = matchMedia('(max-width: 760px)');
const placeClock = () => (narrow.matches ? $('now') : document.querySelector('.blade')!).after($('open-clock'));
narrow.addEventListener('change', placeClock);
placeClock();

let paceStart = 0;
$('pace-btn').onclick = () => {
  const btn = $('pace-btn');
  const out = $('pace-out');
  if (!paceStart) {
    paceStart = performance.now();
    btn.textContent = 'Stop at the mark';
    out.textContent = 'Timing…';
    return;
  }
  const secs = (performance.now() - paceStart) / 1000;
  paceStart = 0;
  btn.textContent = 'Start walking';
  const ft = $<HTMLInputElement>('pace-ft').valueAsNumber;
  const speed = ft / secs;
  if (!(ft >= 5) || speed < LIMITS.speed[0] || speed > LIMITS.speed[1]) {
    out.textContent = `That came out as ${Number.isFinite(speed) ? fmt(speed) : 'no'} ft/s, which isn’t a walking pace. Check the distance and try again.`;
    return;
  }
  state.you = Math.round(speed * 100) / 100;
  if (state.source === 'sample') state.source = 'edited';
  out.textContent = `${fmt(ft)} ft in ${fmt(secs)} s is ${fmt(state.you, 2)} ft/s. They are on the crosswalk now.`;
  render();
  restart();
};
$('pace-clear').onclick = () => {
  state.you = null;
  $('pace-out').textContent = '';
  render();
};

$<HTMLInputElement>('place').value = state.name;
$('place').oninput = () => {
  state.name = $<HTMLInputElement>('place').value;
  if (state.source === 'sample' && state.name) state.source = 'edited';
  render();
};
$('letter-text').oninput = () => {
  state.letterEdited = $<HTMLTextAreaElement>('letter-text').value.trim() !== '';
  renderLetter();
};

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    $('copied').textContent = done;
  } catch {
    $('copied').textContent = 'Your browser blocked copying. Select the text and copy it by hand.';
  }
}
$('copy-letter').onclick = () => copy($<HTMLTextAreaElement>('letter-text').value, 'Letter copied.');
$('copy-link').onclick = () =>
  copy(`${location.origin}${location.pathname}#${toHash(state.crossing, state.name, state.you)}`, 'Link copied. It opens with these numbers.');

$('open-clock').onclick = () => openClock($<HTMLDialogElement>('clock'), state.crossing, (m) => {
  state.name = m.name;
  $<HTMLInputElement>('place').value = state.name;
  state.letterEdited = false;
  edit({ width: m.width, walk: m.walk, flash: m.flash, buffer: m.buffer, island: false });
  state.source = m.source;
  render();
  restart();
  scrollTo({ top: 0 });
});

addEventListener('hashchange', () => {
  const next = fromHash(location.hash);
  if (!next) return;
  Object.assign(state, next, { source: 'link', beforeFix: null, letterEdited: false });
  $<HTMLInputElement>('place').value = state.name;
  render();
  restart();
});

document.fonts.load('800 40px "Overpass Variable"').then(() => scene.invalidate());
document.fonts.load('700 20px "Overpass Mono"').then(() => resetLed());
render();
restart();
requestAnimationFrame(frame);
