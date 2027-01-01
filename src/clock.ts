import type { Crossing } from './engine';
import type { Source } from './letter';
export interface Measured { width: number; walk: number; flash: number; buffer: number; name: string; source: Source }
export function openClock(d: HTMLDialogElement, _c: Crossing, _done: (m: Measured) => void) { d.showModal(); }
