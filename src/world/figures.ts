import {
  CapsuleGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector2, BoxGeometry,
  type BufferGeometry, type Material,
} from 'three';
import type { Person } from '../engine';

interface Look { coat: string; legs: string; skin: string; hair: string; lean: number; height: number }

export const LOOKS: Record<Person['kind'], Look> = {
  adult: { coat: '#2f78b7', legs: '#26323d', skin: '#a8704a', hair: '#2a1c14', lean: 0.03, height: 1.02 },
  wheelchair: { coat: '#a33a57', legs: '#2c2b38', skin: '#e0aa82', hair: '#5b3a22', lean: 0, height: 1 },
  older: { coat: '#3d8f69', legs: '#4b4238', skin: '#e6bd9c', hair: '#c9c5bd', lean: 0.08, height: 0.96 },
  cane: { coat: '#dfac22', legs: '#3a3f46', skin: '#7c4f34', hair: '#9a968f', lean: 0.13, height: 0.97 },
  walker: { coat: '#8a68bd', legs: '#3d3a36', skin: '#eac3a4', hair: '#dcd8d0', lean: 0.24, height: 0.93 },
  you: { coat: '#e9562f', legs: '#1d2730', skin: '#c48a62', hair: '#32231a', lean: 0.03, height: 1 },
};

const mat = (color: string, roughness = 0.85, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
const mesh = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => {
  const o = new Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
};
/** A limb hanging down from its own origin. */
const limb = (len: number, r: number, m: Material) => mesh(new CapsuleGeometry(r, len - r, 4, 10), m, 0, -len / 2, 0);
const rod = (a: [number, number, number], b: [number, number, number], r: number, m: Material) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(...d);
  const o = mesh(new CylinderGeometry(r, r, len, 8), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  o.quaternion.setFromUnitVectors(o.up.clone().set(0, 1, 0), o.up.clone().set(d[0] / len, d[1] / len, d[2] / len));
  return o;
};

const THIGH = 1.38;
const SHIN = 1.3;
const FOOT = 0.2;

/** A person about 5.6 ft tall, facing +x. Pose depends only on distance covered, so time can run either way. */
export class Figure {
  readonly root = new Group();
  /** Cane, walker or chair, kept visible in first person. */
  readonly aid = new Group();
  readonly eye: number;
  private readonly own = new Group();
  private readonly body = new Group();
  private readonly upper = new Group();
  private readonly legs: { hip: Group; knee: Group }[] = [];
  private readonly arms: { shoulder: Group; elbow: Group }[] = [];
  private readonly wheels: Group[] = [];

  constructor(readonly person: Person) {
    const look = LOOKS[person.kind];
    this.root.add(this.own, this.aid);
    this.own.scale.setScalar(look.height);
    this.own.add(this.body);
    this.eye = person.kind === 'wheelchair' ? 3.85 : 5.15 * look.height - look.lean * 1.3;

    const coat = mat(look.coat);
    const legs = mat(look.legs);
    const skin = mat(look.skin, 0.7);
    const shoes = mat('#1b1c1e', 0.6);

    const long = person.kind === 'older' || person.kind === 'walker' ? 0.75 : 0.35;
    const torso = mesh(new LatheGeometry([
      [0.02, -long], [0.56 + long * 0.08, -long], [0.5, 0.2], [0.49, 0.7], [0.56, 1.3], [0.5, 1.68], [0.3, 1.88], [0.17, 1.96], [0.15, 2.05],
    ].map(([r, y]) => new Vector2(r, y)), 20), coat);
    torso.scale.set(0.74, 1, 1.12);
    this.upper.add(torso);
    this.upper.add(mesh(new CylinderGeometry(0.14, 0.15, 0.3, 10), skin, 0.02, 2.08, 0));
    const head = mesh(new SphereGeometry(0.36, 18, 14), skin, 0.07, 2.5, 0);
    head.scale.set(0.95, 1.16, 0.86);
    const hair = mesh(new SphereGeometry(0.39, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), mat(look.hair, 0.95), 0.02, 2.54, 0);
    hair.scale.set(0.98, 1.14, 0.94);
    hair.rotation.z = 0.42;
    this.upper.add(head, hair);
    for (const z of [-0.31, 0.31]) this.upper.add(mesh(new SphereGeometry(0.085, 8, 8), skin, 0.04, 2.48, z));
    if (person.kind === 'wheelchair') {
      const long = mesh(new CapsuleGeometry(0.27, 0.5, 4, 12), mat(look.hair, 0.95), -0.17, 2.24, 0);
      long.scale.set(0.62, 1, 1.15);
      this.upper.add(long);
    } else if (person.kind === 'cane') {
      const felt = mat('#4a4f57', 1);
      const cap = mesh(new SphereGeometry(0.44, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), felt, 0.05, 2.7, 0);
      cap.scale.set(1.08, 0.5, 1);
      const peak = mesh(new CylinderGeometry(0.3, 0.3, 0.05, 16), felt, 0.34, 2.71, 0);
      peak.rotation.z = -0.15;
      this.upper.add(cap, peak);
    } else if (person.kind === 'walker') {
      for (let i = 0; i < 9; i++) {
        // Set curls around the back of the head.
        const a = Math.PI * (0.45 + (i % 5) * 0.275);
        this.upper.add(mesh(new SphereGeometry(0.15, 8, 6), mat(look.hair, 0.95), 0.02 + Math.cos(a) * 0.3, i < 5 ? 2.42 : 2.68, Math.sin(a) * 0.28));
      }
    } else {
      const nape = mesh(new SphereGeometry(0.2, 12, 8), mat(look.hair, 0.95), -0.18, 2.28, 0);
      nape.scale.set(0.6, 0.8, 1.15);
      this.upper.add(nape);
    }
    const collar = mesh(new TorusGeometry(0.19, 0.06, 6, 18), coat, 0.01, 1.99, 0);
    collar.rotation.x = Math.PI / 2;
    this.upper.add(collar);
    if (person.kind === 'older') this.upper.add(mesh(new SphereGeometry(0.19, 10, 8), mat(look.hair, 0.95), -0.33, 2.66, 0));
    this.body.add(this.upper);

    for (const side of [-1, 1]) {
      const hip = new Group();
      hip.position.set(0, 0, side * 0.24);
      const knee = new Group();
      knee.position.y = -THIGH;
      hip.add(limb(THIGH, 0.23, legs), knee);
      knee.add(limb(SHIN, 0.17, legs));
      const shoe = mesh(new CapsuleGeometry(0.13, 0.42, 4, 8), shoes, 0.16, -SHIN - 0.04, 0);
      shoe.rotation.z = Math.PI / 2;
      knee.add(shoe);
      this.body.add(hip);
      this.legs.push({ hip, knee });

      const shoulder = new Group();
      shoulder.position.set(0, 1.66, side * 0.6);
      const elbow = new Group();
      elbow.position.y = -1.0;
      shoulder.add(limb(1.05, 0.155, coat), elbow);
      elbow.add(limb(0.9, 0.13, coat), mesh(new SphereGeometry(0.14, 8, 8), skin, 0, -0.98, 0));
      shoulder.rotation.x = side * -0.08;
      this.upper.add(shoulder);
      this.arms.push({ shoulder, elbow });
    }
    this.upper.rotation.z = -look.lean;

    const steel = mat('#c3c8cc', 0.35, 0.8);
    const rubber = mat('#17181a', 0.9);
    if (person.kind === 'walker') {
      for (const z of [-0.78, 0.78]) {
        this.aid.add(rod([1.5, 2.75, z], [1.95, 0.05, z * 1.1], 0.05, steel), rod([1.35, 2.75, z], [0.95, 0.05, z * 1.1], 0.05, steel));
        this.aid.add(rod([1.0, 2.8, z], [1.65, 2.8, z], 0.07, rubber), rod([1.12, 1.35, z * 1.05], [1.72, 1.35, z * 1.05], 0.035, steel));
      }
      this.aid.add(rod([1.68, 2.1, -0.8], [1.68, 2.1, 0.8], 0.045, steel), rod([1.62, 2.65, -0.78], [1.62, 2.65, 0.78], 0.045, steel));
    } else if (person.kind === 'cane') {
      const wood = mat('#6b4423', 0.6);
      this.aid.add(rod([0, 0, 0], [0, 2.75, 0], 0.055, wood), rod([-0.28, 2.78, 0], [0.2, 2.78, 0], 0.07, wood));
      this.aid.position.set(0.9, 0, 0.72);
    } else if (person.kind === 'wheelchair') {
      const dark = mat('#2a2e33', 0.5, 0.4);
      for (const z of [-0.92, 0.92]) {
        const wheel = new Group();
        wheel.position.set(-0.15, 1, z);
        wheel.add(mesh(new TorusGeometry(0.93, 0.07, 8, 28), rubber), mesh(new TorusGeometry(0.8, 0.03, 6, 28), steel, 0, 0, Math.sign(z) * 0.1));
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          wheel.add(rod([0, 0, 0], [Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0], 0.014, steel));
        }
        this.wheels.push(wheel);
        this.aid.add(wheel, mesh(new TorusGeometry(0.24, 0.07, 6, 14), rubber, 1.45, 0.3, z * 0.75));
        this.aid.add(rod([-0.75, 3.3, z * 0.8], [-0.6, 1.5, z * 0.8], 0.05, dark), rod([-0.6, 1.55, z * 0.8], [1.25, 1.55, z * 0.8], 0.05, dark));
        this.aid.add(rod([1.25, 1.55, z * 0.8], [1.65, 0.45, z * 0.6], 0.045, dark));
      }
      this.aid.add(mesh(new BoxGeometry(1.7, 0.14, 1.4), dark, 0.3, 1.66, 0), mesh(new BoxGeometry(0.12, 1.4, 1.4), dark, -0.66, 2.4, 0));
      this.aid.add(mesh(new BoxGeometry(0.6, 0.07, 1.2), dark, 1.8, 0.42, 0));
    } else if (person.kind === 'older') {
      const bag = mesh(new BoxGeometry(0.6, 0.72, 0.24), mat('#d8c9a4'), 0.02, -1.45, 0.1);
      this.arms[1].elbow.add(bag);
    }
    this.pose(0, false);
  }

  /** Hide the body so the camera can sit behind the eyes. The cane, walker or chair stays. */
  setFirstPerson(on: boolean) { this.own.visible = !on; }

  pose(feet: number, moving: boolean) {
    const { kind, speed } = this.person;
    if (kind === 'wheelchair') {
      this.wheels.forEach((w) => { w.rotation.z = -feet / 0.95; });
      this.body.position.set(-0.05, 1.85, 0);
      const push = moving ? Math.sin(feet * 1.5) : 0;
      this.legs.forEach(({ hip, knee }) => { hip.rotation.z = 1.5; knee.rotation.z = -1.2; });
      this.arms.forEach(({ shoulder, elbow }) => { shoulder.rotation.z = 0.15 + push * 0.45; elbow.rotation.z = 0.75 + push * 0.25; });
      return;
    }
    const stride = 1.1 + speed * 0.85;
    const phase = (feet / stride) * Math.PI * 2;
    const swing = moving ? 0.13 + Math.min(speed, 5) * 0.085 : 0;
    let tallest = 0;
    this.legs.forEach(({ hip, knee }, i) => {
      const ph = phase + i * Math.PI;
      const a = Math.sin(ph) * swing;
      const flex = moving ? Math.max(0, Math.cos(ph)) * (0.35 + swing) : 0;
      hip.rotation.z = a + flex * 0.4;
      knee.rotation.z = -flex;
      tallest = Math.max(tallest, THIGH * Math.cos(a + flex * 0.4) + SHIN * Math.cos(a - flex * 0.6) + FOOT);
    });
    this.body.position.y = tallest;
    this.arms.forEach(({ shoulder, elbow }, i) => {
      const a = -Math.sin(phase + i * Math.PI) * swing * 1.1;
      shoulder.rotation.z = a;
      elbow.rotation.z = 0.2 + Math.max(0, a) * 0.6;
    });
    if (kind === 'walker') {
      this.arms.forEach(({ shoulder, elbow }) => { shoulder.rotation.z = 0.42; elbow.rotation.z = 0.72; });
      const lift = moving ? Math.max(0, Math.sin(phase * 2)) : 0;
      this.aid.position.set(lift * 0.16, lift * 0.07, 0);
    } else if (kind === 'cane') {
      const a = Math.sin(phase + Math.PI) * swing;
      this.arms[1].shoulder.rotation.z = 0.3 + a * 0.6;
      this.arms[1].elbow.rotation.z = 0.45;
      this.aid.position.x = 1.0 + a * 1.6;
      this.aid.rotation.z = -a * 0.5;
      this.aid.position.y = moving ? Math.max(0, Math.cos(phase + Math.PI)) * 0.12 : 0;
    }
  }
}
