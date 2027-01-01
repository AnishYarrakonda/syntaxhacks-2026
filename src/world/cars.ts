import {
  AdditiveBlending, BoxGeometry, CapsuleGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry,
} from 'three';

const COLORS = ['#a8321f', '#e3e6e7', '#27465f', '#9aa1a5', '#34495a', '#cdb98a', '#3c6b57', '#dfe2e3', '#6c2630', '#4d6f93', '#d8d4ca', '#3b4044'];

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

const strip = (pts: number[][]) => new ExtrudeGeometry(shape(pts), { depth: 0.16, bevelEnabled: false }).translate(0, 0, -0.08);

const geo = {
  body: extrude(BODY, 6.1, 0.22),
  cabin: extrude(CABIN, 5.3, 0.3),
  tall: extrude(TALL, 5.5, 0.3),
  // The top of each cabin profile, and the strips down its side.
  roof: extrude(shape([[-6.3, 4.5], [-6.6, 4.68], [-7.2, 4.93, -8.2, 4.96], [-10.9, 4.88], [-11.6, 4.8, -12.2, 4.4], [-11.9, 4.4], [-11.4, 4.66, -10.9, 4.68], [-8.2, 4.74], [-7.2, 4.72, -6.7, 4.5]]), 5.5, 0.28),
  tallRoof: extrude(shape([[-5.6, 5.3], [-5.75, 5.42], [-6.1, 5.6, -7.0, 5.65], [-13.2, 5.6], [-14.1, 5.55, -14.4, 5.0], [-14.1, 5.0], [-13.9, 5.35, -13.2, 5.38], [-7.0, 5.42], [-6.4, 5.4, -6.1, 5.3]]), 5.7, 0.28),
  posts: [
    strip([[-3.9, 2.95], [-6.5, 4.62], [-7.0, 4.72], [-4.5, 2.95]]), strip([[-8.9, 3], [-9.0, 4.75], [-9.4, 4.75], [-9.4, 3]]),
    strip([[-13.7, 3], [-12.1, 4.5], [-11.3, 4.72], [-12.4, 3]]),
  ],
  tallPosts: [
    strip([[-3.5, 2.95], [-5.4, 5.15], [-5.9, 5.3], [-4.1, 2.95]]), strip([[-8.9, 3], [-9.0, 5.45], [-9.4, 5.45], [-9.4, 3]]),
    strip([[-14.8, 3], [-14.4, 5.0], [-13.6, 5.4], [-13.9, 3]]),
  ],
  wheel: new CylinderGeometry(1.08, 1.08, 0.75, 22).rotateX(Math.PI / 2),
  rim: new CylinderGeometry(0.62, 0.62, 0.78, 14).rotateX(Math.PI / 2),
  lamp: new BoxGeometry(0.16, 0.36, 1.15),
  tail: new BoxGeometry(0.2, 0.42, 1.3),
  plate: new BoxGeometry(0.08, 0.5, 1.1),
};
const glass = new MeshStandardMaterial({ color: '#1d2b35', roughness: 0.08, metalness: 0.6, envMapIntensity: 1.5, transparent: true, opacity: 0.36 });
const figure = new MeshStandardMaterial({ color: '#12171b', roughness: 1, envMapIntensity: 0.3 });
const skin = new MeshStandardMaterial({ color: '#8a5f48', roughness: 0.9 });
const black = new MeshStandardMaterial({ color: '#08090a', roughness: 0.5 });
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

const plates = ['7KRB218', '4WLK072', '9FTS350', '6DUN941'].map((text) => new MeshStandardMaterial({
  roughness: 0.7,
  map: gradient(256, 116, (c) => {
    c.fillStyle = '#eceae0';
    c.fillRect(0, 0, 256, 116);
    c.fillStyle = '#1f3a63';
    c.font = '700 62px "Overpass Mono", monospace';
    c.textAlign = 'center';
    c.fillText(text, 128, 80, 232);
  }),
}));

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
    const y = tall ? 0.25 : 0;
    put(new Mesh(new BoxGeometry(8, 0.1, 4.9), dark), -9, 3.12, 0);
    for (const z of [-1.25, 1.25]) {
      put(new Mesh(new BoxGeometry(0.45, 1.1, 1.5), dark), -9.3, 3.55 + y, z);
      put(new Mesh(new BoxGeometry(0.35, 0.5, 0.8), dark), -9.4, 4.3 + y, z);
    }
    // The driver is a dark shape behind the glass, lit from behind by the sky.
    put(new Mesh(new SphereGeometry(0.78, 16, 12), figure), -8.5, 3.35 + y, -1.25).scale.set(0.6, 1, 1.1);
    put(new Mesh(new SphereGeometry(0.37, 20, 14), skin), -8.35, 4.34 + y, -1.25).scale.set(0.95, 1.18, 0.86);
    const cap = put(new Mesh(new SphereGeometry(0.4, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), figure), -8.4, 4.42 + y, -1.25);
    cap.rotation.z = 0.25;
    put(new Mesh(new CylinderGeometry(0.15, 0.2, 0.4, 10), skin), -8.42, 3.95 + y, -1.25);
    put(new Mesh(new TorusGeometry(0.58, 0.06, 8, 24), figure), -7.05, 3.5 + y * 0.6, -1.25).rotation.set(0, Math.PI / 2, 0);
    for (const s of [-1, 1]) {
      put(new Mesh(new CapsuleGeometry(0.15, 1.25, 4, 8), figure), -7.75, 3.62 + y * 0.7, -1.25 + s * 0.56).rotation.z = Math.PI / 2;
      put(new Mesh(new SphereGeometry(0.15, 10, 8), skin), -6.98, 3.64 + y * 0.6, -1.25 + s * 0.52);
      // A crease down each side of the hood.
      put(new Mesh(new BoxGeometry(3.5, 0.07, 0.14), paint), -2.5, 3.02, s * 1.9).rotation.z = -0.119;
    }
    // Roof and pillars are one painted frame, a little proud of the glass.
    add(new Mesh(tall ? geo.tallRoof : geo.roof, paint));
    for (const z of [-1, 1]) for (const g of tall ? geo.tallPosts : geo.posts) put(new Mesh(g, paint), 0, 0, z * (tall ? 2.69 : 2.59));
    put(new Mesh(new BoxGeometry(0.5, 0.3, 0.62), paint), tall ? -4.9 : -5.3, 3.45, -2.98);
    put(new Mesh(new BoxGeometry(0.5, 0.3, 0.62), paint), tall ? -4.9 : -5.3, 3.45, 2.98);
    // Front end: bumper, grille with slats, plate.
    put(new Mesh(new BoxGeometry(0.5, 0.62, 6.2), dark), 0.12, 1.2, 0);
    put(new Mesh(new BoxGeometry(0.16, 0.66, 2.7), black), 0.2, 2.06, 0);
    for (const dy of [-0.2, 0, 0.2]) put(new Mesh(new BoxGeometry(0.1, 0.05, 2.6), rim), 0.3, 2.06 + dy, 0);
    put(new Mesh(new BoxGeometry(0.08, 0.5, 1.1), plates[i % plates.length]), 0.42, 1.22, 0);
    for (const x of [-2.9, -12]) {
      for (const z of [-2.75, 2.75]) {
        add(new Mesh(geo.wheel, tire)).position.set(x, 1.08, z);
        add(new Mesh(geo.rim, rim), false).position.set(x, 1.08, z + Math.sign(z) * 0.02);
      }
    }
    for (const z of [-2.15, 2.15]) {
      put(new Mesh(new BoxGeometry(0.2, 0.62, 1.5), black), 0.12, 2.12, z);
      add(new Mesh(geo.lamp, headOn), false).position.set(0.2, 2.12, z);
      add(new Mesh(geo.tail, tailOn), false).position.set(-15.18, 2.4, z);
      const flare = new Mesh(new PlaneGeometry(4.6, 4.6), new MeshBasicMaterial({ map: flareMap, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
      flare.position.set(0.5, 2.12, z);
      flare.rotation.y = Math.PI / 2;
      this.flares.push(flare);
      this.root.add(flare);
    }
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
