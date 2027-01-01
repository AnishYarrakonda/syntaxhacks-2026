import {
  AdditiveBlending, BoxGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry,
} from 'three';

const COLORS = ['#a8321f', '#e3e6e7', '#27465f', '#9aa1a5', '#23272b', '#cdb98a', '#3c6b57', '#dfe2e3', '#6c2630', '#4d6f93', '#d8d4ca', '#3b4044'];

const shape = (pts: number[][]) => {
  const s = new Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) (p.length === 2 ? s.lineTo(p[0], p[1]) : s.quadraticCurveTo(p[0], p[1], p[2], p[3]));
  return s;
};

// Side profiles, nose at x = 0, tail at x = -15, feet.
const BODY = shape([[-0.1, 1.0], [0, 2.1], [-0.15, 2.5, -0.7, 2.62], [-4.3, 3.05], [-13.4, 3.1], [-14.7, 3.0, -14.9, 2.5], [-15, 1.0]]);
const CABIN = shape([[-4.0, 2.95], [-6.6, 4.62], [-7.2, 4.85, -8.2, 4.88], [-10.9, 4.8], [-11.6, 4.72, -12.2, 4.3], [-13.5, 3.0]]);
const TALL = shape([[-3.6, 2.95], [-5.5, 5.15], [-6.0, 5.5, -7.0, 5.55], [-13.2, 5.5], [-14.1, 5.45, -14.3, 4.9], [-14.7, 3.0]]);

const extrude = (s: Shape, width: number, bevel: number) => {
  const g = new ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  return g;
};

const geo = {
  body: extrude(BODY, 6.1, 0.22),
  cabin: extrude(CABIN, 5.3, 0.3),
  tall: extrude(TALL, 5.5, 0.3),
  wheel: new CylinderGeometry(1.08, 1.08, 0.75, 22).rotateX(Math.PI / 2),
  rim: new CylinderGeometry(0.62, 0.62, 0.78, 14).rotateX(Math.PI / 2),
  lamp: new BoxGeometry(0.25, 0.42, 1.25),
  tail: new BoxGeometry(0.2, 0.42, 1.3),
  grille: new BoxGeometry(0.16, 0.5, 2.5),
  plate: new BoxGeometry(0.08, 0.5, 1.1),
};
const glass = new MeshStandardMaterial({ color: '#16222b', roughness: 0.1, metalness: 0.5, envMapIntensity: 1.3, transparent: true, opacity: 0.5 });
const cloth = ['#39434d', '#5b3f3a', '#3c4f45', '#4c4a5c'].map((color) => new MeshStandardMaterial({ color, roughness: 0.95 }));
const faces = ['#b9805a', '#e2b08c', '#7a4e35', '#c99570'].map((color) => new MeshStandardMaterial({ color, roughness: 0.8, emissive: color, emissiveIntensity: 0.16 }));
const tire = new MeshStandardMaterial({ color: '#141517', roughness: 0.95 });
const rim = new MeshStandardMaterial({ color: '#8f969b', roughness: 0.35, metalness: 0.8 });
const headOn = new MeshBasicMaterial({ color: '#fff3cf', toneMapped: false });
const tailOn = new MeshBasicMaterial({ color: '#e0241a', toneMapped: false });
const dark = new MeshStandardMaterial({ color: '#191c1f', roughness: 0.6 });
const plate = new MeshStandardMaterial({ color: '#e8e6dc', roughness: 0.7 });

function gradient(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  paint(cv.getContext('2d')!);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  return t;
}
const beamMap = gradient(128, 256, (c) => {
  for (const cx of [44, 84]) {
    const g = c.createRadialGradient(cx, 250, 4, cx, 190, 190);
    g.addColorStop(0, 'rgba(255,232,180,.85)');
    g.addColorStop(0.35, 'rgba(255,224,165,.32)');
    g.addColorStop(1, 'rgba(255,220,160,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(cx - 12, 256);
    c.lineTo(cx + 12, 256);
    c.lineTo(Math.min(128, cx + 42), 0);
    c.lineTo(Math.max(0, cx - 42), 0);
    c.fill();
  }
});
const flareMap = gradient(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,246,220,1)');
  g.addColorStop(0.2, 'rgba(255,232,180,.5)');
  g.addColorStop(1, 'rgba(255,220,160,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
});

/** A car with its nose at the origin, pointing along +x before the root is turned. */
export class Car {
  readonly root = new Group();
  private readonly beam: Mesh;
  private readonly flares: Mesh[] = [];

  constructor(i: number) {
    const paint = new MeshStandardMaterial({ color: COLORS[i % COLORS.length], roughness: 0.32, metalness: 0.35 });
    const tall = i % 3 === 1;
    const add = (m: Mesh, shadow = true) => { m.castShadow = shadow; this.root.add(m); return m; };
    add(new Mesh(geo.body, paint));
    add(new Mesh(tall ? geo.tall : geo.cabin, glass));
    // Someone is driving: seats, a wheel, and hands on it.
    const put = (m: Mesh, x: number, y: number, z: number) => { add(m, false).position.set(x, y, z); return m; };
    const y = tall ? 0.55 : 0;
    put(new Mesh(new BoxGeometry(8, 0.1, 4.9), dark), -9, 3.12, 0);
    for (const z of [-1.25, 1.25]) {
      put(new Mesh(new BoxGeometry(0.45, 1.1, 1.5), dark), -9.3, 3.55 + y, z);
      put(new Mesh(new BoxGeometry(0.35, 0.5, 0.8), dark), -9.4, 4.3 + y, z);
    }
    const shirt = cloth[i % cloth.length];
    const skin = faces[(i * 3 + 1) % faces.length];
    put(new Mesh(new SphereGeometry(0.72, 14, 10), shirt), -8.5, 3.3 + y, -1.25).scale.set(0.6, 1, 1.05);
    put(new Mesh(new SphereGeometry(0.36, 16, 12), skin), -8.35, 4.3 + y, -1.25).scale.set(0.95, 1.15, 0.86);
    put(new Mesh(new SphereGeometry(0.39, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), dark), -8.43, 4.36 + y, -1.25).rotation.z = 0.35;
    for (const s of [-1, 1]) {
      put(new Mesh(new SphereGeometry(0.045, 8, 6), dark), -8.03, 4.36 + y, -1.25 + s * 0.13);
      put(new Mesh(new BoxGeometry(0.04, 0.035, 0.15), dark), -8.04, 4.47 + y, -1.25 + s * 0.13);
      put(new Mesh(new SphereGeometry(0.09, 8, 6), skin), -8.38, 4.3 + y, -1.25 + s * 0.31);
    }
    put(new Mesh(new SphereGeometry(0.06, 8, 6), skin), -8.0, 4.27 + y, -1.25);
    put(new Mesh(new TorusGeometry(0.58, 0.06, 8, 24), dark), -7.05, 3.5 + y * 0.6, -1.25).rotation.set(0, Math.PI / 2, 0);
    for (const s of [-1, 1]) {
      put(new Mesh(new SphereGeometry(0.14, 8, 8), skin), -7.05, 3.68 + y * 0.6, -1.25 + s * 0.52);
      const sleeve = put(new Mesh(new CylinderGeometry(0.13, 0.16, 1.4, 8), shirt), -7.75, 3.6 + y * 0.7, -1.25 + s * 0.56);
      sleeve.rotation.z = Math.PI / 2;
    }
    const posts = tall ? [[-3.9, 3, -5.7, 5.4], [-9.6, 3, -9.6, 5.5], [-14.5, 3, -14, 5.4]] : [[-4.2, 3, -6.9, 4.8], [-9.3, 3, -9.3, 4.85], [-13.3, 3, -11.5, 4.7]];
    for (const [x0, y0, x1, y1] of posts) {
      for (const z of [-1, 1]) {
        const post = put(new Mesh(new BoxGeometry(0.26, Math.hypot(x1 - x0, y1 - y0), 0.16), paint), (x0 + x1) / 2, (y0 + y1) / 2, z * (tall ? 2.72 : 2.62));
        post.rotation.z = Math.atan2(-(x1 - x0), y1 - y0);
      }
    }
    const roof = add(new Mesh(new BoxGeometry(tall ? 6.8 : 3.3, 0.12, tall ? 4.7 : 4.4), paint), false);
    roof.position.set(tall ? -10 : -9.3, tall ? 5.86 : 5.16, 0);
    for (const x of [-2.9, -12]) {
      for (const z of [-2.75, 2.75]) {
        add(new Mesh(geo.wheel, tire)).position.set(x, 1.08, z);
        add(new Mesh(geo.rim, rim), false).position.set(x, 1.08, z + Math.sign(z) * 0.02);
      }
    }
    for (const z of [-2.15, 2.15]) {
      add(new Mesh(geo.lamp, headOn), false).position.set(0.12, 2.12, z);
      add(new Mesh(geo.tail, tailOn), false).position.set(-15.18, 2.4, z);
      const flare = new Mesh(new PlaneGeometry(4.6, 4.6), new MeshBasicMaterial({ map: flareMap, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
      flare.position.set(0.5, 2.12, z);
      flare.rotation.y = Math.PI / 2;
      this.flares.push(flare);
      this.root.add(flare);
    }
    add(new Mesh(geo.grille, dark), false).position.set(0.14, 1.75, 0);
    add(new Mesh(geo.plate, plate), false).position.set(-15.25, 1.7, 0);
    this.beam = new Mesh(new PlaneGeometry(11, 30), new MeshBasicMaterial({ map: beamMap, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.beam.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
    this.beam.position.set(15.5, 0.06, 0);
    this.beam.renderOrder = 2;
    this.root.add(this.beam);
  }

  /** 0 is idling at the line, 1 is a driver with a green light and someone in the way. */
  glare(k: number, distance: number) {
    (this.beam.material as MeshBasicMaterial).opacity = 0.4 + k * 0.6;
    // Glow is an effect of distance and haze, so it shrinks as you get close.
    const near = Math.min(1, Math.max(0.3, distance / 55));
    for (const f of this.flares) f.scale.setScalar((0.75 + k * 0.6) * near);
  }
}
