import * as T from "three";
import type { Place, Trip } from "../domain/board";
import { fmt } from "../domain/money";
import { at, buildLand, type Land, type Spot } from "./land";
import { coin, sprout } from "./models";
import { playTune, setSound, sfx, wake } from "./sound";

export type World = "island" | "space" | "city";
export type Door = "vault" | "give" | "fun" | "goal";

export type BoardOptions = {
  world: World;
  title: string;
  emoji: string;
  /** Little ones walk back when goal money is spent. For everyone else the finish moves. */
  walksBack: boolean;
  each: number;
  from: Place;
  farm: { trees: number; flowers: number };
  quiet: boolean;
  /** The person asked their device for less movement. */
  calm: boolean;
  onDoor: (door: Door) => void;
};

export type Board = {
  /** Plays what happened, one trip at a time. Resolves to false when there was nothing to show. */
  travel: (to: Place, landed: Trip["landed"]) => Promise<boolean>;
  setFarm: (farm: BoardOptions["farm"]) => void;
  setQuiet: (quiet: boolean) => void;
  destroy: () => void;
};

const SKY: Record<World, string> = {
  island: "linear-gradient(#49BEFF,#C9F0FF 70%)",
  space: "linear-gradient(#160F3D,#4A2C8F 75%)",
  city: "linear-gradient(#0B1030,#33306F 60%,#8A3F86)",
};
const LIGHT: Record<World, [sun: string, power: number, sky: string, ground: string, air: number]> = {
  island: ["#FFF1D2", 2.6, "#FFFFFF", "#A9D48F", 1.7],
  space: ["#FFF3E6", 2.5, "#EDE6FF", "#8F78D8", 1.6],
  city: ["#FFF1DC", 2.7, "#DDE3FF", "#8A6BC0", 2.0],
};
const PARTY = ["#FF5A5F", "#FFC52E", "#35C46A", "#4FC3F7", "#F04FA8", "#8A6BFF"];
const LOOK = new T.Vector3(0, 0.76, 0.65).normalize();
const SIZE = 0.82; // the piece

const ease = (k: number) => k * k * (3 - 2 * k);
const springy = (k: number) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
const straight = (k: number) => k;

/** Draws the board inside `host` and keeps it running until `destroy`. Throws if the device can't draw in 3D. */
export function mountBoard(host: HTMLElement, o: BoardOptions): Board {
  const canvas = document.createElement("canvas");
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", touchAction: "pan-y" });
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.style.background = SKY[o.world];
  host.append(canvas);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, 1, 160);
  const [sunColor, power, skyColor, groundColor, air] = LIGHT[o.world];
  const sun = new T.DirectionalLight(sunColor, power);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 13, bottom: -13, near: 1, far: 50 });
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target, new T.HemisphereLight(skyColor, groundColor, air));

  let P = o.from.done / o.each; // the space the piece stands on
  let F = o.from.end / o.each; // the space the finish stands on
  let farm = o.farm;
  let room = 0;
  let land: Land;
  /** Frames still to draw when nothing moves by itself. A few extra let textures and late fonts settle. */
  let owed = 30;
  let plain = false;
  const extra = new T.Group();
  const piece = sprout(o.world);
  piece.body.scale.setScalar(SIZE);
  scene.add(extra);

  /** Makes the ground long enough for a finish at `end`. Finishes only move off by getting farther, so leave some room. */
  function build(end: number) {
    if (land) {
      scene.remove(land.body);
      dispose(land.body);
    }
    room = Math.ceil(end) + (o.walksBack ? 0 : 7);
    land = buildLand(o.world, { spaces: room, each: o.each, numbered: o.walksBack, emoji: o.emoji });
    land.body.add(piece.body);
    scene.add(land.body);
    sync();
  }

  const stand = (s: number): Spot => {
    const [x, y, z] = at(s);
    const last = Math.max(0, 1 - Math.abs(F - s)); // the last hop lands in front of the prize, not inside it
    return [x, y + 0.42, z + last * 1.15];
  };

  /** Puts everything where the money says it should be. */
  function sync() {
    for (let i = 0; i < F; i++) land.tile(i).paint(i <= P + 0.001);
    land.tiles.forEach((t, i) => {
      t.body.visible = i === 0 || i < F - 0.35;
      t.body.scale.setScalar(1);
    });
    piece.body.position.set(...stand(P));
    const [x, , z] = at(F);
    land.finish.body.position.set(x, 0, z);
    plant();
    owed = 10;
  }
  function plant() {
    land.trees.forEach((t, i) => {
      const k = Math.max(0, Math.min(1, farm.trees * land.trees.length - i));
      t.visible = k > 0;
      t.scale.setScalar(0.35 + 0.65 * k);
    });
    land.flowers.forEach((f, i) => (f.visible = i < Math.round(farm.flowers * land.flowers.length)));
  }

  // Moving things

  type Move = { t: number; secs: number; step: (k: number) => void; done: () => void };
  const moves = new Set<Move>();
  const tween = (secs: number, step: (k: number) => void, curve = ease) => new Promise<void>((done) => moves.add({ t: 0, secs, step: (k) => step(curve(k)), done }));
  const wait = (secs: number) => tween(secs, () => {});

  const eye = { at: new T.Vector3(), far: 30 };
  let homeFar = 18;
  /** Frames the stretch between the piece and the finish, with a little of the past. */
  const homeView = (): { at: Spot; far: number } => {
    const [near, end] = [at(P)[2] + 2.2, at(F)[2] - 4]; // room above the finish for its sign
    return { at: [0, 0, (near + end) / 2], far: Math.max(homeFar, (near - end) * 2.1) };
  };
  const snapHome = () => {
    const v = homeView();
    eye.at.set(...v.at);
    eye.far = v.far;
  };
  function lookAt(spot: Spot, far: number, secs = 0.8) {
    const a = eye.at.clone();
    const b = new T.Vector3(...spot);
    const f0 = eye.far;
    sfx.whoosh();
    return tween(secs, (k) => {
      eye.at.lerpVectors(a, b, k);
      eye.far = f0 + (far - f0) * k;
    });
  }
  const watch = (from: number, to: number) => {
    const [a, b] = [at(from), at(to)];
    return lookAt([((a[0] + b[0]) / 2) * 0.35, 0.4, (a[2] + b[2]) / 2 - 0.6], Math.max(homeFar * 0.9, Math.abs(a[2] - b[2]) * 2.2));
  };

  async function toss(a: Spot, b: Spot, high: number, secs: number) {
    const c = coin();
    extra.add(c);
    await tween(secs, (k) => {
      c.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.sin(k * Math.PI) * high, a[2] + (b[2] - a[2]) * k);
      c.rotation.y = k * 12;
    }, straight);
    extra.remove(c);
  }

  /** Coins drop into one part of the farm. */
  async function pour(door: "fun" | "give" | "vault", first: number) {
    const where = { fun: land.stand, give: land.garden, vault: land.orchard }[door];
    const { x, z } = where.position;
    await Promise.all(
      [0, 1, 2].map(async (i) => {
        await wait(i * 0.12);
        await toss([0, 5, z - 3], [x + (i % 2 ? 0.3 : -0.3), 0.6, z], 1.2, 0.6);
        sfx.coin(i + first);
      })
    );
    await tween(0.3, (k) => where.scale.setScalar(1 + 0.1 * Math.sin(k * Math.PI)));
    where.scale.setScalar(1);
  }

  /** Hops the piece along the path, one real space at a time. */
  async function hopTo(to: number) {
    const from = P;
    const ahead = to > from;
    const n = Math.max(1, Math.ceil(Math.abs(to - from) - 0.001));
    const secs = Math.max(0.11, Math.min(0.4, 3.4 / n));
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * i) / n;
      const b = from + ((to - from) * (i + 1)) / n;
      const leaving = ahead ? undefined : land.tiles[Math.round(a)];
      if (leaving && i < 12) {
        const [x, , z] = at(a);
        toss([x, 0.3, z], [land.stand.position.x, 1, land.stand.position.z], 2.6, 0.8);
      }
      const [x0, , z0] = stand(a);
      const [x1, , z1] = stand(b);
      const turn = Math.atan2(x1 - x0, z1 - z0);
      const { body } = piece;
      await tween(secs, (k) => {
        const [x, y, z] = stand(a + (b - a) * k);
        body.position.set(x, y + Math.sin(k * Math.PI) * (ahead ? 0.75 : 0.4), z);
        body.rotation.y += (turn * 0.35 - body.rotation.y) * 0.25;
        body.scale.y = SIZE * (1 + 0.14 * Math.sin(k * Math.PI * 2));
      }, straight);
      P = b;
      if (ahead) sfx.coin(i);
      else sfx.back(i);
      const hit = land.tiles[Math.floor(b + 0.001)];
      if (hit && ahead) {
        hit.paint(true);
        tween(0.25, (k) => hit.body.scale.setScalar(1 + 0.25 * Math.sin(k * Math.PI)));
      }
      if (o.walksBack) leaving?.paint(false);
    }
    P = to;
    tween(0.25, (k) => (piece.body.rotation.y *= 1 - k));
  }

  /** The finish itself moves off, or comes back after a return. */
  async function slideTo(to: number) {
    const from = F;
    let last = Math.floor(from);
    await tween(Math.min(2.6, 0.7 + Math.abs(to - from) * 0.35), (k) => {
      F = from + (to - from) * k;
      const [x, , z] = at(F);
      land.finish.body.position.set(x, Math.abs(Math.sin(k * Math.PI * 4)) * 0.14, z);
      land.tiles.forEach((t, i) => i > F - 0.35 && i > 0 && (t.body.visible = false));
      while (last < F - 0.5) {
        const t = land.tile(last++);
        t.paint(false);
        t.body.visible = true;
        sfx.back(last - Math.floor(from));
        tween(0.3, (q) => t.body.scale.setScalar(Math.max(0.01, q)), springy);
      }
    });
    F = to;
    sync();
  }

  const FLAKES = 220;
  const bits = new T.InstancedMesh(new T.PlaneGeometry(0.25, 0.16), new T.MeshBasicMaterial({ side: T.DoubleSide }), FLAKES);
  bits.frustumCulled = false;
  scene.add(bits);
  const flakes = Array.from({ length: FLAKES }, (_, i) => {
    bits.setColorAt(i, new T.Color(PARTY[i % PARTY.length]));
    return { life: 0, p: new T.Vector3(), v: new T.Vector3(), r: new T.Euler(), w: 0 };
  });
  const dummy = new T.Object3D();
  let nextFlake = 0;
  function confetti(x: number, y: number, z: number) {
    for (let i = 0; i < 50; i++) {
      const f = flakes[nextFlake++ % FLAKES];
      const a = Math.random() * Math.PI * 2;
      const s = 6 * (0.35 + Math.random() * 0.65);
      f.life = 1.5 + Math.random();
      f.p.set(x, y, z);
      f.v.set(Math.cos(a) * s * 0.6, s * (0.5 + Math.random() * 0.7), Math.sin(a) * s * 0.6);
      f.r.set(Math.random() * 6, Math.random() * 6, 0);
      f.w = 4 + Math.random() * 8;
    }
  }
  function blow(dt: number) {
    flakes.forEach((f, i) => {
      dummy.scale.setScalar(0);
      if (f.life > 0) {
        f.life -= dt;
        f.v.y -= 7 * dt;
        f.v.multiplyScalar(1 - 1.4 * dt);
        f.p.addScaledVector(f.v, dt);
        f.r.x += f.w * dt;
        f.r.y += f.w * 0.7 * dt;
        dummy.position.copy(f.p);
        dummy.rotation.copy(f.r);
        dummy.scale.setScalar(Math.max(0.001, Math.min(1, f.life * 2)));
      }
      dummy.updateMatrix();
      bits.setMatrixAt(i, dummy.matrix);
    });
    bits.instanceMatrix.needsUpdate = true;
  }

  async function party() {
    const f = land.finish.body.position;
    lookAt([f.x * 0.5, 0.8, f.z], homeFar * 0.8);
    for (const x of [0, -1.6, 1.4, 0]) {
      sfx.bang();
      confetti(f.x + x, 2.4, f.z);
      await tween(0.32, (k) => (piece.body.position.y = stand(P)[1] + Math.sin(k * Math.PI) * 0.7), straight);
    }
    sfx.win();
    shout("You made it!");
    await wait(1.4);
  }

  // Signs. Plain text only: names come from whoever typed them.

  const css = (el: HTMLElement, s: Partial<CSSStyleDeclaration>) => (Object.assign(el.style, s), el);
  const FONT = '"Fredoka_600SemiBold", "Arial Rounded MT Bold", system-ui, sans-serif';
  function makeSign(door: Door | null, label: string, look: Partial<CSSStyleDeclaration>) {
    const el = document.createElement(door ? "button" : "div");
    const [big, small] = [document.createElement("span"), document.createElement("span")];
    css(big, { display: "block" });
    css(small, { display: "block", color: "#1B7F40", font: `600 13px/1.25 ${FONT}` });
    el.append(big, small);
    css(el, { position: "absolute", left: "0", top: "0", padding: "6px 11px", border: "0", borderRadius: "12px", background: "#FFFFFF", color: "#10214D", font: `600 15px/1.15 ${FONT}`, whiteSpace: "nowrap", boxShadow: "0 3px 0 #10214D3d", textAlign: "center", maxWidth: "70%", overflow: "hidden", textOverflow: "ellipsis", ...look });
    if (door) {
      (el as HTMLButtonElement).type = "button";
      el.style.cursor = "pointer";
      el.addEventListener("click", () => (sfx.tap(), o.onDoor(door)));
    } else el.style.pointerEvents = "none";
    host.append(el);
    const write = (a: string, b = "") => {
      if (big.textContent !== a) big.textContent = a;
      if (small.textContent !== b) small.textContent = b;
    };
    write(label);
    return { el, write };
  }
  const little = { fontSize: "13px", padding: "5px 9px" };
  const signs = {
    goal: makeSign("goal", "", {}),
    you: makeSign(null, "You're here", { background: "#FFC52E" }),
    vault: makeSign("vault", "Vault", little),
    give: makeSign("give", "Give", little),
    fun: makeSign("fun", "Fun", little),
  };
  const banner = css(document.createElement("div"), { position: "absolute", left: "12px", right: "12px", top: "56px", textAlign: "center", font: `600 34px/1.05 ${FONT}`, color: "#FFFFFF", pointerEvents: "none", opacity: "0", textShadow: "0 0 6px #10214D, 0 3px 0 #10214D, 0 0 14px #10214D" });
  banner.setAttribute("role", "status");
  host.append(banner);
  function shout(text: string) {
    banner.textContent = text;
    tween(2.4, (k) => {
      banner.style.opacity = String(Math.min(1, k * 8, (1 - k) * 6));
      banner.style.transform = `scale(${k < 0.12 ? 0.4 + (k / 0.12) * 0.7 : Math.max(1, 1.1 - (k - 0.12))})`;
    }, straight);
  }

  const v3 = new T.Vector3();
  let [W, H] = [0, 0];
  function placeSigns() {
    const cents = (spaces: number) => fmt(Math.max(0, Math.round((spaces * o.each) / (moves.size ? 25 : 1)) * (moves.size ? 25 : 1)));
    signs.goal.write(o.title, F - P > 0.001 ? `${cents(F - P)} to go` : "All saved!");
    signs.you.write(o.walksBack ? `You're at ${cents(P)}` : "You're here");
    const f = land.finish.body.position;
    const p = piece.body.position;
    const spots: [keyof typeof signs, number, number, number][] = [
      ["goal", f.x, 2.85, f.z - 0.3],
      ["you", p.x, p.y + 0.95, p.z],
      ["vault", land.orchard.position.x, 1.25, land.orchard.position.z - 0.4],
      ["give", land.garden.position.x, 1.25, land.garden.position.z - 0.4],
      ["fun", land.stand.position.x, 1.75, land.stand.position.z],
    ];
    const set: { x: number; y: number; w: number; h: number }[] = [];
    for (const [key, x, y, z] of spots) {
      const { el } = signs[key];
      v3.set(x, y + land.body.position.y, z).project(camera);
      const [left, top] = [((v3.x + 1) / 2) * W, ((1 - v3.y) / 2) * H];
      const farmSign = key !== "goal" && key !== "you";
      const hidden = farmSign ? top > H + 14 || top < 60 : top < -60 || (key === "you" && F - P < 0.01);
      el.style.visibility = hidden ? "hidden" : "visible";
      if (hidden) continue;
      const [w, h] = [el.offsetWidth, el.offsetHeight];
      // The sound button has the top left corner.
      const s = { w, h, x: Math.max(top - h < 60 ? 62 : 8, Math.min(W - w - 8, left - w / 2)), y: Math.max(8, Math.min(H - h - 8, top - h - 6)) };
      for (const b of set) if (s.x < b.x + b.w + 4 && b.x < s.x + s.w + 4 && s.y < b.y + b.h + 6 && b.y < s.y + s.h + 6) s.y = b.y + b.h + 8;
      set.push(s);
      el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;
    }
  }

  // Every frame

  function fit() {
    [W, H] = [host.clientWidth, host.clientHeight];
    if (!W || !H) return;
    owed = 10;
    renderer.setPixelRatio(Math.min(devicePixelRatio, plain ? 1 : 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    homeFar = Math.max(4.4 / (tan * camera.aspect), 4.6 / tan);
    if (!moves.size) snapHome();
  }
  let visible = true;
  let time = 0;
  let frames = 0;
  let slow = 0;
  /** Old tablets are often the kid's tablet. Give up shadows and sharpness before smoothness. */
  function simplify() {
    plain = true;
    sun.castShadow = false;
    fit();
  }
  let raf = 0;
  const clock = new T.Clock();
  function frame() {
    raf = requestAnimationFrame(frame);
    if (!visible || !W) return void clock.getDelta();
    // Nothing much is happening between trips, so half the frames are plenty and the battery lasts longer.
    if (!moves.size && frames++ % 2) return;
    if (moves.size) owed = 10;
    else if (o.calm && owed-- <= 0) return void clock.getDelta();
    const took = clock.getDelta();
    slow = took > 0.06 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 15 && !plain) simplify();
    const dt = Math.min(0.05, took);
    time += dt;
    for (const m of [...moves]) {
      m.t += dt;
      const k = Math.min(1, m.t / m.secs);
      m.step(k);
      if (k === 1) {
        moves.delete(m);
        m.done();
      }
    }
    if (!o.calm) {
      land.body.position.y = Math.sin(time * 0.8) * 0.05;
      piece.top.rotation.z = Math.sin(time * 2.1) * 0.12;
      land.finish.prize.position.y = 1.12 + Math.sin(time * 1.7) * 0.06;
      piece.eyes.forEach((e) => (e.scale.y = Math.sin(time * 0.9) > 0.985 ? 0.12 : 1));
    }
    blow(dt);
    camera.position.copy(LOOK).multiplyScalar(eye.far).add(eye.at);
    camera.lookAt(eye.at);
    sun.target.position.set(0, 0, eye.at.z);
    sun.position.set(-7, 15, eye.at.z + 7);
    camera.updateMatrixWorld();
    placeSigns();
    renderer.render(scene, camera);
  }

  const resized = new ResizeObserver(fit);
  const onView = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    owed = 10;
  });
  const onTouch = () => void wake();
  build(F);
  fit();
  snapHome();
  resized.observe(host);
  onView.observe(host);
  document.addEventListener("pointerdown", onTouch);
  setSound(!o.quiet);
  wake();
  const stopTune = playTune(o.world);
  frame();

  let queue: Promise<unknown> = o.calm ? Promise.resolve() : wait(0.7);

  async function play(to: Place, landed: Trip["landed"]): Promise<boolean> {
    const [nextP, nextF] = [to.done / o.each, to.end / o.each];
    const poured = (["spend", "give", "vault"] as const).filter((k) => landed[k] > 0);
    const [hop, slide] = [Math.abs(nextP - P) > 0.001, Math.abs(nextF - F) > 0.001];
    if (!hop && !slide && !poured.length) return false;
    if (nextF > room) build(nextF);
    if (o.calm) {
      [P, F] = [nextP, nextF];
      sync();
      snapHome();
      return true;
    }
    if (poured.length) {
      await lookAt([0, 0.4, 1.7], homeFar, 0.6);
      await Promise.all(poured.map((k, i) => wait(i * 0.3).then(() => pour(k === "spend" ? "fun" : k, i * 2))));
      plant();
    }
    if (slide) {
      const by = Math.round((nextF - F) * o.each);
      await watch(F, nextF);
      await slideTo(nextF);
      shout(by > 0 ? `${fmt(by)} farther away` : `${fmt(-by)} nearer again`);
      await wait(0.9);
    }
    if (hop) {
      const spaces = Math.round(nextP - P);
      const by = Math.round((nextP - P) * o.each);
      const steps = Math.abs(spaces) === 1 ? "1 step" : `${Math.abs(spaces)} steps`;
      await watch(P, nextP);
      await hopTo(nextP);
      if (by > 0) shout(`${o.walksBack && spaces ? steps : fmt(by)} closer!`);
      else shout(`Back ${o.walksBack && spaces ? steps : fmt(-by)}`);
      if (by > 0) sfx.good();
      await wait(0.9);
    }
    if (F - P < 0.001) await party();
    const v = homeView();
    await lookAt(v.at, v.far, 0.7);
    return true;
  }

  return {
    travel(to, landed) {
      const trip = queue.then(() => play(to, landed));
      queue = trip;
      return trip;
    },
    setFarm(next) {
      farm = next;
      owed = 10;
      if (!moves.size) plant();
    },
    setQuiet(quiet) {
      setSound(!quiet);
      wake();
    },
    destroy() {
      cancelAnimationFrame(raf);
      moves.clear();
      stopTune();
      resized.disconnect();
      onView.disconnect();
      document.removeEventListener("pointerdown", onTouch);
      dispose(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      host.replaceChildren();
    },
  };
}

function dispose(from: T.Object3D) {
  from.traverse((x) => {
    if (x instanceof T.Mesh) (x.geometry as T.BufferGeometry).dispose();
  });
}
