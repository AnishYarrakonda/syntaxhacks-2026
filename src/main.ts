import '@fontsource-variable/overpass';
import '@fontsource/overpass-mono/700.css';
import './style.css';
import {
  LIMITS, PEOPLE, SAMPLE, checks, clamp, fmt, fromHash, judge, phaseAt, release, secondsNeeded, toHash,
  type Crossing, type Person,
} from './engine';
import { resetLed } from './led';
import { writeLetter, type Source } from './letter';
import { openClock } from './clock';
import { openPace } from './pace';
import { horn, isMuted, setEngine, setMuted, startSound, step, stopSound, tick } from './sound';
import { LURCH, World, type Walk } from './world';
import { LOOKS } from './world/figures';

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
  hold: 0,
  beforeFix: shared?.before ?? null as Crossing | null,
  letterEdited: false,
};

/** One crossing in first person. Time runs at real speed and starts just before WALK. */
interface Run extends Walk { turn: number | null; steered: boolean; stepped: boolean; steppedAt: number; stopped: number; arrived: number | null; caught: boolean; finished: boolean; honked: boolean; lastStep: number }
let run: Run | null = null;
const LEAD_IN = -2.4;

const people = (): Person[] =>
  state.you ? [...PEOPLE, { id: 'you', label: 'Person you timed', speed: state.you, kind: 'you' }] : PEOPLE;
const the = (p: Person) => (p.kind === 'you' ? 'the person you timed' : p.kind === 'walker' || p.kind === 'cane' ? `the person with a ${p.kind}` : `the ${p.label.toLowerCase()}`);
const feet = (n: number) => Math.max(1, Math.round(n));

let world: World | null = null;
try {
  world = new World($<HTMLCanvasElement>('scene'));
} catch {
  $('stage').classList.add('flat');
  $('tags').innerHTML = '<p>This browser can’t draw the 3D street. The timing, the letter and the signal reader below still work.</p>';
}

// ---------- time axis ----------

/** The axis stays put while a grip is dragged, otherwise the grip would run from the pointer. */
let frozenSpan: number | null = null;
function span(): number {
  if (frozenSpan) return frozenSpan;
  const c = state.crossing;
  const last = Math.max(...people().map((p) => c.stepOff + c.width / p.speed));
  return Math.min(Math.max(release(c) + 5, last + 2), release(c) * 2 + 12);
}

// ---------- rendering ----------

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
    const bare = state.source === 'sample' && !state.beforeFix && Object.entries(SAMPLE).every(([k, v]) => state.crossing[k as keyof Crossing] === v);
    history.replaceState(null, '', bare ? location.pathname + location.search : '#' + toHash(state.crossing, state.name, state.you, state.beforeFix));
  }, 300);
}

/** The slowest person caught in the road, or the slowest person if nobody is. */
function lead(): Person {
  const slowest = (l: Person[]) => l.reduce((a, b) => (b.speed < a.speed ? b : a));
  const late = people().filter((p) => judge(state.crossing, p.speed).outcome === 'stranded');
  return slowest(late.length ? late : people());
}

function render() {
  const c = state.crossing;
  const all = people();
  const s = span();
  const pct = (t: number) => `${Math.min(100, Math.max(0, (t / s) * 100))}%`;
  const end = release(c);
  const bar = $('bar');
  bar.style.setProperty('--walk', pct(c.walk));
  bar.style.setProperty('--flash', pct(c.walk + c.flash));
  bar.style.setProperty('--end', pct(end));
  $('t-walk').innerHTML = `<span>Walk </span>${fmt(c.walk)} s`;
  $('t-flash').innerHTML = `<span>Flashing hand </span>${fmt(c.flash)} s`;
  $('t-solid').textContent = `${fmt(c.buffer)} s`;

  const slider = (id: string, v: number, [lo, hi]: readonly [number, number]) => {
    const el = $(id);
    el.setAttribute('aria-valuemin', String(lo));
    el.setAttribute('aria-valuemax', String(hi));
    el.setAttribute('aria-valuenow', fmt(v));
    el.setAttribute('aria-valuetext', `${fmt(v)} seconds`);
  };
  slider('grip-walk', c.walk, LIMITS.walk);
  slider('grip-flash', c.flash, LIMITS.flash);
  slider('grip-solid', c.buffer, LIMITS.buffer);
  $<HTMLInputElement>('width').value = String(c.width);
  $('width-out').textContent = `${fmt(c.width)} ft`;

  $('pins').replaceChildren(...all.map((p) => {
    const pin = document.createElement('i');
    pin.style.left = pct(judge(c, p.speed).arrival);
    pin.style.background = LOOKS[p.kind].coat;
    pin.title = `${p.label} reaches the far curb at ${fmt(judge(c, p.speed).arrival)} s`;
    return pin;
  }));

  $('cast').innerHTML = all.map((p) => {
    const r = judge(c, p.speed);
    return `<button data-id="${p.id}" class="${r.outcome}" aria-label="Cross as ${the(p)}"><i style="background:${LOOKS[p.kind].coat}"></i><span>${p.label}</span><b>${r.outcome === 'across' ? `${fmt(-r.lateBy)} s to spare` : `${feet(r.shortBy)} ft short`}</b></button>`;
  }).join('') + `<button class="add" id="add-person">${state.you ? 'Remove the person you timed' : 'Add someone you know'}</button>`;

  const add = secondsNeeded(c, all);
  const fits = c.walk + add <= LIMITS.walk[1];
  const fix = $<HTMLButtonElement>('fix');
  fix.disabled = !state.beforeFix && (add === 0 || !fits);
  fix.textContent = state.beforeFix ? `Undo the extra ${fmt(c.walk - state.beforeFix.walk)} s` : !fits ? `Needs over ${LIMITS.walk[1]} s of walk` : add ? `Add ${add} s for everyone` : 'Everyone makes it';
  $('cross').textContent = `Cross as ${the(lead())}`;
  $('place-label').textContent = state.name || (state.source === 'sample' ? 'Sample crossing' : 'Your crossing');

  const late = all.filter((p) => judge(c, p.speed).outcome !== 'across');
  $('verdict').textContent = late.length
    ? `${late.length} of ${all.length} still in the road when cars get a green: ${late.map((p) => p.label.toLowerCase()).join(', ')}.`
    : 'Everyone reaches the far curb in time.';

  const rows = checks(c);
  const missed = rows.slice(0, 3).filter((k) => !k.pass).length;
  $('book-h').textContent = missed ? `This timing misses ${missed} of the 3 national checks`
    : late.length ? `It passes all 3 national checks. ${late.length} of ${all.length} people still don’t make it.`
      : 'It passes all 3 national checks, and everyone makes it';
  $('checks').innerHTML = rows.map((k) => `<tr class="${k.pass ? 'ok' : 'no'}"><th scope="row">${k.title}</th><td>${fmt(k.need)} s</td><td>${fmt(k.have)} s</td><td><b>${k.pass ? 'Meets' : `${fmt(k.need - k.have)} s short`}</b></td></tr>`).join('');

  renderLetter();
  syncHash();
}

function renderLetter() {
  const box = $<HTMLTextAreaElement>('letter-text');
  if (!state.letterEdited) box.value = writeLetter(state.beforeFix ?? state.crossing, people(), state.name, state.source);
  box.style.height = 'auto';
  box.style.height = `${box.scrollHeight + 4}px`;
  const measured = state.source === 'tapped' || state.source === 'video';
  $('letter-note').textContent = state.letterEdited ? 'You edited this letter. Clear it to start over.'
    : state.source === 'sample' ? 'These are sample numbers. Clock a real crosswalk before you send it.'
      : measured ? 'Written from your measurements. Check the road width first.'
        : 'Only send this if you measured these numbers.';
  $<HTMLAnchorElement>('mail-letter').href = `mailto:?subject=${encodeURIComponent(`Walk signal timing at ${state.name || 'a crossing'}`)}&body=${encodeURIComponent(box.value)}`;
}

// ---------- first person ----------

function startRun(p: Person) {
  startSound();
  scrollTo({ top: 0 });
  run = { person: p, feet: 0, moving: false, yaw: innerHeight > innerWidth ? -0.17 : 0, pitch: 0, turn: null, steered: false, stepped: false, steppedAt: 0, stopped: 0, arrived: null, caught: false, finished: false, honked: false, lastStep: 0 };
  state.time = LEAD_IN;
  document.body.classList.add('walking');
  $('hud').hidden = false;
  $('result').hidden = true;
  syncHud();
  $('stride').focus({ preventScroll: true });
}

function endRun() {
  run = null;
  stopSound();
  document.body.classList.remove('walking');
  $('hud').hidden = $('result').hidden = true;
  restart();
  $('cross').focus({ preventScroll: true });
}

function toggleStride() {
  if (!run || run.caught || run.finished || run.arrived !== null || state.time < 0) return;
  if (!run.stepped) run.steppedAt = state.time;
  run.stepped = true;
  run.moving = !run.moving;
  syncHud();
}

function syncHud() {
  if (!run) return;
  const left = state.crossing.width - run.feet;
  const waiting = state.time < 0;
  $('to-go').textContent = waiting ? 'Wait for the signal' : run.stepped ? `${feet(left)} ft to go` : 'Press Step off';
  const stride = $<HTMLButtonElement>('stride');
  const label = run.moving ? 'Stop' : run.stepped ? 'Keep walking' : 'Step off';
  if (stride.textContent !== label) stride.textContent = label;
  stride.disabled = waiting || run.caught;
  stride.classList.toggle('primary', !run.moving);
  $('sound').textContent = isMuted() ? 'Sound on' : 'Sound off';
}

function finish(made: boolean) {
  if (!run) return;
  run.finished = true;
  const c = state.crossing;
  const spare = release(c) - (run.arrived ?? state.time);
  const left = c.width - run.feet;
  const needed = secondsNeeded(c, people());
  const late = run.steppedAt - c.stepOff;
  const dawdled = run.stopped > 1;
  // A timing that works for a prompt start can still be too short for the start you made.
  const short = needed || (dawdled ? 0 : Math.ceil(run.steppedAt + c.width / run.person.speed - release(c)));
  const add = !made && short > 0 && c.walk + short <= LIMITS.walk[1] ? short : 0;
  $('hud').hidden = true;
  $('result').hidden = false;
  $('result').classList.toggle('bad', !made);
  $('result-h').textContent = made ? `Across, with ${fmt(Math.max(0, spare))} s to spare`
    : run.feet > 0 ? `The cars have a green. You are ${feet(left)} ft from the curb.` : 'The cars have a green. You never left the curb.';
  const passes = checks(c).slice(0, 3).every((k) => k.pass);
  const extra = state.beforeFix ? c.walk - state.beforeFix.walk : 0;
  $('result-why').textContent = made ? (extra ? `${fmt(extra)} more seconds did that.` : '')
    : !run.feet ? ''
    : dawdled ? `You stopped for ${Math.round(run.stopped)} s on the way.`
    : !needed && late > 0.2 ? `You stepped off ${fmt(run.steppedAt)} s into the walk sign. This timing allows ${fmt(c.stepOff)}.`
      : passes ? 'This signal passes all 3 national timing checks.' : '';
  const again = $('again');
  again.textContent = made ? 'Cross again' : add ? `Cross again with ${add} more second${add === 1 ? '' : 's'}` : 'Cross again';
  again.onclick = () => {
    const p = run!.person;
    if (add) addSeconds(add);
    startRun(p);
  };
  again.focus({ preventScroll: true });
}

function advanceRun(r: Run, dt: number) {
  const c = state.crossing;
  const before = state.time;
  state.time += dt;
  tick(before, state.time, phaseAt(c, state.time) === 'walk');
  if (before < 0 && state.time >= 0) { syncHud(); $('stride').focus({ preventScroll: true }); }
  if (r.moving) {
    r.feet += r.person.speed * dt;
    const stride = (1.1 + r.person.speed * 0.85) / 2;
    if (Math.floor(r.feet / stride) !== r.lastStep && r.person.kind !== 'wheelchair') {
      r.lastStep = Math.floor(r.feet / stride);
      step(r.person.kind === 'walker' || (r.person.kind === 'cane' && r.lastStep % 2 === 0));
    }
    if (r.feet > c.width + 5) r.moving = false;
  }
  else if (r.stepped && !r.finished && state.time < release(c)) r.stopped += dt;
  if (r.turn !== null && !r.steered) r.yaw += (r.turn - r.yaw) * (1 - Math.exp(-dt * 3.2));
  if (r.finished) return;
  const end = release(c);
  if (r.arrived === null && !r.caught && r.feet >= c.width && state.time <= end) {
    // Safe on the curb, you turn around and watch the cars go.
    r.arrived = state.time;
    r.steered = false;
    r.turn = -Math.PI * 0.87;
    $('hud').hidden = true;
  }
  if (r.arrived !== null) {
    if (state.time >= end) setEngine(1);
    if (state.time > r.arrived + 2.2) finish(true);
  }
  else if (state.time >= end) {
    if (!r.caught) {
      // You stop where the green finds you, and turn to face the nearest driver.
      r.caught = true;
      r.moving = r.steered = false;
      r.feet = Math.max(0, r.feet - r.person.speed * (r.feet > 0 ? state.time - end : 0));
      setEngine(1.6);
      if (r.feet > 0) r.turn = world?.facing(c, r.feet, innerWidth > innerHeight ? 0.38 : 0.02) ?? 0;
    }
    if (r.feet > 0 && !r.honked && state.time > end + LURCH) { r.honked = true; horn(); }
    if (state.time > end + 2.6) finish(false);
  }
  if (!r.finished) syncHud();
}

$('cross').onclick = () => startRun(lead());
$('cast').onclick = (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  if (b.id === 'add-person') {
    if (state.you) { state.you = null; render(); } else {
      openPace($<HTMLDialogElement>('clock'), (speed) => {
        state.you = speed;
        if (state.source === 'sample') state.source = 'edited';
        render();
        restart();
      });
    }
    return;
  }
  startRun(people().find((p) => p.id === b.dataset.id)!);
};
$('stride').onclick = toggleStride;
$('leave').onclick = $('back').onclick = endRun;
$('sound').onclick = () => { setMuted(!isMuted()); syncHud(); };
addEventListener('keydown', (e) => {
  if (!run) return;
  if (e.key === 'Escape') endRun();
  else if ((e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') && (e.key !== ' ' || (e.target as HTMLElement).tagName !== 'BUTTON')) { e.preventDefault(); toggleStride(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopSound(); else if (run) setEngine(0.5); });

const sceneEl = $('scene');
sceneEl.addEventListener('pointerdown', (e) => {
  if (!run) return;
  sceneEl.setPointerCapture(e.pointerId);
  run.steered = true;
  const [x0, y0, yaw, pitch] = [e.clientX, e.clientY, run.yaw, run.pitch];
  const k = 1.9 / Math.min(innerWidth, 900);
  const move = (ev: PointerEvent) => {
    if (!run) return;
    run.yaw = clamp(yaw - (ev.clientX - x0) * k, [-1.9, 1.9]);
    run.pitch = clamp(pitch + (ev.clientY - y0) * k, [-0.7, 0.5]);
  };
  const up = () => { sceneEl.removeEventListener('pointermove', move); };
  sceneEl.addEventListener('pointermove', move);
  sceneEl.addEventListener('pointerup', up, { once: true });
  sceneEl.addEventListener('pointercancel', up, { once: true });
});

// ---------- overview playback ----------

const playBtn = $('play');
function setPlaying(on: boolean) {
  state.playing = on;
  state.hold = 0;
  playBtn.classList.toggle('on', on);
  playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play');
}
function restart() {
  setPlaying(!calm);
  state.time = calm ? release(state.crossing) : 0;
}
playBtn.onclick = () => {
  if (!state.playing && state.time >= span()) state.time = 0;
  setPlaying(!state.playing);
};

let last = performance.now();
function frame(now: number) {
  // A long cap keeps first person in real time on slow machines. Tab switches still pause it.
  const dt = Math.min(run ? 0.4 : 0.1, (now - last) / 1000);
  last = now;
  const s = span();
  if (run) advanceRun(run, dt);
  else if (state.playing && !frozenSpan && !$<HTMLDialogElement>('clock').open) {
    if (state.time >= s) {
      state.hold += dt;
      if (state.hold > 1.4) { state.time = 0; state.hold = 0; }
    } else {
      // The overview runs fast and drops to real time as the cars are released.
      const near = Math.abs(state.time - release(state.crossing) - 0.9) < 1.4;
      state.time = Math.min(s, state.time + dt * (near ? 1 : 4));
    }
  }
  const seen = $('stage').getBoundingClientRect();
  if (world && seen.bottom > 0 && !$<HTMLDialogElement>('clock').open) {
    const tags = world.draw({ crossing: state.crossing, people: people(), time: state.time, walk: run }, dt);
    drawTags(tags);
  }
  $('playhead').style.left = `${Math.min(100, Math.max(0, (state.time / s) * 100))}%`;
  requestAnimationFrame(frame);
}

const tagEls = new Map<string, HTMLElement>();
function drawTags(tags: { id: string; text: string; x: number; y: number }[]) {
  // Lift a label that would cover the one in front of it.
  tags.sort((a, b) => b.y - a.y).forEach((t, i) => {
    for (const o of tags.slice(0, i)) if (Math.abs(o.x - t.x) < 96 && t.y > o.y - 32) t.y = o.y - 32;
  });
  for (const t of tags) {
    let el = tagEls.get(t.id);
    if (!el) { el = document.createElement('span'); tagEls.set(t.id, el); $('tags').append(el); }
    if (el.textContent !== t.text) el.textContent = t.text;
    el.style.transform = `translate(${Math.round(t.x)}px, ${Math.round(t.y)}px) translate(-50%, -100%)`;
    el.hidden = false;
  }
  for (const [id, el] of tagEls) if (!tags.some((t) => t.id === id)) el.hidden = true;
}

// ---------- signal bar ----------

const bar = $('bar');
function grip(id: string, key: 'walk' | 'flash' | 'buffer') {
  const el = $(id);
  const set = (v: number) => edit({ [key]: Math.round(v * 2) / 2 });
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    const x0 = e.clientX;
    const v0 = state.crossing[key];
    frozenSpan = span();
    const k = frozenSpan / bar.clientWidth;
    const move = (ev: PointerEvent) => set(v0 + (ev.clientX - x0) * k);
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      frozenSpan = null;
      render();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });
  el.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -0.5, ArrowDown: -0.5, ArrowRight: 0.5, ArrowUp: 0.5, PageUp: 5, PageDown: -5 }[e.key];
    if (!d) return;
    e.preventDefault();
    set(state.crossing[key] + d);
  });
}
grip('grip-walk', 'walk');
grip('grip-flash', 'flash');
grip('grip-solid', 'buffer');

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

$('width').oninput = () => edit({ width: $<HTMLInputElement>('width').valueAsNumber });

function addSeconds(n = secondsNeeded(state.crossing, people())) {
  state.beforeFix ??= { ...state.crossing };
  edit({ walk: state.crossing.walk + n }, true);
}
$('fix').onclick = () => {
  if (state.beforeFix) {
    const old = state.beforeFix;
    state.beforeFix = null;
    edit(old, true);
  } else addSeconds();
  restart();
};

// ---------- letter and clock ----------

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
  copy(`${location.origin}${location.pathname}#${toHash(state.crossing, state.name, state.you, state.beforeFix)}`, 'Link copied. It opens with these numbers.');

$('open-clock').onclick = () => openClock($<HTMLDialogElement>('clock'), state.crossing, (m) => {
  state.name = m.name;
  $<HTMLInputElement>('place').value = state.name;
  state.letterEdited = false;
  edit({ width: m.width, walk: m.walk, flash: m.flash, buffer: m.buffer });
  state.source = m.source;
  render();
  restart();
  scrollTo({ top: 0 });
});

addEventListener('hashchange', () => {
  const next = fromHash(location.hash);
  if (!next) return;
  const { before, ...rest } = next;
  Object.assign(state, rest, { source: 'link', beforeFix: before, letterEdited: false });
  $<HTMLInputElement>('place').value = state.name;
  render();
  restart();
});

const fonts = Promise.all([document.fonts.load('800 40px "Overpass Variable"'), document.fonts.load('700 20px "Overpass Mono"')]);
fonts.then(() => { resetLed(); world?.invalidateText(); renderLetter(); });
render();
restart();
requestAnimationFrame(frame);
