import * as T from "three";
import { ball, block, box, crystal, drawn, finishLine, glow, group, lean, mat, mesh, pine, put, rock, tree, tube } from "./models";
import type { World } from "./scene";

// The path: rows that snake up the board, one space per step.

const HALF = 2.45; // half a straight row
const BEND = 0.86; // radius of each turn
const ROW = 2 * HALF + Math.PI * BEND;
const GAP = ROW / 7; // seven spaces per row, turns included

export type Spot = [x: number, y: number, z: number];

/** Where space `s` is. Works between spaces too. */
export function at(s: number): Spot {
  const d = Math.max(0, s) * GAP;
  const row = Math.floor(d / ROW);
  const u = d - row * ROW;
  const way = row % 2 ? -1 : 1;
  const z = -row * BEND * 2;
  if (u <= 2 * HALF) return [way * (u - HALF), 0.16, z];
  const a = (u - 2 * HALF) / BEND;
  return [way * (HALF + BEND * Math.sin(a)), 0.16, z - BEND * (1 - Math.cos(a))];
}

const LOOKS = {
  island: { ground: ["#86DB5A", "#C08552", "#8F5B3A"], ahead: "#FFF6DC", ink: "#7A5B2B", edge: "#E9D7A2", leaf: ["#4DB651", "#74D35B"], soil: "#A66B3F" },
  space: { ground: ["#A58CF0", "#5A459F", "#41317C"], ahead: "#F1ECFF", ink: "#5A459F", edge: "#C9BCF5", leaf: ["#35D6B0", "#6DF2C4"], soil: "#6A53B8" },
  city: { ground: ["#3B4470", "#232A48", "#171C33"], ahead: "#C9D2FF", ink: "#2E3558", edge: "#8E9BD8", leaf: ["#2FB67C", "#5FE0A4"], soil: "#232A48" },
};

function slab(w: number, z0: number, z1: number, r: number, deep: number, color: string, y: number, bevel = 0) {
  const s = new T.Shape();
  const [x, a, b] = [w / 2, -z0, -z1]; // the shape is drawn flat, then laid down
  s.moveTo(-x + r, a).lineTo(x - r, a);
  s.quadraticCurveTo(x, a, x, a + r).lineTo(x, b - r);
  s.quadraticCurveTo(x, b, x - r, b).lineTo(-x + r, b);
  s.quadraticCurveTo(-x, b, -x, b - r).lineTo(-x, a + r);
  s.quadraticCurveTo(-x, a, -x + r, a);
  const geo = new T.ExtrudeGeometry(s, { depth: deep, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2);
  return mesh(geo, color, 0, y - deep - bevel, 0);
}

export type Tile = { body: T.Group; paint: (done: boolean) => void };

/**
 * One board, long enough for `spaces`. `numbered` boards print the dollars saved on every space and turn walked
 * spaces to gold. The others leave spaces blank, because their finish can move.
 */
export function buildLand(world: World, o: { spaces: number; each: number; numbered: boolean; emoji: string }) {
  const look = LOOKS[world];
  const land = new T.Group();
  const back = at(o.spaces)[2] - 2.6;
  const front = 4.95;
  land.add(
    slab(8.6, front, back, 1.5, 0.35, look.ground[0], 0, 0.08),
    slab(8.3, front - 0.15, back + 0.15, 1.5, 0.9, look.ground[1], -0.42),
    slab(6.6, front - 1.1, back + 1.1, 1.4, 1.1, look.ground[2], -1.3)
  );

  const gold = mat("#FFC52E", { emissive: "#FFA400", emissiveIntensity: 0.28, roughness: 0.4 });
  const rim = mat("#E09A00");
  const stone = mat(look.ahead);
  const edge = mat(look.edge);
  const lit = mat(world === "city" ? "#4DD8FF" : "#FFD86B", { emissive: world === "city" ? "#1FA9E0" : "#FFB800", emissiveIntensity: 0.45 });
  const disc = new T.CylinderGeometry(0.4, 0.4, 0.1, 22);
  const base = new T.CylinderGeometry(0.46, 0.48, 0.08, 22);
  const flat = new T.CircleGeometry(0.36, 20).rotateX(-Math.PI / 2);
  const number = (i: number, ink: string) => {
    const dollars = (i * o.each) / 100;
    const text = i === 0 ? "GO" : Number.isInteger(dollars) ? String(dollars) : dollars.toFixed(2);
    return new T.MeshBasicMaterial({ map: drawn(text, { ink, size: [0, 70, 66, 52, 44][text.length] ?? 40 }), transparent: true, depthWrite: false });
  };
  const tiles: Tile[] = [];
  const tile = (i: number): Tile => {
    if (tiles[i]) return tiles[i];
    const [x, , z] = at(i);
    const top = mesh(disc, stone, 0, 0.11, 0);
    const foot = mesh(base, edge, 0, 0.04, 0);
    top.castShadow = foot.castShadow = false;
    const body = put(group(foot, top), x, 0, z);
    const inks = o.numbered || i === 0 ? [number(i, look.ink), number(i, "#8A5200")] : null;
    const print = inks && new T.Mesh<T.BufferGeometry, T.Material>(flat, inks[0]);
    if (print) {
      print.position.y = 0.168;
      body.add(print);
    }
    land.add(body);
    return (tiles[i] = {
      body,
      paint(done) {
        top.material = done ? (o.numbered ? gold : lit) : stone;
        foot.material = done && o.numbered ? rim : edge;
        if (print) print.material = inks[done ? 1 : 0];
      },
    });
  };

  const finish = finishLine(o.emoji);
  land.add(finish.body);

  // The farm at the front: an orchard for the Vault, a garden for giving, and a stand where fun money lives.
  const orchard = put(group(slab(3.7, 1.1, -1.1, 0.4, 0.1, look.soil, 0.1)), -2.15, 0, 3.4);
  const trees = Array.from({ length: 8 }, (_, i) => {
    const fruit = [[0.2, 0.75, 0.28], [-0.24, 0.9, 0.22], [0.02, 1.1, 0.3]].map(([x, y, z]) => ball(0.075, glow("#FFC52E", 0.5), x, y, z));
    return put(group(tree(1.15, look.leaf[0], look.leaf[1]), ...fruit), -1.32 + (i % 4) * 0.88, 0.1, i < 4 ? -0.45 : 0.55);
  });
  orchard.add(...trees);
  const garden = put(group(slab(2.6, 1.1, -1.1, 0.4, 0.1, look.soil, 0.1)), 2.6, 0, 3.4);
  const petals = ["#FF7AB8", "#FFFFFF", "#FFC52E", "#FF5A5F", "#8A6BFF"];
  const flowers = Array.from({ length: 24 }, (_, i) => {
    const c = petals[(i * 3) % 5];
    const around = [0, 1, 2, 3, 4].map((k) => ball(0.07, c, Math.cos((k / 5) * 6.283) * 0.09, 0.32, Math.sin((k / 5) * 6.283) * 0.09));
    const f = put(group(tube(0.025, 0.025, 0.3, look.leaf[0], 0, 0.15, 0, 5), ...around, ball(0.06, c === "#FFC52E" ? "#FFFFFF" : "#FFC52E", 0, 0.35, 0)), -0.98 + (i % 6) * 0.39, 0.1, -0.72 + Math.floor(i / 6) * 0.5);
    f.traverse((m) => (m.castShadow = false));
    return f;
  });
  garden.add(...flowers);
  const stand = put(
    group(
      box(0.82, 0.62, 0.55, "#FF9A3D", 0, 0.31, 0),
      box(0.94, 0.08, 0.66, "#FFFFFF", 0, 0.66, 0),
      ...[-0.4, 0.4].map((x) => tube(0.03, 0.03, 0.85, "#FFFFFF", x, 1.05, -0.2, 6)),
      ...[0, 1, 2, 3, 4].map((i) => lean(box(0.21, 0.06, 0.85, i % 2 ? "#FFFFFF" : "#FF4F9A", -0.42 + i * 0.21, 1.5, 0), 0.25)),
      ball(0.12, "#54C7FF", -0.18, 0.8, 0.08),
      ball(0.12, "#FF7AB8", 0.12, 0.8, 0.08)
    ),
    0.44, 0, 3.6
  );
  land.add(orchard, garden, stand);

  // Scenery along the edges, clear of the path.
  for (let i = 0; i < 40; i++) {
    const x = i % 2 ? 3.98 : -3.98;
    const z = 1.2 - i * 1.72;
    if (z < back + 0.8) break;
    if (world === "island") land.add(put(i % 3 === 1 ? pine(1.3, "#3A9E57") : tree(1.05 + (i % 2) * 0.25, "#4DB651", "#74D35B"), x, 0, z));
    if (world === "space") land.add(i % 2 ? put(lean(mesh(new T.TorusGeometry(0.3, 0.09, 7, 16), "#8F75DE"), Math.PI / 2), x, 0.03, z) : crystal(0.8 + (i % 3) * 0.2, 0.15, glow(["#FF6FD0", "#54E3FF", "#FFE14D"][i % 3], 0.5), x, z, 0.14));
    if (world === "city") land.add(put(block(0.62, 1 + ((i * 7) % 5) * 0.32, 0.62, i % 2 ? "#4B3F7C" : "#3A5190", "#FFE9A6"), x, 0, z));
  }
  for (let r = 0; r < 20; r++) {
    const z = -0.86 - r * 1.72;
    if (z < back + 1) break;
    [-1.6, 0.1, 1.7].forEach((x, k) => {
      const nx = x + ((r * 37) % 7) * 0.09;
      if (world === "island") land.add(tube(0.02, 0.02, 0.18, "#3A9E57", nx, 0.09, z, 5), rock(0.08, ["#FF7AB8", "#FFFFFF", "#FFE14D"][(r + k) % 3], nx, 0.22, z));
      else land.add(rock(0.09, world === "space" ? "#7C62CF" : "#56629B", nx, 0.05, z));
    });
  }
  return { body: land, tile, tiles, finish, trees, flowers, orchard, garden, stand };
}
export type Land = ReturnType<typeof buildLand>;
