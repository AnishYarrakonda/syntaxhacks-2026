import { LIMITS, fmt } from './engine';

/** Time someone over a measured distance and hand back their speed in ft/s. */
export function openPace(dialog: HTMLDialogElement, done: (speed: number) => void) {
  dialog.innerHTML = `
    <div class="clock-top"><h2 id="clock-h">Time someone you know</h2><button class="x" aria-label="Close">×</button></div>
    <p>Mark out a distance. Have them walk it at their normal pace.</p>
    <div class="fields"><label>Distance, ft <input id="pace-ft" type="number" inputmode="decimal" min="5" max="200" step="any" value="13"></label></div>
    <button class="big" id="pace-btn">Start the clock</button>
    <p id="pace-out" role="status"></p>`;
  const q = <T extends HTMLElement>(id: string) => dialog.querySelector<T>(`#${id}`)!;
  dialog.querySelector<HTMLElement>('.x')!.onclick = () => dialog.close();
  let start = 0;
  let timer = 0;
  dialog.onclose = () => { clearInterval(timer); dialog.replaceChildren(); };
  q('pace-btn').onclick = () => {
    const btn = q('pace-btn');
    if (!start) {
      start = performance.now();
      q('pace-out').textContent = '';
      btn.textContent = 'Stop, 0.0 s';
      timer = window.setInterval(() => { btn.textContent = `Stop, ${((performance.now() - start) / 1000).toFixed(1)} s`; }, 100);
      return;
    }
    clearInterval(timer);
    const secs = (performance.now() - start) / 1000;
    start = 0;
    btn.textContent = 'Start the clock';
    const ft = q<HTMLInputElement>('pace-ft').valueAsNumber;
    const speed = ft / secs;
    if (!(ft >= 5) || speed < LIMITS.speed[0] || speed > LIMITS.speed[1]) {
      q('pace-out').textContent = ft >= 5 ? `${fmt(speed)} ft/s isn’t a walking pace. Check the distance and try again.` : 'The distance has to be at least 5 ft.';
      return;
    }
    dialog.close();
    done(Math.round(speed * 100) / 100);
  };
  dialog.showModal();
}
