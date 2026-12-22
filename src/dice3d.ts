import type { StyleDes } from "./types";
import * as THREE from "three";
import { COMBAT } from "./combat";
import { MOTIFS, styleDes, dessinerFace, luminosite } from "./diceStyles";
import { $, P, borner } from "./state";

export let D3: any;
export function initDes3d() {
  try {
    const T3 = THREE,
      tray = $("tray"),
      cv = $("dice3d");
    const renderer = new T3.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T3.PCFSoftShadowMap;
    renderer.outputEncoding = T3.sRGBEncoding;
    const scene = new T3.Scene();
    const cam = new T3.PerspectiveCamera(32, 1, 0.1, 100);
    scene.add(new T3.HemisphereLight(0xffffff, 0x3a0f18, 0.75));
    const sun = new T3.DirectionalLight(0xffffff, 0.85);
    sun.position.set(3, 10, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
    scene.add(sun);
    const ground = new T3.Mesh(new T3.PlaneGeometry(60, 60), new T3.ShadowMaterial({ opacity: 0.4 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Géométrie d10 : pôles en ±H, anneau en zigzag à ±a·H (a rend chaque face plane)
    const H = 1.15,
      A = 0.10557 * H,
      V = T3.Vector3;
    const ring = [...Array(10)].map(
      (_, i) => new V(Math.cos((i * Math.PI) / 5), i % 2 ? -A : A, Math.sin((i * Math.PI) / 5)),
    );
    const top = new V(0, H, 0),
      bot = new V(0, -H, 0);
    const kites: THREE.Vector3[][] = [];
    for (let k = 0; k < 5; k++)
      kites.push([top, ring[2 * k], ring[(2 * k + 1) % 10], ring[(2 * k + 2) % 10]]);
    for (let k = 0; k < 5; k++)
      kites.push([bot, ring[(2 * k + 1) % 10], ring[(2 * k + 2) % 10], ring[(2 * k + 3) % 10]]);
    const ORDER = [0, 2, 4, 6, 8, 9, 7, 5, 3, 1]; // valeur portée par chaque face

    function faceTex(txt: any, st: any, seed: number) {
      const t = new T3.CanvasTexture(dessinerFace(txt, st, seed, 256));
      t.encoding = T3.sRGBEncoding;
      t.anisotropy = 4;
      return t;
    }
    function makeMats(mesh: THREE.Mesh, st: StyleDes) {
      const labels = mesh.userData.labels;
      ((mesh.material || []) as THREE.MeshStandardMaterial[]).forEach((m) => {
        m.map && m.map.dispose();
        m.dispose();
      });
      mesh.material = mesh.userData.faces.map(
        (fc: any, i: number) =>
          new T3.MeshStandardMaterial({
            map: faceTex(labels[fc.val], st, i + 1),
            roughness: MOTIFS[st.p!]?.rough ?? 0.42,
            metalness: MOTIFS[st.p!]?.metal ?? 0.05,
          }),
      );
      const dark = luminosite(st.bg) < 0.35;
      mesh.userData.edges.material.color.set(dark ? "#ffffff" : "#2b1a1c");
      mesh.userData.edges.material.opacity = dark ? 0.28 : 0.55;
    }
    function makeDie(labels: string[], st: any) {
      const pos: number[] = [],
        uv: number[] = [],
        geo = new T3.BufferGeometry(),
        faces: { n: THREE.Vector3; up: THREE.Vector3; val: number; inr: number }[] = [];
      kites.forEach((q, f) => {
        let [P, L, F, R] = q;
        const c = new V().add(P).add(L).add(F).add(R).multiplyScalar(0.25);
        let n = new V().subVectors(L, P).cross(new V().subVectors(F, P)).normalize();
        if (n.dot(c) < 0) {
          [L, R] = [R, L];
          n.negate();
        }
        const up = new V().subVectors(P, F);
        up.sub(n.clone().multiplyScalar(up.dot(n))).normalize();
        const rt = new V().crossVectors(up, n);
        const ctr = c.clone().lerp(new V().addVectors(L, R).multiplyScalar(0.5), 0.35);
        const S2 = 2.05;
        const toUV = (p: any) => {
          const d = new V().subVectors(p, ctr);
          return [0.5 + d.dot(rt) / S2, 0.5 + d.dot(up) / S2];
        };
        [P, L, F, P, F, R].forEach((p) => {
          pos.push(p.x, p.y, p.z);
          uv.push(...toUV(p));
        });
        geo.addGroup(f * 6, 6, f);
        faces.push({ n, up, val: ORDER[f], inr: c.dot(n) });
      });
      geo.setAttribute("position", new T3.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new T3.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      const mesh = new T3.Mesh(geo, []);
      mesh.castShadow = true;
      const edges = new T3.LineSegments(
        new T3.EdgesGeometry(geo, 10),
        new T3.LineBasicMaterial({ color: 0x2b1a1c, transparent: true, opacity: 0.55 }),
      );
      mesh.add(edges);
      Object.assign(mesh.userData, { faces, labels, edges });
      makeMats(mesh, st);
      scene.add(mesh);
      return mesh;
    }
    const dTens = makeDie(
      [...Array(10)].map((_, i) => i + "0"),
      styleDes("tens"),
    );
    const dUnits = makeDie(
      [...Array(10)].map((_, i) => String(i)),
      styleDes("units"),
    );

    let gap = 1.45;
    function fit() {
      const w = tray.clientWidth,
        h = tray.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      const dist = 8.6 * Math.max(1, 1.9 / cam.aspect);
      cam.position.set(0, dist * 0.93, dist * 0.37);
      cam.lookAt(0, 0, 0);
      cam.updateProjectionMatrix();
      renderer.render(scene, cam);
    }
    // Orientation finale : la face « val » tournée vers la caméra, chiffre à l'endroit
    function finalQuat(mesh: THREE.Mesh, val: number, restPos: any) {
      const fc = mesh.userData.faces.find((f: { val: number; n: THREE.Vector3 }) => f.val === val);
      const d = new V().subVectors(cam.position, restPos).normalize();
      const q = new T3.Quaternion().setFromUnitVectors(fc.n, d);
      const camUp = new V(0, 1, 0).applyQuaternion(cam.quaternion);
      const u = fc.up.clone().applyQuaternion(q);
      const proj = (v: THREE.Vector3) =>
        v
          .clone()
          .sub(d.clone().multiplyScalar(v.dot(d)))
          .normalize();
      const a = proj(u),
        b = proj(camUp);
      let ang = Math.acos(borner(a.dot(b), -1, 1));
      if (new V().crossVectors(a, b).dot(d) < 0) ang = -ang;
      ang += (Math.random() - 0.5) * 0.6;
      return [new T3.Quaternion().setFromAxisAngle(d, ang).multiply(q), fc.inr];
    }
    function place(mesh: THREE.Mesh, val: number, x: number) {
      const rest = new V(x, 0, 0);
      const [q, inr] = finalQuat(mesh, val, rest);
      rest.y = inr;
      mesh.position.copy(rest);
      mesh.quaternion.copy(q);
    }
    const ro = new ResizeObserver(fit);
    ro.observe(tray);
    fit();
    place(dTens, 0, -gap);
    place(dUnits, 0, gap);
    renderer.render(scene, cam);
    tray.classList.add("three");

    const rndAxis = () => new V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    let raf = 0;
    D3 = {
      setStyle(which: string, st: any) {
        makeMats(which === "tens" ? dTens : dUnits, st);
        renderer.render(scene, cam);
      },
      roll(tens: any, units: any, dur: number) {
        cancelAnimationFrame(raf);
        const plans = [
          [dTens, tens, -gap, -1, 0],
          [dUnits, units, gap, 1, 0.08],
        ].map(([m, val, x, side, delay]) => {
          const rest = new V(x + (Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.8);
          const [q, inr] = finalQuat(m, val, rest);
          rest.y = inr;
          return {
            m,
            rest,
            q,
            delay,
            start: new V(side * 7.5, 3.2, (Math.random() - 0.5) * 3),
            ax1: rndAxis(),
            ax2: rndAxis(),
            a1: (5 + Math.random() * 3) * Math.PI,
            a2: (2 + Math.random() * 2) * Math.PI,
            hops: 2.6 + Math.random() * 0.8,
            hop: 2.2 + Math.random() * 0.6,
          };
        });
        if (!dur) {
          plans.forEach((p) => {
            p.m.position.copy(p.rest);
            p.m.quaternion.copy(p.q);
          });
          renderer.render(scene, cam);
          return;
        }
        const t0 = performance.now();
        const tmp = new T3.Quaternion(),
          tmp2 = new T3.Quaternion();
        const step = (now: number) => {
          let done = true;
          plans.forEach((p) => {
            let t = borner(((now - t0) / dur - p.delay) / (1 - p.delay), 0, 1);
            if (t < 1) done = false;
            const e = 1 - (1 - t) ** 3,
              er = 1 - (1 - t) ** 4;
            p.m.position.lerpVectors(p.start, p.rest, e);
            p.m.position.y =
              p.rest.y +
              p.hop * Math.abs(Math.cos(t * Math.PI * p.hops)) * (1 - t) ** 2 * (t < 0.04 ? 1 : 1) +
              (p.start.y - p.rest.y) * (1 - t) ** 6;
            tmp.setFromAxisAngle(p.ax1, p.a1 * (1 - er));
            tmp2.setFromAxisAngle(p.ax2, p.a2 * (1 - er));
            p.m.quaternion.copy(tmp).multiply(tmp2).multiply(p.q);
          });
          renderer.render(scene, cam);
          if (!done) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
    };
  } catch (err) {
    console.warn("3D indisponible", err);
    D3 = null;
    $("tray").classList.remove("three");
  }
}

export function init_dice3d() {
  D3 = null;
}
