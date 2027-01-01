import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group,
  HemisphereLight, IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, RingGeometry, Scene, SphereGeometry, Vector3, WebGLRenderer, type Texture,
} from 'three';
import { judge, positionAt, release, type Crossing, type Person } from '../engine';
import { paintSignal, signalKey } from '../led';
import { Car } from './cars';
import { Figure } from './figures';
import {
  BAND, REACH, STOP, canvas, facade, farRoadTexture, lanesFor, roadTexture, sidewalkTexture, tactileTexture, texture, verdictTexture,
} from './textures';

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** ?quality=high turns off the automatic drop in detail on slow machines. */
const PINNED = new URLSearchParams(location.search).get('quality') === 'high';
const HORIZON = '#e7a77c';
const CURB = 0.5;
/** Seconds after the green when the driver facing you lets off the brake. */
export const LURCH = 1;

export interface Walk { person: Person; feet: number; moving: boolean; yaw: number; pitch: number }
export interface View { crossing: Crossing; people: Person[]; time: number; walk: Walk | null }
export interface Tag { id: string; text: string; x: number; y: number }

/** Everything drawn in the street. One unit is one foot: x runs curb to curb, z runs along the road. */
export class World {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(40, 1, 0.3, 900);
  private readonly sun = new DirectionalLight('#ffc08a', 2.6);
  private readonly road = new Mesh(new PlaneGeometry(1, REACH * 2), new MeshStandardMaterial({ roughness: 0.93 }));
  private readonly farRoads: Mesh[] = [];
  private readonly verdict: Mesh;
  private readonly farSide = new Group();
  private readonly cars: Car[] = [];
  private readonly figures = new Map<string, Figure>();
  private readonly rings = new Map<string, Mesh>();
  private readonly led: { ctx: CanvasRenderingContext2D; map: CanvasTexture };
  private ledKey = '';
  private readonly facades: { repaint: () => void; map: CanvasTexture; lit: CanvasTexture }[] = [];
  private readonly redLamp = new MeshBasicMaterial({ toneMapped: false });
  private readonly greenLamp = new MeshBasicMaterial({ toneMapped: false });
  private width = 0;
  private words = '';
  private look = new Vector3();
  private settled = false;
  private wasWalking = false;
  private pace = 1 / 60;
  private detail = 2;

  constructor(private readonly el: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;

    const sky = this.buildSky();
    this.scene.add(sky);
    this.scene.fog = new Fog('#dca27c', 90, 430);
    const env = new Scene();
    env.add(sky.clone());
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(env, 0, 1, 1000).texture;
    this.scene.environmentIntensity = 0.5;
    pmrem.dispose();

    this.scene.add(new HemisphereLight('#a9bfe0', '#6b5a4c', 1.5));
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun, this.sun.target);

    this.road.rotation.x = -Math.PI / 2;
    this.road.receiveShadow = true;
    this.scene.add(this.road);
    for (const s of [-1, 1]) {
      const m = new Mesh(new PlaneGeometry(1, 600), new MeshStandardMaterial({ roughness: 0.93 }));
      m.rotation.x = -Math.PI / 2;
      m.position.z = s * (REACH + 300);
      m.receiveShadow = true;
      this.farRoads.push(m);
      this.scene.add(m);
    }
    this.verdict = new Mesh(new PlaneGeometry(1, 1), new MeshStandardMaterial({ transparent: true, roughness: 0.9, depthWrite: false }));
    this.verdict.rotation.x = -Math.PI / 2;
    this.verdict.receiveShadow = true;
    this.verdict.renderOrder = 1;
    this.scene.add(this.verdict);

    const [cv, ctx] = canvas(704, 400);
    this.led = { ctx, map: texture(cv) };
    const near = new Group();
    this.buildSide(near, 1);
    this.buildSide(this.farSide, 2);
    near.rotation.y = Math.PI;
    this.scene.add(near, this.farSide);
  }

  private buildSky() {
    const [cv, c] = canvas(16, 512);
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#3f5f8a');
    g.addColorStop(0.3, '#7d93ae');
    g.addColorStop(0.42, '#d3b3a2');
    g.addColorStop(0.49, '#f3b47e');
    g.addColorStop(0.52, HORIZON);
    g.addColorStop(1, '#5d5049');
    c.fillStyle = g;
    c.fillRect(0, 0, 16, 512);
    const sky = new Mesh(new SphereGeometry(700, 24, 24), new MeshBasicMaterial({ map: texture(cv), side: BackSide, fog: false }));
    return sky;
  }

  /** One sidewalk with its buildings. Local x = 0 is the curb and +x runs away from the road. */
  private buildSide(g: Group, seed: number) {
    const slab = sidewalkTexture();
    slab.repeat.set(16 / 5, 1100 / 5);
    const walk = new Mesh(new BoxGeometry(16, CURB, 1100), [1, 1, 0, 1, 1, 1].map((v) => new MeshStandardMaterial(v ? { color: '#a39d90', roughness: 0.95 } : { map: slab, roughness: 0.95 })));
    walk.position.set(8.01, CURB / 2, 0);
    walk.receiveShadow = true;
    g.add(walk);
    const pad = tactileTexture();
    pad.repeat.set(2, 12);
    const tactile = new Mesh(new PlaneGeometry(2.4, BAND * 2), new MeshStandardMaterial({ map: pad, roughness: 0.8 }));
    tactile.rotation.x = -Math.PI / 2;
    tactile.position.set(1.7, CURB + 0.02, 0);
    tactile.receiveShadow = true;
    g.add(tactile);

    const walls = ['#8c5a45', '#a58f74', '#6f7479', '#9a7b62', '#7b4f43', '#b3a58e'];
    let shop = seed * 2;
    let z = -430;
    for (let i = 0; z < 430; i++) {
      const bays = 4 + ((i * 7 + seed * 3) % 5);
      const floors = 1 + ((i * 5 + seed * 2) % 4);
      const [w, h] = [bays * 7.5, floors * 11.5 + 16];
      const f = facade(i * 3 + seed, floors, bays, walls[(i * 2 + seed) % walls.length], shop, Math.abs(z + w / 2) < 100);
      shop += f.shops;
      this.facades.push(f);
      const front = new MeshStandardMaterial({ map: f.map, emissiveMap: f.lit, emissive: '#ffffff', emissiveIntensity: 1.1, roughness: 0.9 });
      const side = new MeshStandardMaterial({ color: walls[(i * 2 + seed) % walls.length], roughness: 0.95 });
      const b = new Mesh(new BoxGeometry(40, h, w - 0.6), [side, front, side, side, side, side]);
      b.position.set(36.2, h / 2, z + w / 2);
      b.receiveShadow = true;
      g.add(b);
      z += w;
    }
    const metal = new MeshStandardMaterial({ color: '#3d4347', roughness: 0.5, metalness: 0.6 });
    const bark = new MeshStandardMaterial({ color: '#4b3a2c', roughness: 1 });
    const leaves = (seed === 1 ? ['#8a7a3c', '#9c8a45', '#75692f'] : ['#6f7a42', '#838c4f', '#5c6837']).map((color) => new MeshStandardMaterial({ color, roughness: 1, flatShading: true }));
    const clump = new IcosahedronGeometry(1, 1);
    const add = (m: Mesh, x: number, y: number, zz: number) => { m.position.set(x, y, zz); m.castShadow = true; g.add(m); return m; };
    // The near side is turned around, so its negative z is the end closest to the overview camera.
    for (const zz of seed === 1 ? [38, 78] : [-78, -38, 38, 78]) {
      add(new Mesh(new CylinderGeometry(0.28, 0.4, 9, 7), bark), 4.2, 4.5, zz);
      for (let i = 0; i < 17; i++) {
        // Points spread evenly over an egg, each with its own size and turn.
        const up = 1 - (2 * i + 1) / 17;
        const a = i * 2.4 + zz;
        const out = Math.sqrt(1 - up * up) * 2.7;
        const leaf = add(new Mesh(clump, leaves[i % 3]), 4.2 + Math.cos(a) * out, 12.6 + up * 3.4, zz + Math.sin(a) * out);
        leaf.scale.setScalar(1.45 + ((i * 7) % 5) * 0.16);
        leaf.rotation.set(a, i, 0);
      }
    }
    for (const zz of seed === 1 ? [58] : [-58, 58]) {
      add(new Mesh(new CylinderGeometry(0.2, 0.32, 25, 8), metal), 2.6, 12.5, zz);
      add(new Mesh(new BoxGeometry(7, 0.25, 0.25), metal), -0.6, 24.9, zz);
      const lamp = add(new Mesh(new BoxGeometry(2.4, 0.25, 0.9), new MeshBasicMaterial({ color: '#ffe2ad', toneMapped: false })), -3.4, 24.7, zz);
      lamp.castShadow = false;
    }
    // Traffic signal. Its heads face the drivers on the other side of the crosswalk.
    add(new Mesh(new CylinderGeometry(0.26, 0.38, 18, 12), metal), 3, 9, 21);
    const arm = add(new Mesh(new CylinderGeometry(0.14, 0.24, 21, 10), metal), -7.4, 17.4, 21);
    arm.rotation.z = Math.PI / 2;
    const shell = new MeshStandardMaterial({ color: '#16181a', roughness: 0.7 });
    const amber = new MeshBasicMaterial({ color: '#2a2008', toneMapped: false });
    const lens = new CircleGeometry(0.5, 24);
    for (const [x, y] of [[2.2, 10.5], [-7.5, 16.2], [-16.5, 16.2]]) {
      add(new Mesh(new BoxGeometry(1.5, 4.1, 0.9), shell), x, y, 20.4);
      add(new Mesh(new BoxGeometry(2.3, 4.9, 0.08), shell), x, y, 20.7);
      [this.redLamp, amber, this.greenLamp].forEach((m, i) => {
        const l = new Mesh(lens, m);
        l.rotation.y = Math.PI;
        l.position.set(x, y + 1.3 - i * 1.3, 19.93);
        g.add(l);
        add(new Mesh(new CylinderGeometry(0.56, 0.56, 0.7, 16, 1, true, Math.PI / 2, Math.PI), shell), x, y + 1.3 - i * 1.3, 19.6).rotation.x = Math.PI / 2;
      });
    }
    // Pedestrian signal, facing people on the other side.
    add(new Mesh(new CylinderGeometry(0.22, 0.26, 12.5, 10), metal), 2.4, 6.25, BAND + 1.2);
    add(new Mesh(new BoxGeometry(1, 2.9, 4.9), new MeshStandardMaterial({ color: '#d79a12', roughness: 0.6 })), 2.2, 10.2, BAND + 1.2);
    const face = new Mesh(new PlaneGeometry(4.5, 2.56), new MeshBasicMaterial({ map: this.led.map, toneMapped: false }));
    face.rotation.y = -Math.PI / 2;
    face.position.set(1.66, 10.2, BAND + 1.2);
    g.add(face);
    const hood = new MeshStandardMaterial({ color: '#1a1c1e', roughness: 0.8, side: DoubleSide });
    add(new Mesh(new BoxGeometry(1, 0.1, 4.9), hood), 1.25, 11.6, BAND + 1.2);
  }

  invalidateText() {
    this.words = this.ledKey = '';
    for (const f of this.facades) {
      f.repaint();
      f.map.needsUpdate = f.lit.needsUpdate = true;
    }
  }

  private setWidth(width: number) {
    this.width = width;
    const swap = (m: Mesh, t: Texture) => {
      const mt = m.material as MeshStandardMaterial;
      mt.map?.dispose();
      mt.map = t;
      mt.needsUpdate = true;
    };
    swap(this.road, roadTexture(width));
    this.road.scale.x = width;
    this.road.position.x = width / 2;
    for (const m of this.farRoads) {
      const t = farRoadTexture(width);
      t.repeat.set(1, 25);
      swap(m, t);
      m.scale.x = width;
      m.position.x = width / 2;
    }
    this.farSide.position.x = width;
    const lanes = lanesFor(width);
    while (this.cars.length < lanes.length) {
      const car = new Car(this.cars.length);
      this.cars.push(car);
      this.scene.add(car.root);
    }
    this.cars.forEach((car, i) => {
      car.root.visible = i < lanes.length;
      if (lanes[i]) car.root.rotation.y = lanes[i].near ? -Math.PI / 2 : Math.PI / 2;
    });
    const split = lanes.find((l) => !l.near)!.from;
    this.verdict.scale.set(split * 0.8, 21, 1);
    this.verdict.position.set(split / 2, 0.03, BAND + 4 + 10.5);
    this.sun.position.set(width / 2 + 46, 44, -118);
    this.sun.target.position.set(width / 2, 0, 4);
    const s = this.sun.shadow.camera;
    Object.assign(s, { left: -width / 2 - 34, right: width / 2 + 34, top: 46, bottom: -40, near: 10, far: 260 });
    s.updateProjectionMatrix();
  }

  private figure(p: Person): Figure {
    let f = this.figures.get(p.id);
    if (f && f.person.speed !== p.speed) {
      this.scene.remove(f.root);
      f = undefined;
    }
    if (!f) {
      f = new Figure(p);
      this.figures.set(p.id, f);
      this.scene.add(f.root);
    }
    return f;
  }

  /** The turn of the head that puts the driver nearest you in view, `aside` radians off center. */
  facing(c: Crossing, feet: number, aside: number): number {
    const lane = lanesFor(c.width).find((l) => feet < l.to) ?? lanesFor(c.width).at(-1)!;
    const across = (lane.from + lane.to) / 2 + (lane.near ? 1.25 : -1.25) - feet;
    return (lane.near ? -1 : 1) * (Math.atan2(STOP + 7, across) - aside);
  }

  private ring(id: string): Mesh {
    let r = this.rings.get(id);
    if (!r) {
      r = new Mesh(new RingGeometry(1.75, 2.15, 40), new MeshBasicMaterial({ color: '#ff7a1a', transparent: true, depthWrite: false, toneMapped: false }));
      r.rotation.x = -Math.PI / 2;
      r.renderOrder = 3;
      this.rings.set(id, r);
      this.scene.add(r);
    }
    return r;
  }

  /** Draws one moment and returns labels for anyone caught in the road. */
  draw({ crossing: c, people, time, walk }: View, dt: number): Tag[] {
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    if (!w || !h) return [];
    this.pace += (Math.min(dt, 0.4) - this.pace) * 0.06;
    if (!PINNED && this.detail > 0 && this.pace > 0.045) {
      // Too slow for this machine: first fewer pixels, then no shadows.
      this.detail--;
      this.pace = 1 / 60;
      if (!this.detail) this.sun.castShadow = false;
    }
    const ratio = Math.min(w < 760 ? 1.75 : 2, devicePixelRatio || 1) * [0.5, 0.7, 1][this.detail];
    if (this.el.width !== Math.floor(w * ratio) || this.el.height !== Math.floor(h * ratio)) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.settled = false;
    }
    if (c.width !== this.width) this.setWidth(c.width);

    this.verdict.visible = !walk;
    const caught = people.filter((p) => judge(c, p.speed).outcome === 'stranded').length;
    const words = caught ? `${caught} WON’T|MAKE IT` : 'EVERYONE|MAKES IT';
    if (words !== this.words) {
      this.words = words;
      const m = this.verdict.material as MeshStandardMaterial;
      m.map?.dispose();
      m.map = verdictTexture(words.split('|'));
      m.needsUpdate = true;
    }
    const key = signalKey(c, time);
    if (key !== this.ledKey) {
      this.ledKey = key;
      paintSignal(this.led.ctx, c, time);
      this.led.map.needsUpdate = true;
    }

    const end = release(c);
    const tags: Tag[] = [];
    const feetNow = new Map<string, number>();
    for (const f of this.figures.values()) f.root.visible = people.includes(f.person) || people.some((p) => p.id === f.person.id && p.speed === f.person.speed);
    people.forEach((p, i) => {
      const f = this.figure(p);
      const me = walk?.person.id === p.id;
      const from = -3.4 - (i % 2) * 1.6;
      const past = 5 + (i % 2) * 3.4;
      let feet = me ? walk!.feet : positionAt(c, p.speed, time);
      let x = feet;
      let moving = me ? walk!.moving : time > 0;
      if (!me && time < c.stepOff) {
        x = from + (0 - from) * Math.max(0, Math.min(1, time / Math.max(c.stepOff, 0.01)));
        feet = x - from;
      }
      if (me && feet <= 0) x = -1.6;
      if (x >= c.width + past) { x = c.width + past; moving = false; }
      feetNow.set(p.id, me ? walk!.feet : x);
      const z = ((i - (people.length - 1) / 2) * (BAND * 2 - 2.6)) / Math.max(1, people.length - 1);
      const up = x < -0.2 || x > c.width + 0.2 ? CURB : 0;
      f.root.position.set(x, up, z);
      f.pose(feet, moving);
      f.setFirstPerson(me);
      if (me && p.kind === 'walker') f.aid.position.x += 0.75;
      const ring = this.ring(p.id);
      const late = time >= end && x < c.width && x > 0;
      ring.visible = late && !me;
      if (late) {
        ring.position.set(x, 0.05, z);
        if (!walk) tags.push({ id: p.id, text: `${Math.max(1, Math.round(judge(c, p.speed).shortBy))} ft short`, ...this.project(x, 6.9, z, w, h) });
      }
    });
    for (const [id, r] of this.rings) if (!people.some((p) => p.id === id)) r.visible = false;

    this.driveCars(c, people, time, walk, feetNow);
    this.aim(c, walk, dt, w, h);
    this.renderer.render(this.scene, this.camera);
    return tags;
  }

  private driveCars(c: Crossing, people: Person[], time: number, walk: Walk | null, feetNow: Map<string, number>) {
    const end = release(c);
    const green = time >= end;
    this.redLamp.color.set(green ? '#2a0b08' : '#ff3322');
    this.greenLamp.color.set(green ? '#35ffa0' : '#06251a');
    lanesFor(c.width).forEach((lane, i) => {
      const car = this.cars[i];
      // A driver waits until nobody is in the lane or still has to walk through it.
      let go = end + 0.5 + (i % 3) * 0.35;
      for (const p of people) {
        if (walk?.person.id === p.id) {
          const at = feetNow.get(p.id)!;
          // In your own lane the driver sees you. One lane over, they don't until you are in front of them.
          if (at > lane.from - 2 && at < lane.to + 2) go = Infinity;
        } else if (judge(c, p.speed).outcome === 'stranded') go = Math.max(go, c.stepOff + (lane.to + 2) / p.speed + 0.3);
      }
      const t = Math.max(0, time - go);
      const jump = go === Infinity ? MathUtils.smoothstep(time, end + LURCH - 0.35, end + LURCH + 0.15) * 2.6 : 0;
      const along = jump || Math.min(4.2 * t * t, 420);
      const z = (STOP + 1.5 - along) * (lane.near ? -1 : 1);
      car.root.position.set((lane.from + lane.to) / 2, 0, z);
      // Engines strain against the brakes: a small nose dip and brighter lights.
      const pressed = time >= end && !t ? 1 : 0;
      car.glare(pressed, this.camera.position.distanceTo(car.root.position));
      const dip = jump ? Math.exp(-(((time - end - LURCH - 0.15) / 0.22) ** 2)) * 0.018 : 0;
      car.root.rotation.z = (pressed ? Math.sin(time * 9 + i) * 0.0022 : 0) - dip;
      car.root.visible = along < 400;
    });
  }

  private aim(c: Crossing, walk: Walk | null, dt: number, w: number, h: number) {
    const eye = new Vector3();
    const look = new Vector3();
    let fov: number;
    if (walk) {
      const f = this.figures.get(walk.person.id)!;
      const { x, z } = f.root.position;
      const stride = 1.1 + walk.person.speed * 0.85;
      const bob = walk.moving && walk.person.kind !== 'wheelchair' && !CALM ? Math.sin((walk.feet / stride) * Math.PI * 4) * 0.055 : 0;
      eye.set(x + 0.1, f.root.position.y + f.eye + bob, z);
      const pitch = walk.pitch - (walk.person.kind === 'walker' ? 0.17 : 0.06);
      look.set(eye.x + Math.cos(walk.yaw) * Math.cos(pitch) * 10, eye.y + Math.sin(pitch) * 10, eye.z + Math.sin(walk.yaw) * Math.cos(pitch) * 10);
      fov = w > h ? 62 : 86;
    } else {
      const wide = w / h;
      const size = Math.max(c.width, 50) / 72;
      if (wide > 1.15) {
        const back = Math.max(1, 1.95 / wide);
        eye.set(c.width * 0.5 - 17 * size, 25 * size * back, 14 + 55 * size * back);
        look.set(c.width * 0.5 + 1, 0, 4);
        fov = 40;
      } else {
        const back = Math.max(0.8, 1.02 / wide);
        eye.set(c.width * 0.5 - 30 * size * back, 46 * size * back, 20 + 62 * size * back);
        look.set(c.width * 0.5, 0, 6);
        fov = 40;
      }
    }
    const cut = this.wasWalking !== !!walk && CALM;
    const k = !this.settled || cut ? 1 : 1 - Math.exp(-dt * (walk ? (this.camera.position.distanceTo(eye) > 1.5 ? 4.5 : 60) : 3.6));
    this.settled = true;
    this.wasWalking = !!walk;
    this.camera.position.lerp(eye, k);
    this.look.lerp(look, k);
    this.camera.fov = MathUtils.lerp(this.camera.fov, fov, k);
    this.camera.lookAt(this.look);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  private project(x: number, y: number, z: number, w: number, h: number) {
    const v = new Vector3(x, y, z).project(this.camera);
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  }
}

