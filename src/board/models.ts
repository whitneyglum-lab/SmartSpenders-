import * as T from "three";
import type { World } from "./scene";

// Building blocks

const mats = new Map<string, T.MeshStandardMaterial>();
export function mat(color: string, o: T.MeshStandardMaterialParameters = {}): T.MeshStandardMaterial {
  const key = color + JSON.stringify(o);
  let m = mats.get(key);
  if (!m) mats.set(key, (m = new T.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, metalness: 0, ...o })));
  return m;
}
export const glow = (color: string, power = 0.9) => mat(color, { emissive: color, emissiveIntensity: power });
export const smooth = (color: string, o: T.MeshStandardMaterialParameters = {}) => mat(color, { flatShading: false, roughness: 0.55, ...o });

type Paint = string | T.Material | T.Material[];
export function mesh(geo: T.BufferGeometry, m: Paint, x = 0, y = 0, z = 0): T.Mesh {
  const o = new T.Mesh(geo, typeof m === "string" ? mat(m) : m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}
export const box = (w: number, h: number, d: number, c: Paint, x = 0, y = 0, z = 0) => mesh(new T.BoxGeometry(w, h, d), c, x, y, z);
export const tube = (top: number, bottom: number, h: number, c: Paint, x = 0, y = 0, z = 0, n = 10) => mesh(new T.CylinderGeometry(top, bottom, h, n), c, x, y, z);
export const rock = (r: number, c: Paint, x = 0, y = 0, z = 0, detail = 0) => mesh(new T.IcosahedronGeometry(r, detail), c, x, y, z);
export const ball = (r: number, c: Paint, x = 0, y = 0, z = 0) => mesh(new T.SphereGeometry(r, 20, 14), typeof c === "string" ? smooth(c) : c, x, y, z);
export const ring = (r: number, thick: number, c: Paint, x = 0, y = 0, z = 0) => mesh(new T.TorusGeometry(r, thick, 8, 28), c, x, y, z);
export const group = (...kids: T.Object3D[]) => {
  const g = new T.Group();
  if (kids.length) g.add(...kids);
  return g;
};
export const put = <O extends T.Object3D>(o: O, x: number, y: number, z: number): O => {
  o.position.set(x, y, z);
  return o;
};
export const lean = <O extends T.Object3D>(o: O, x = 0, y = 0, z = 0): O => {
  o.rotation.set(x, y, z);
  return o;
};

const LETTERS = '"Fredoka_600SemiBold", "Arial Rounded MT Bold", system-ui, sans-serif';

/** Words, a number or an emoji, drawn onto something. */
export function drawn(text: string, o: { ink?: string; paper?: string; size: number; w?: number; h?: number }): T.CanvasTexture {
  const { ink = "#000", paper, size, w = 128, h = 128 } = o;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  if (paper) {
    g.fillStyle = paper;
    g.fillRect(0, 0, w, h);
  }
  g.fillStyle = ink;
  g.font = `600 ${size}px ${LETTERS}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, w / 2, h / 2 + size * 0.05);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** The kid's piece: a coin with a seedling growing out of it, same as the app icon. */
export function sprout(world: World) {
  const r = 0.55;
  const g = group(ball(r, "#FFC52E"), put(ball(r * 0.78, "#FFE48A"), 0, -r * 0.18, r * 0.3));
  const eyes: T.Object3D[] = [];
  for (const side of [-1, 1]) {
    const e = group(ball(0.17, "#FFFFFF"), ball(0.095, "#1B1530", 0, -0.008, 0.105), ball(0.034, glow("#FFFFFF", 0.6), 0.037, 0.042, 0.184));
    e.children.forEach((c) => (c.castShadow = false));
    e.position.set(side * 0.21, r * 0.22, r * 0.8);
    eyes.push(e);
    const cheek = ball(r * 0.13, "#FF8FA0", side * r * 0.62, -r * 0.12, r * 0.72);
    cheek.scale.z = 0.4;
    const foot = ball(r * 0.24, "#FFC52E", side * r * 0.42, -r * 0.92, r * 0.22);
    foot.scale.y = 0.6;
    const arm = ball(0.13, "#FFB81C", side * 0.56, -0.08, 0.16);
    arm.scale.set(0.8, 1.25, 0.8);
    g.add(e, cheek, foot, arm);
  }
  g.add(put(lean(mesh(new T.TorusGeometry(r * 0.21, r * 0.05, 8, 16, Math.PI), smooth("#3A1730")), 0, 0, Math.PI), 0, -r * 0.08, r * 1.1));
  const leaf = (side: number, color: string) => {
    const l = ball(0.24, color, side * 0.2, 0.3, 0);
    l.scale.set(1, 0.42, 0.62);
    l.rotation.z = side * 0.55;
    return l;
  };
  const top = put(group(tube(0.035, 0.05, 0.32, "#3DAA5C", 0, 0.12, 0, 8), leaf(-1, "#57D27B"), leaf(1, "#3FBF69")), 0, 0.52, 0);
  g.add(top);
  if (world === "space") {
    const helmet = ball(0.86, mat("#E8F6FF", { transparent: true, opacity: 0.14, roughness: 0.1, flatShading: false, depthWrite: false }), 0, 0.12, 0.05);
    helmet.castShadow = false;
    g.add(helmet, put(lean(ring(0.5, 0.07, "#F4F6FF"), Math.PI / 2), 0, -0.42, 0));
  }
  if (world === "city") {
    const band = put(mesh(new T.TorusGeometry(0.6, 0.06, 8, 24, Math.PI), smooth("#2A2F45")), 0, 0.05, 0);
    g.add(band, ...[-0.6, 0.6].map((x) => lean(tube(0.2, 0.2, 0.16, glow("#FF4F9A", 0.5), x, 0, 0, 18), 0, 0, Math.PI / 2)));
  }
  return { body: g, eyes, top };
}

export function coin() {
  const c = group(
    lean(tube(0.27, 0.27, 0.08, mat("#FFC52E", { emissive: "#FFA400", emissiveIntensity: 0.35, metalness: 0.2, roughness: 0.35 }), 0, 0, 0, 18), Math.PI / 2),
    lean(tube(0.17, 0.17, 0.1, mat("#FFE48A", { emissive: "#FFC52E", emissiveIntensity: 0.3 }), 0, 0, 0, 14), Math.PI / 2)
  );
  c.children.forEach((m) => (m.castShadow = false));
  return c;
}

/** What they're saving for, on a golden stand under a finish banner. */
export function finishLine(emoji: string) {
  const gold = mat("#FFC52E", { emissive: "#FFA400", emissiveIntensity: 0.3, metalness: 0.2, roughness: 0.35 });
  const prize = new T.Sprite(new T.SpriteMaterial({ map: drawn(emoji, { size: 96 }), depthWrite: false }));
  prize.scale.setScalar(1.5);
  prize.position.set(0, 1.12, 0);
  const red = mat("#FF4F5E");
  const banner = new T.MeshStandardMaterial({ map: drawn("FINISH", { ink: "#FFFFFF", paper: "#FF4F5E", size: 58, w: 256, h: 72 }), roughness: 0.7 });
  const pole = (x: number) => tube(0.05, 0.05, 2.5, "#FFFFFF", x, 1.25, -0.35, 8);
  const g = group(
    tube(0.62, 0.74, 0.3, "#FFFFFF", 0, 0.15, 0, 20),
    tube(0.5, 0.56, 0.14, gold, 0, 0.36, 0, 20),
    pole(-1.12),
    pole(1.12),
    box(2.3, 0.62, 0.06, [red, red, red, red, banner, banner], 0, 2.5, -0.35),
    ball(0.1, "#FFC52E", -1.12, 2.55, -0.35),
    ball(0.1, "#FFC52E", 1.12, 2.55, -0.35),
    prize
  );
  return { body: g, prize };
}

export const crystal = (h: number, r: number, c: Paint, x: number, z: number, tilt = 0) =>
  put(lean(group(tube(r * 0.75, r, h * 0.7, c, 0, h * 0.35, 0, 6), mesh(new T.ConeGeometry(r * 0.75, h * 0.3, 6), c, 0, h * 0.85, 0)), tilt * 0.4, 0, tilt), x, 0, z);
export const tree = (h: number, a: string, b: string) => group(tube(0.1, 0.15, h * 0.5, "#9A6238", 0, h * 0.25, 0, 6), rock(h * 0.36, a, 0, h * 0.68, 0, 1), rock(h * 0.25, b, h * 0.18, h * 0.94, 0.05, 1));
export const pine = (h: number, c: string) => group(tube(0.08, 0.12, h * 0.3, "#8A5636", 0, h * 0.15, 0, 6), ...[0, 1, 2].map((i) => mesh(new T.ConeGeometry(h * (0.32 - i * 0.07), h * 0.38, 7), c, 0, h * (0.4 + i * 0.22), 0)));
export const block = (w: number, h: number, d: number, c: string, lit: string) => {
  const g = group(box(w, h, d, c, 0, h / 2, 0));
  for (let y = 0.3; y < h - 0.15; y += 0.34)
    for (let x = -w / 2 + 0.2; x < w / 2 - 0.05; x += 0.28) if (Math.sin(x * 40 + y * 91 + h * 7) > -0.25) g.add(box(0.13, 0.16, 0.02, glow(lit, 0.8), x, y, d / 2 + 0.01));
  return g;
};
