import { LANE_WIDTH, LIMITS, clamp, fmt, type Crossing } from './engine';
import { detect, readFrame, type Detection, type Reading } from './detect';
import type { Source } from './letter';

export interface Measured {
  width: number; walk: number; flash: number; buffer: number; name: string; source: Source;
}

const FPS = 10;
const MAX_SECONDS = 180;

export function openClock(dialog: HTMLDialogElement, current: Crossing, done: (m: Measured) => void) {
  /** Anything running in the open dialog stops when this aborts. */
  let job = new AbortController();
  const stop = () => { job.abort(); job = new AbortController(); };
  dialog.onclose = () => { stop(); dialog.replaceChildren(); };

  const shell = (title: string, body: string) => {
    stop();
    dialog.innerHTML = `<div class="clock-top"><h2 id="clock-h">${title}</h2><button class="x" aria-label="Close">×</button></div>${body}`;
    dialog.querySelector<HTMLElement>('.x')!.onclick = () => dialog.close();
  };
  const q = <T extends HTMLElement>(sel: string) => dialog.querySelector<T>(sel)!;

  function choose() {
    shell('Clock a real crosswalk', `
      <p>You need one full cycle: the solid hand, then WALK, then the flashing hand, until the hand stops flashing. Stand on the sidewalk.</p>
      <div class="ways">
        <button class="way" id="w-tap"><b>I’m standing there</b><span>Tap each time the signal changes.</span></button>
        <button class="way" id="w-video"><b>I have a video</b><span>It finds the changes in the footage.</span></button>
        <button class="way" id="w-sample"><b>Try a sample video</b><span>A computer-made clip, read the same way.</span></button>
      </div>
      <input type="file" id="file" accept="video/*" hidden>`);
    q('#w-tap').onclick = tap;
    q('#w-sample').onclick = () => video(`${import.meta.env.BASE_URL}sample-signal.mp4`, true);
    const file = q<HTMLInputElement>('#file');
    q('#w-video').onclick = () => file.click();
    file.onchange = () => file.files?.[0] && video(URL.createObjectURL(file.files[0]), false);
  }

  // ---------- tapping ----------

  function tap() {
    const steps = ['WALK lights up', 'The hand starts flashing', 'The hand stops flashing', 'Cross traffic gets a green'];
    shell('Tap when it happens', `
      <ol class="taps">${steps.map((s) => `<li>${s}<b></b></li>`).join('')}</ol>
      <button class="big" id="hit"></button>
      <div class="row"><button class="plain" id="again">Start over</button><button class="plain" id="skip" hidden>I can’t see that, use 3 s</button></div>`);
    const at: number[] = [];
    const items = [...dialog.querySelectorAll('.taps li')];
    const hit = q('#hit');
    const show = () => {
      items.forEach((li, i) => {
        li.className = i === at.length ? 'next' : i < at.length ? 'done' : '';
        li.querySelector('b')!.textContent = i < at.length ? `${fmt((at[i] - at[0]) / 1000)} s` : '';
      });
      hit.textContent = steps[at.length] ?? '';
      q('#skip').hidden = at.length !== 3;
    };
    const finish = (buffer: number) => confirm({
      walk: (at[1] - at[0]) / 1000, flash: (at[2] - at[1]) / 1000, buffer, source: 'tapped', guessed: at.length < 4,
    });
    hit.onpointerdown = (e) => {
      e.preventDefault();
      at.push(e.timeStamp);
      if (at.length === 4) finish((at[3] - at[2]) / 1000);
      else show();
    };
    // Keyboard and assistive tech. Pointer taps were already counted on the way down.
    hit.onclick = (e) => { if (e.detail === 0) { at.push(e.timeStamp); if (at.length === 4) finish((at[3] - at[2]) / 1000); else show(); } };
    q('#skip').onclick = () => finish(3);
    q('#again').onclick = () => { at.length = 0; show(); };
    show();
    hit.focus();
  }

  // ---------- video ----------

  async function video(src: string, sample: boolean) {
    shell('Box the signal', `
      <p id="v-help">Loading the video…</p>
      <div class="film"><canvas id="v-canvas"></canvas></div>
      <canvas id="v-strip" height="74" hidden></canvas>
      <p id="v-msg" role="status"></p>
      <div class="row"><button class="sign" id="v-go" disabled>Read the signal</button><button class="plain" id="v-back">Back</button></div>`);
    const { signal } = job;
    signal.addEventListener('abort', () => { if (!sample) URL.revokeObjectURL(src); });
    q('#v-back').onclick = choose;
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = src;
    const canvas = q<HTMLCanvasElement>('#v-canvas');
    const strip = q<HTMLCanvasElement>('#v-strip');
    const msg = q('#v-msg');
    const go = q<HTMLButtonElement>('#v-go');

    try {
      await once(v, 'loadeddata', signal, 20000);
      await seek(v, Math.min(0.1, v.duration / 2), signal);
    } catch {
      if (signal.aborted) return;
      q('#v-help').textContent = '';
      msg.textContent = 'This browser can’t open that video. Try an MP4, or tap along to the clip as it plays on another screen.';
      return;
    }
    if (!Number.isFinite(v.duration)) {
      q('#v-help').textContent = '';
      msg.textContent = 'That video doesn’t say how long it is. Save it as an MP4 and try again.';
      return;
    }
    const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    const ctx = canvas.getContext('2d')!;
    const crop = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const box = sample ? { x: 0.25, y: 0.18, w: 0.51, h: 0.42 } : { x: 0.3, y: 0.3, w: 0.4, h: 0.4 };

    const paint = () => {
      const [x, y, w, h] = [box.x * canvas.width, box.y * canvas.height, box.w * canvas.width, box.h * canvas.height];
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(12,13,14,.55)';
      ctx.beginPath();
      ctx.rect(0, 0, canvas.width, canvas.height);
      ctx.rect(x, y, w, h);
      ctx.fill('evenodd');
      ctx.strokeStyle = '#54b8ff';
      ctx.lineWidth = canvas.width / 180;
      ctx.strokeRect(x, y, w, h);
    };
    paint();
    q('#v-help').textContent = sample
      ? 'This clip is computer-made, with camera shake and grain added. The box is already around the signal. Drag to draw a new one.'
      : 'Drag a box tightly around the walk signal. Leave a little room if the camera moves.';
    go.disabled = false;

    let busy = false;
    canvas.onpointerdown = (e) => {
      if (busy) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      const at = (ev: PointerEvent) => {
        const r = canvas.getBoundingClientRect();
        return [clamp((ev.clientX - r.left) / r.width, [0, 1]), clamp((ev.clientY - r.top) / r.height, [0, 1])];
      };
      const [x0, y0] = at(e);
      const old = { ...box };
      canvas.onpointermove = (ev) => {
        const [x1, y1] = at(ev);
        Object.assign(box, { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) });
        paint();
      };
      canvas.onpointerup = canvas.onpointercancel = () => {
        canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = null;
        if (box.w < 0.03 || box.h < 0.03) Object.assign(box, old);
        paint();
      };
    };

    go.onclick = async () => {
      busy = true;
      go.disabled = true;
      strip.hidden = false;
      q('#clock-h').textContent = 'Reading the signal';
      const seconds = Math.min(v.duration, MAX_SECONDS);
      const total = Math.floor(seconds * FPS);
      const readings: Reading[] = [];
      const cw = 96;
      const ch = Math.max(8, Math.round((cw * box.h * v.videoHeight) / (box.w * v.videoWidth)));
      crop.canvas.width = cw;
      crop.canvas.height = Math.min(ch, 192);
      try {
        for (let i = 0; i < total; i++) {
          await seek(v, i / FPS + 0.01, signal);
          crop.drawImage(v, box.x * v.videoWidth, box.y * v.videoHeight, box.w * v.videoWidth, box.h * v.videoHeight, 0, 0, cw, crop.canvas.height);
          readings.push(readFrame(crop.getImageData(0, 0, cw, crop.canvas.height).data, cw, crop.canvas.height, i / FPS));
          if (i % 3 === 0 || i === total - 1) {
            paint();
            chart(strip, readings, total, null);
            msg.textContent = `${fmt(i / FPS, 0)} of ${fmt(seconds, 0)} s`;
          }
        }
      } catch {
        if (signal.aborted) return;
        busy = false;
        go.disabled = false;
        msg.textContent = 'The video stopped loading partway. Try again.';
        return;
      }
      const d = detect(readings);
      chart(strip, readings, total, d);
      busy = false;
      if (!d.ok) {
        q('#clock-h').textContent = 'Couldn’t read that one';
        msg.textContent = d.reason;
        go.disabled = false;
        go.textContent = 'Read it again';
        return;
      }
      const walk = d.walkEnd - d.walkStart;
      const flash = d.flashEnd - d.walkEnd;
      q('#clock-h').textContent = 'Found it';
      msg.innerHTML = `<b>WALK ${fmt(walk)} s, flashing hand ${fmt(flash)} s.</b> ${d.flashes} blinks counted across ${readings.length} frames.`;
      go.textContent = 'Use these times';
      go.disabled = false;
      canvas.onpointerdown = null;
      go.onclick = () => confirm({ walk, flash, buffer: 3, source: sample ? 'sample' : 'video', guessed: true, sample });
    };
  }

  // ---------- confirm ----------

  function confirm(m: { walk: number; flash: number; buffer: number; source: Source; guessed: boolean; sample?: boolean }) {
    shell('Now the road', `
      <p>Count the lanes you have to cross, including parking and turn lanes. Lanes are usually 10 to 12 feet, so this uses ${LANE_WIDTH}. If you can measure the road, use that instead.</p>
      <div class="fields">
        <label>Lanes <input type="number" id="c-lanes" min="2" max="12" step="1" inputmode="numeric"></label>
        <label>Road width, ft <input type="number" id="c-width" step="any" inputmode="decimal"></label>
      </div>
      <div class="fields">
        <label>Walk, s <input type="number" id="c-walk" step="any" inputmode="decimal"></label>
        <label>Flashing, s <input type="number" id="c-flash" step="any" inputmode="decimal"></label>
        <label>Solid, s <input type="number" id="c-buffer" step="any" inputmode="decimal"></label>
      </div>
      ${m.guessed ? '<p class="hint">Solid is the gap between the hand going solid and cross traffic getting a green. It wasn’t measured, so 3 s is assumed. Change it if you timed it.</p>' : ''}
      <label class="wide">Where is it? <input type="text" id="c-name" maxlength="80" placeholder="Main St at 2nd Ave, north side" autocomplete="off"></label>
      <p id="c-msg" role="alert"></p>
      <div class="row"><button class="sign" id="c-go">See who makes it</button><button class="plain" id="c-back">Clock it again</button></div>`);
    const num = (id: string) => q<HTMLInputElement>(`#c-${id}`);
    num('walk').value = fmt(m.walk);
    num('flash').value = fmt(m.flash);
    num('buffer').value = fmt(m.buffer);
    num('width').value = fmt(current.width);
    num('lanes').value = String(Math.max(2, Math.round(current.width / LANE_WIDTH)));
    if (m.sample) q<HTMLInputElement>('#c-name').value = 'Sample video';
    num('lanes').oninput = () => {
      const n = num('lanes').valueAsNumber;
      if (n > 0) num('width').value = fmt(clamp(n * LANE_WIDTH, LIMITS.width));
    };
    q('#c-back').onclick = choose;
    q('#c-go').onclick = () => {
      const bad = (['width', 'walk', 'flash', 'buffer'] as const).find((k) => {
        const n = num(k).valueAsNumber;
        return !(n >= LIMITS[k][0] && n <= LIMITS[k][1]);
      });
      if (bad) {
        q('#c-msg').textContent = `${{ width: 'Road width', walk: 'Walk', flash: 'Flashing', buffer: 'Solid' }[bad]} has to be between ${LIMITS[bad][0]} and ${LIMITS[bad][1]}.`;
        num(bad).focus();
        return;
      }
      const out: Measured = {
        width: num('width').valueAsNumber, walk: num('walk').valueAsNumber, flash: num('flash').valueAsNumber,
        buffer: num('buffer').valueAsNumber, name: q<HTMLInputElement>('#c-name').value.trim(), source: m.source,
      };
      dialog.close();
      done(out);
    };
  }

  choose();
  dialog.showModal();
}

function once(v: HTMLVideoElement, event: string, signal: AbortSignal, ms: number): Promise<void> {
  return new Promise((ok, fail) => {
    const end = (fn: () => void) => () => {
      clearTimeout(timer);
      v.removeEventListener(event, good);
      v.removeEventListener('error', bad);
      signal.removeEventListener('abort', bad);
      fn();
    };
    const good = end(ok);
    const bad = end(() => fail(new Error(event)));
    const timer = setTimeout(bad, ms);
    v.addEventListener(event, good);
    v.addEventListener('error', bad);
    signal.addEventListener('abort', bad);
  });
}

async function seek(v: HTMLVideoElement, t: number, signal: AbortSignal) {
  const wait = once(v, 'seeked', signal, 8000);
  v.currentTime = Math.min(t, v.duration - 0.01);
  await wait;
}

/** What the reader sees: white lamp level above the line, orange below, and the changes it settled on. */
function chart(cv: HTMLCanvasElement, r: Reading[], total: number, d: Detection | null) {
  const w = (cv.width = cv.clientWidth * 2 || 800);
  const h = (cv.height = 148);
  const c = cv.getContext('2d')!;
  const sums = (k: 'white' | 'orange') => r.map((x) => (d?.ok ? x[k][d.strip] : x[k].reduce((a, b) => a + b, 0)));
  const mid = h * 0.5;
  const lane = (k: 'white' | 'orange', color: string, dir: number) => {
    const v = sums(k);
    const lo = Math.min(...v);
    const top = Math.max(...v) - lo || 1;
    c.fillStyle = color;
    v.forEach((y, i) => {
      const len = ((y - lo) / top) * mid * 0.86;
      c.fillRect((i / total) * w, dir < 0 ? mid - len : mid, w / total + 0.5, len);
    });
  };
  c.fillStyle = '#1d2022';
  c.fillRect(0, 0, w, h);
  lane('white', '#fdfdf4', -1);
  lane('orange', '#ff7a1a', 1);
  if (d?.ok) {
    c.fillStyle = '#54b8ff';
    for (const t of [d.walkStart, d.walkEnd, d.flashEnd]) c.fillRect(((t * FPS) / total) * w - 2, 0, 5, h);
  }
}
