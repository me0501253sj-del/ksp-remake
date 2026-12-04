import { useEffect, useRef } from "react";
import * as THREE from "three";
import { KERBIN, CELESTIAL_BODIES } from "@/lib/orbital";
import { PARTS_BY_ID } from "@/lib/parts";
import { layoutStack } from "@/lib/engineering";
import { buildPartMesh } from "@/lib/parts3d";
import { loadFlag } from "@/lib/flag";
import { flagTexture } from "@/lib/flagTexture";
import { buildKerbalKSP, setVisor } from "@/lib/kerbal3d";
import { sampleOrbit3D } from "@/lib/orbit3d";
import { buildLaunchTower } from "@/lib/launchTower3d";
import { boom as boomSfx } from "@/lib/launchAudio";
import { makeKerbinTextures } from "@/lib/planetTexture";
import { buildKerbinTerrain } from "@/lib/kerbinTerrain";
import { buildShroud, interstageShrouds } from "@/lib/interstage";

const R = KERBIN.radius;
const MU = KERBIN.mu;
const SUN_DIR = new THREE.Vector3(1, 0.4, 0.55).normalize();
const BODIES3D = CELESTIAL_BODIES.map((b) => ({
  name: b.name,
  radius: b.radius,
  mu: b.mu,
  pos: new THREE.Vector3(b.pos[0], b.pos[1], b.pos[2]),
  hasAtm: !!b.atmHeight,
  atmHeight: b.atmHeight || 0,
  gasGiant: !!b.gasGiant,
}));

function disposeObj(obj) {
  if (!obj) return;
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });
}

let rcsAudioCtx = null;
function rcsTss() {
  try {
    if (!rcsAudioCtx) rcsAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const ctx = rcsAudioCtx;
    if (ctx.state === "suspended") ctx.resume();
    const dur = 0.06;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = 2600; filter.Q.value = 0.8;
    const gain = ctx.createGain(); gain.gain.value = 0.04;
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    src.start();
  } catch {}
}

function buildKerbal() {
  return buildKerbalKSP("eva");
}

// Procedural cratered texture for The Mun — dark-floored craters with bright
// rims and faint maria, used as both colour and bump map so the sphere reads
// as a real cratered moon instead of a flat grey ball.
function makeMunTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#9a9a96";
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 9000; i++) {
    const sh = 118 + Math.floor(Math.random() * 70);
    ctx.fillStyle = `rgb(${sh},${sh},${sh - 5})`;
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }
  for (let i = 0; i < 7; i++) {
    const x = Math.random() * 1024, y = Math.random() * 1024, r = 80 + Math.random() * 130;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(68,68,66,0.55)");
    g.addColorStop(1, "rgba(68,68,66,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 130; i++) {
    const x = Math.random() * 1024, y = Math.random() * 1024, r = 9 + Math.random() * 58;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(48,48,46,0.85)");
    g.addColorStop(0.6, "rgba(80,80,78,0.5)");
    g.addColorStop(0.9, "rgba(150,150,148,0.25)");
    g.addColorStop(1, "rgba(150,150,148,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(212,212,208,0.35)";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y, r * 0.92, 0, Math.PI * 2); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildFlag(f, tex) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 8), new THREE.MeshStandardMaterial({ color: 0xdfe4e0, metalness: 0.4, roughness: 0.4 }));
  pole.position.y = 0.8;
  g.add(pole);
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.46),
    new THREE.MeshStandardMaterial({ map: tex || null, color: tex ? 0xffffff : 0x2f7e8c, side: THREE.DoubleSide, roughness: 0.65 }),
  );
  cloth.position.set(0.38, 1.42, 0);
  g.add(cloth);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(f.quat).normalize();
  g.position.copy(f.pos);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export default function FlightScene3D({ craft, simRef, camMode, setCamMode, timeScale, visor, onFrame, onHud, showVectors }) {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const vesselRef = useRef(null);
  const exhaustRef = useRef(null);
  const sunRef = useRef(null);
  const smokeRef = useRef({ puffs: [], next: 0, emit: 0 });
  const orbitRef = useRef({ theta: Math.PI, phi: 1.2, dist: 16 });
  const targetPrevRef = useRef(null);
  const trajRef = useRef(null);
  const kerbalRef = useRef(null);
  const visorRef = useRef(false);
  visorRef.current = !!visor;
  const streaksRef = useRef(null);
  const flagsRef = useRef(null);
  const trajAccum = useRef(0);
  const animRef = useRef({ elevons: [], rudders: [], gimbals: [], gears: [], wheels: [], rcs: [] });
  const flexUpperRef = useRef(null);
  const prevAngVelRef = useRef(new THREE.Vector3());
  const camLagQuatRef = useRef(null);
  const rcsPuffRef = useRef({ pool: [], emit: 0, next: 0, light: null });
  const descentRef = useRef(null);
  const cbRef = useRef({ onFrame, onHud, timeScale });
  const camRef = useRef(camMode);
  cbRef.current = { onFrame, onHud, timeScale };
  camRef.current = camMode;
  const vectorsRef = useRef(null);   // F12 flight-vector arrows on the rocket
  const effectsRef = useRef(null);   // vapor cone + re-entry plasma attached to the vessel
  const embersRef = useRef({ pool: [], emit: 0, next: 0 }); // re-entry trailing embers
  const showVectorsRef = useRef(!!showVectors);
  showVectorsRef.current = !!showVectors;
  const planetSpritesRef = useRef([]);
  const lutRef = useRef(null);
  const machRef = useRef(0);
  const kerbinCloudsRef = useRef(null);
  const shroudsRef = useRef([]);
  const lastStageRef = useRef(0);
  const boomShakeRef = useRef(0);

  // ---- build / rebuild the vessel mesh ----------------------------------
  const rebuildVessel = () => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (vesselRef.current) {
      scene.remove(vesselRef.current);
      disposeObj(vesselRef.current);
    }
    const wrap = new THREE.Group();
    animRef.current = { elevons: [], rudders: [], gimbals: [], gears: [], wheels: [], rcs: [] };
    flexUpperRef.current = null;
    const upperHalf = new THREE.Group();
    const layout = layoutStack(craft);
    const totalH = layout.length ? layout[layout.length - 1].yBottom : 1;
    const halfH = totalH / 2;

    const flagTex = flagTexture(loadFlag());
    layout.forEach((l) => {
      const h = l.part.height || 0;
      const mesh = buildPartMesh(l.part);
      // Preserve each part's exact VAB stack offset (part bottom at
      // totalH - yBottom) and centre the whole vessel on its centre of mass, so
      // the command pod, fuel tanks, decouplers and engine bells sit flush
      // against each other with ZERO vertical air gaps between stages.
      mesh.position.y = totalH - l.yBottom - halfH;
      mesh.userData.partMesh = true;
      mesh.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
      // agency flag painted onto tanks and command pods
      const flaggable =
        l.part?.resources?.LiquidFuel ||
        l.part?.resources?.SolidFuel ||
        ["pod", "probe", "landerCan", "hitchhiker"].includes(l.part?.shape);
      if (flaggable && flagTex && l.part?.radius) {
        const decal = new THREE.Mesh(
          new THREE.PlaneGeometry(l.part.radius * 0.95, Math.min(h * 0.6, l.part.radius * 1.05)),
          new THREE.MeshBasicMaterial({ map: flagTex, transparent: true, depthWrite: false }),
        );
        decal.position.set(0, 0, l.part.radius + 0.03);
        mesh.add(decal);
      }
      if (mesh.position.y + h / 2 > 0) upperHalf.add(mesh); else wrap.add(mesh);
    });

    wrap.add(upperHalf);
    flexUpperRef.current = upperHalf;

    const sym = Math.max(1, craft.symmetry || 1);
    (craft.radial || []).forEach((rItem) => {
      const part = PARTS_BY_ID[rItem.partId];
      if (!part) return;
      const parent = layout.find((l) => l.uid === rItem.parentUid);
      const py = parent ? (parent.yTop + parent.yBottom) / 2 - halfH : 0;
      const pr = parent ? parent.part?.radius || 0.625 : 0.625;
      for (let s = 0; s < sym; s++) {
        const ang = (s / sym) * Math.PI * 2;
        const mesh = buildPartMesh(part);
        mesh.userData.partMesh = true;
        mesh.position.set(
          Math.cos(ang) * (pr + part.radius + 0.06),
          py,
          Math.sin(ang) * (pr + part.radius + 0.06),
        );
        mesh.traverse((o) => {
          o.castShadow = true;
          if (o.userData.elevon) o.userData.side = Math.cos(ang);
          if (o.userData.rudder) o.userData.side = Math.cos(ang);
        });
        if (py > 0) upperHalf.add(mesh); else wrap.add(mesh);
      }
    });

    // exhaust (cone + light) at the tail
    const ex = new THREE.Group();
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, 3, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    cone.rotation.x = Math.PI;
    cone.position.y = -1.6;
    ex.add(cone);
    const core = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 2.2, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    core.rotation.x = Math.PI;
    core.position.y = -1.2;
    ex.add(core);
    const el = new THREE.PointLight(0xff7733, 0, 40, 2);
    el.position.y = -2.2;
    ex.add(el);
    ex.position.y = -halfH - 0.1;
    ex.visible = false;
    wrap.add(ex);
    exhaustRef.current = { group: ex, cone, core, light: el };

    // shock-diamond core inside the plume (bright at sea level, fades in vacuum)
    const diamond = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 1.0, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    diamond.rotation.x = Math.PI;
    diamond.position.y = -1.0;
    ex.add(diamond);
    exhaustRef.current.diamond = diamond;

    // transonic Mach vapor cone around the nose (Prandtl-Glauert condensation)
    const vapor = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(halfH * 0.9, 1.2), halfH * 2.2, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    vapor.rotation.x = -Math.PI / 2; // points forward along +Y
    vapor.position.y = halfH * 0.6;
    vapor.visible = false;
    wrap.add(vapor);

    // re-entry plasma shroud around the lower hull
    const plasmaMat = new THREE.MeshBasicMaterial({ color: 0xff5a1a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const plasma = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), plasmaMat);
    plasma.scale.set(1, 1.4, 1);
    plasma.position.y = -halfH * 0.3;
    plasma.visible = false;
    wrap.add(plasma);
    const plasmaTail = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(halfH * 0.8, 1), halfH * 2, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    plasmaTail.rotation.x = Math.PI; // trails aft (down the body)
    plasmaTail.position.y = -halfH * 0.8;
    plasmaTail.visible = false;
    wrap.add(plasmaTail);
    effectsRef.current = { vapor, plasma, plasmaTail, halfH };

    wrap.userData.halfH = halfH;

    // ---- KSP-style interstage fairings -----------------------------------
    // A stack decoupler sitting directly beneath an upper-stage engine gets a
    // flush metallic shroud that closes the open air gap between the stages.
    shroudsRef.current = [];
    for (const spec of interstageShrouds(layout)) {
      const shroud = buildShroud(spec.radius, spec.height);
      shroud.position.y = totalH - spec.decoupler.yTop - halfH;
      shroud.userData.jettison = -1;
      wrap.add(shroud);
      shroudsRef.current.push(shroud);
    }

    // ---- centre on the COM & measure bottomOffset -------------------------
    // The vessel stays centred on its centre of mass (the group origin), so the
    // physics position IS the true COM. bottomOffset is the exact distance from
    // the COM down to the lowest engine bell / landing leg vertex, measured with
    // a real bounding box over the part meshes — the flight physics rests THAT
    // lowest point on the pad deck instead of clamping the COM to the ground and
    // burying the bottom half of the rocket on the first tick.
    wrap.updateMatrixWorld(true);
    const box = new THREE.Box3();
    wrap.traverse((o) => {
      if (o.isMesh && o.userData.partMesh) box.expandByObject(o);
    });
    let bottomOffset = 0;
    if (!box.isEmpty()) {
      bottomOffset = wrap.position.y - box.min.y; // COM (0) → lowest vertex
      if (bottomOffset < 0) bottomOffset = 0;
    }
    wrap.userData.centerY = 0; // COM sits at the group origin
    wrap.userData.bottomOffset = bottomOffset;
    // push the precise offset into the sim and seat the prelaunch vessel so its
    // lowest point rests on the pad (refines reset()'s halfH approximation).
    if (simRef.current) {
      simRef.current.bottomOffset = bottomOffset;
      if (simRef.current.status === "prelaunch" && craft.mode !== "sph") {
        simRef.current.pos.y = R + bottomOffset + 0.1;
      }
    }

    scene.add(wrap);
    vesselRef.current = wrap;

    wrap.traverse((o) => {
      if (o.userData.elevon) animRef.current.elevons.push(o);
      if (o.userData.rudder) animRef.current.rudders.push(o);
      if (o.userData.gimbal) animRef.current.gimbals.push(o);
      if (o.userData.landingGear) animRef.current.gears.push(o);
      if (o.userData.roverWheel) animRef.current.wheels.push(o);
      if (o.userData.rcs) animRef.current.rcs.push(o);
    });

    // Frame the whole rocket on the first frame: pull the orbit distance back
    // so the entire stack from the bottom engine bell to the nose cone sits
    // cleanly in the middle of the screen, and snap the camera to an initial
    // behind-and-below chase angle looking up at the centre of mass.
    const cam = cameraRef.current;
    if (cam) {
      orbitRef.current.dist = Math.max(18, totalH * 1.7);
      targetPrevRef.current = null; // force a snap on the next updateCamera
    }
  };

  // ---- one-time scene setup ---------------------------------------------
  useEffect(() => {
    const mount = mountRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05080c);

    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1e12);
    camera.position.set(0, R + 30, 30);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", logarithmicDepthBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "none";
    mount.appendChild(renderer.domElement);

    sceneRef.current = scene;
    cameraRef.current = camera;
    rendererRef.current = renderer;

    // Kerbin — a smooth, high-segment (128×128) procedural vertex-coloured
    // planet: ocean blue below sea level, sandy beaches, lush grass midlands,
    // slate rock and white snow caps. Colour is per-vertex (driven by the
    // displaced height) so there is no UV texture to stretch across the big
    // triangles near the surface — zero striped/grey artifacts.
    const kerbinTex = makeKerbinTextures(); // clouds only now
    const kerbin = buildKerbinTerrain(R);
    scene.add(kerbin);

    // cloud bands drifting just above the surface
    const kerbinClouds = new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.008, 96, 96),
      new THREE.MeshStandardMaterial({
        map: kerbinTex.clouds,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        roughness: 1,
        metalness: 0,
      }),
    );
    kerbinClouds.receiveShadow = false;
    scene.add(kerbinClouds);
    kerbinCloudsRef.current = kerbinClouds;

    // soft atmospheric shell + fresnel rim glow (brightest on the sunlit limb)
    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(R + KERBIN.atmHeight, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0x6fb6d6, transparent: true, opacity: 0.07, side: THREE.BackSide, depthWrite: false }),
    );
    scene.add(atmo);
    const rimMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0x7cc4e8) }, uSun: { value: SUN_DIR.clone() } },
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uSun;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 2.4);
          float day = clamp(dot(normalize(vNormalW), normalize(uSun)) * 0.5 + 0.5, 0.0, 1.0);
          gl_FragColor = vec4(uColor, rim * (0.1 + 0.62 * day));
        }`,
      transparent: true,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rim = new THREE.Mesh(new THREE.SphereGeometry(R + KERBIN.atmHeight * 0.6, 64, 64), rimMat);
    scene.add(rim);

    // stars
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(2400 * 3);
    for (let i = 0; i < 2400; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(1200000);
      starPos[i * 3] = v.x;
      starPos[i * 3 + 1] = v.y;
      starPos[i * 3 + 2] = v.z;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdff0ff, size: 1200, sizeAttenuation: true, transparent: true, opacity: 0.85 })));

    // Mun — large textured cratered grey sphere, brightly sun-lit, with a faint
    // emissive so it stays clearly visible from Kerbin orbit and in Map View.
    const munTex = makeMunTexture();
    const mun = new THREE.Mesh(
      new THREE.SphereGeometry(200000, 96, 96),
      new THREE.MeshStandardMaterial({ map: munTex, bumpMap: munTex, bumpScale: 6000, roughness: 0.97, metalness: 0.0, emissive: 0x2a2a26, emissiveIntensity: 0.14 }),
    );
    mun.position.set(12000000, 0, 0);
    mun.receiveShadow = true;
    scene.add(mun);
    // Minmus
    const minmus = new THREE.Mesh(
      new THREE.SphereGeometry(80000, 24, 24),
      new THREE.MeshStandardMaterial({ color: 0xb9c4c8, roughness: 0.9 }),
    );
    minmus.position.set(47000000, 6000000, 0);
    scene.add(minmus);

    // ---- The rest of the Kerbol system: Moho → Eeloo ---------------------
    // Kerbin/Mun/Minmus are built above; every other body is rendered here as a
    // coloured sphere with its atmosphere, oceans (Eve/Laythe), polar caps
    // (Duna) or gas-giant bands (Jool), plus a faint sky-dot sprite so the planet
    // is visible from Kerbin before the craft gets close.
    const glowCanvas = document.createElement("canvas");
    glowCanvas.width = glowCanvas.height = 64;
    const gctx = glowCanvas.getContext("2d");
    const gg = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gg.addColorStop(0, "rgba(255,255,255,1)");
    gg.addColorStop(0.4, "rgba(255,255,255,0.6)");
    gg.addColorStop(1, "rgba(255,255,255,0)");
    gctx.fillStyle = gg; gctx.fillRect(0, 0, 64, 64);
    const glowTex = new THREE.CanvasTexture(glowCanvas);

    const planetGroup = new THREE.Group();
    scene.add(planetGroup);
    const planetMeshes = {};
    for (const b of CELESTIAL_BODIES) {
      if (b.name === "Kerbin" || b.name === "Mun" || b.name === "Minmus") continue;
      const col = new THREE.Color(b.color);
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.92, metalness: 0.04 });
      if (b.gasGiant) {
        // horizontal bands for the gas giant
        const bc = document.createElement("canvas"); bc.width = 8; bc.height = 256;
        const bx = bc.getContext("2d");
        for (let y = 0; y < 256; y++) {
          const t = y / 256;
          const s = 0.5 + 0.5 * Math.sin(t * Math.PI * 9);
          const c = col.clone().offsetHSL(0, 0, (s - 0.5) * 0.12);
          bx.fillStyle = `#${c.getHexString()}`;
          bx.fillRect(0, y, 8, 1);
        }
        const bt = new THREE.CanvasTexture(bc);
        mat.map = bt; mat.roughness = 1; mat.metalness = 0;
      }
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(b.radius, b.gasGiant ? 64 : 48, b.gasGiant ? 48 : 32), mat);
      mesh.position.set(b.pos[0], b.pos[1], b.pos[2]);
      mesh.receiveShadow = true;
      planetGroup.add(mesh);
      planetMeshes[b.name] = mesh;
      // ocean shell for Eve / Laythe (a slightly smaller blue sphere)
      if (b.ocean) {
        const ocean = new THREE.Mesh(
          new THREE.SphereGeometry(b.radius * 0.985, 40, 28),
          new THREE.MeshStandardMaterial({ color: new THREE.Color(b.ocean), roughness: 0.4, metalness: 0.1 }),
        );
        ocean.position.copy(mesh.position);
        planetGroup.add(ocean);
      }
      // Duna polar ice caps
      if (b.name === "Duna") {
        for (const sy of [1, -1]) {
          const cap = new THREE.Mesh(
            new THREE.SphereGeometry(b.radius * 0.999, 24, 18, 0, Math.PI * 2, sy > 0 ? 0 : Math.PI - 0.5, 0.5),
            new THREE.MeshStandardMaterial({ color: 0xeef2f4, roughness: 0.9 }),
          );
          cap.position.copy(mesh.position);
          planetGroup.add(cap);
        }
      }
      // atmosphere glow shell
      if (b.atmHeight && b.atmColor) {
        const atmo = new THREE.Mesh(
          new THREE.SphereGeometry(b.radius + b.atmHeight, 40, 28),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(b.atmColor), transparent: true, opacity: b.gasGiant ? 0.18 : 0.12, side: THREE.BackSide, depthWrite: false }),
        );
        atmo.position.copy(mesh.position);
        planetGroup.add(atmo);
      }
      // sky-dot sprite so distant planets read as a bright point in Kerbin's sky
      const dist = Math.hypot(b.pos[0], b.pos[1], b.pos[2]) || 1;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      sprite.position.copy(mesh.position);
      sprite.scale.setScalar(Math.max(b.radius * 3, dist * 0.004));
      planetGroup.add(sprite);
      planetSpritesRef.current.push({ sprite, pos: mesh.position, radius: b.radius });
    }

    // Sun (visual reference along the light direction)
    const sun2 = new THREE.Mesh(
      new THREE.SphereGeometry(3000000, 32, 32),
      new THREE.MeshBasicMaterial({ color: 0xfff2c0 }),
    );
    sun2.position.copy(SUN_DIR.clone().multiplyScalar(40000000));
    scene.add(sun2);
    const sunGlow = new THREE.Mesh(
      new THREE.SphereGeometry(4200000, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false }),
    );
    sunGlow.position.copy(sun2.position);
    scene.add(sunGlow);

    // live trajectory preview
    const trajGeo = new THREE.BufferGeometry();
    trajGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(181 * 3), 3));
    const trajMat = new THREE.LineBasicMaterial({ color: 0x8fe36b, transparent: true, opacity: 0.7 });
    const trajLine = new THREE.Line(trajGeo, trajMat);
    trajLine.visible = false;
    scene.add(trajLine);
    trajRef.current = trajLine;

    // descent guide line + ground target ring (shown < 10 km AGL)
    const descLineGeo = new THREE.BufferGeometry();
    descLineGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(240 * 3), 3));
    const descLine = new THREE.Line(descLineGeo, new THREE.LineBasicMaterial({ color: 0xf6e05e, transparent: true, opacity: 0.85 }));
    descLine.visible = false;
    scene.add(descLine);
    const descRing = new THREE.Mesh(new THREE.TorusGeometry(500, 40, 10, 40), new THREE.MeshBasicMaterial({ color: 0xf6e05e, transparent: true, opacity: 0.9, depthWrite: false }));
    descRing.visible = false;
    scene.add(descRing);
    descentRef.current = { line: descLine, ring: descRing };

    // lights
    scene.add(new THREE.HemisphereLight(0x9fc4d6, 0x121a20, 0.45));
    scene.add(new THREE.AmbientLight(0x2a3842, 0.35));
    const sun = new THREE.DirectionalLight(0xfff2dc, 1.25);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 800;
    sun.shadow.camera.left = -40;
    sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40;
    sun.shadow.camera.bottom = -40;
    sun.shadow.bias = -0.0004;
    scene.add(sun);
    scene.add(sun.target);
    sunRef.current = sun;

    // smoke puff pool (world-space)
    const smoke = smokeRef.current;
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(1, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xb9c4c8, transparent: true, opacity: 0, depthWrite: false }),
      );
      m.visible = false;
      scene.add(m);
      smoke.puffs.push({ mesh: m, life: 0, max: 0, vel: new THREE.Vector3() });
    }

    // RCS thruster puff pool (world-space white gas jets)
    const rcsPool = [];
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.visible = false;
      scene.add(m);
      rcsPool.push({ mesh: m, life: 0, max: 0, dir: new THREE.Vector3() });
    }
    const rcsLight = new THREE.PointLight(0xeaf6ff, 0, 8, 2);
    scene.add(rcsLight);
    rcsPuffRef.current = { pool: rcsPool, emit: 0, next: 0, light: rcsLight };

    // flight-vector arrows (F12): velocity (green), thrust (magenta), drag (red), lift (blue)
    const vectors = new THREE.Group();
    const mkArrow = (color) => {
      const a = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), new THREE.MeshBasicMaterial({ color }));
      shaft.position.y = 0.5;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 12), new THREE.MeshBasicMaterial({ color }));
      head.position.y = 1.16;
      a.add(shaft, head);
      a.visible = false;
      return a;
    };
    const vVel = mkArrow(0x8fe36b), vThr = mkArrow(0xe879f9), vDrag = mkArrow(0xfc8181), vLift = mkArrow(0x63b3ed);
    vectors.add(vVel, vThr, vDrag, vLift);
    scene.add(vectors);
    vectorsRef.current = { group: vectors, vVel, vThr, vDrag, vLift };

    // re-entry trailing ember pool (world-space)
    const emberPool = [];
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xff7a33, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), emberMat.clone());
      m.visible = false;
      scene.add(m);
      emberPool.push({ mesh: m, life: 0, max: 0, vel: new THREE.Vector3() });
    }
    embersRef.current = { pool: emberPool, emit: 0, next: 0 };

    // KSC campus near the launch site (0, R, 0)
    const ksc = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(8, 9, 0.6, 32), new THREE.MeshStandardMaterial({ color: 0x1a2428, roughness: 0.9 }));
    // deck top sits flush at R + 0.05 — the same height the flight physics
    // rests a vertical stack on, so the engines never sink into the concrete
    pad.position.set(0, R - 0.25, 0); pad.receiveShadow = true; ksc.add(pad);
    const vab = new THREE.Mesh(new THREE.BoxGeometry(24, 30, 24), new THREE.MeshStandardMaterial({ color: 0x9aa6a2, roughness: 0.7 }));
    vab.position.set(48, R + 15, 0); vab.castShadow = true; ksc.add(vab);
    const vabTop = new THREE.Mesh(new THREE.BoxGeometry(26, 2, 26), new THREE.MeshStandardMaterial({ color: 0x6b7370, roughness: 0.6 }));
    vabTop.position.set(48, R + 31, 0); ksc.add(vabTop);
    const crawl = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 44), new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.95 }));
    crawl.position.set(24, R + 0.2, 0); ksc.add(crawl);
    const runway = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 120), new THREE.MeshStandardMaterial({ color: 0x2a2f33, roughness: 0.95 }));
    runway.position.set(0, R + 0.2, 90); ksc.add(runway);
    for (const d of [[-42, 18], [-42, -18]]) {
      const dish = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xdfe4e0, metalness: 0.6, roughness: 0.3 }));
      dish.position.set(d[0], R + 6, d[1]); ksc.add(dish);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 6, 8), new THREE.MeshStandardMaterial({ color: 0x4a4f52 }));
      stand.position.set(d[0], R + 3, d[1]); ksc.add(stand);
    }
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 6, 16), new THREE.MeshStandardMaterial({ color: 0x6b7370, metalness: 0.5, roughness: 0.4 }));
    tower.position.set(32, R + 18, -32); ksc.add(tower);
    const tank = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12), new THREE.MeshStandardMaterial({ color: 0x4b8fbf, metalness: 0.4, roughness: 0.4 }));
    tank.position.set(32, R + 24, -32); ksc.add(tank);
    scene.add(ksc);

    // volumetric cloud layer around the launch site (3–8 km)
    const clouds = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = 200 + Math.random() * 2500;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(300 + Math.random() * 300, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf2f6f8, transparent: true, opacity: 0.5, roughness: 1, depthWrite: false }));
      puff.position.set(Math.cos(a) * dist, R + 4000 + Math.random() * 3000, Math.sin(a) * dist);
      puff.scale.set(1.6, 0.4, 1.6);
      clouds.add(puff);
    }
    scene.add(clouds);

    // Launch Umbilical Tower off to the left side of the pad deck (x = -7.5),
    // clear of the rocket standing in the open centre at (0, R, 0).
    const lut = buildLaunchTower();
    lut.group.position.set(-7.5, R, 0);
    scene.add(lut.group);
    lutRef.current = lut;

    // wind-streak pool (Mach 1+ in atmosphere)
    const streakPool = [];
    const streakMat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.5, depthWrite: false });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 3), streakMat);
      m.visible = false; scene.add(m);
      streakPool.push({ mesh: m, vel: new THREE.Vector3(), life: 0 });
    }
    streaksRef.current = streakPool;

    // sun lens flare
    const flareCanvas = document.createElement("canvas");
    flareCanvas.width = flareCanvas.height = 128;
    const fctx = flareCanvas.getContext("2d");
    const grad = fctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,248,220,0.9)");
    grad.addColorStop(0.3, "rgba(255,230,160,0.4)");
    grad.addColorStop(1, "rgba(255,230,160,0)");
    fctx.fillStyle = grad; fctx.fillRect(0, 0, 128, 128);
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(flareCanvas), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    flare.scale.setScalar(900000);
    flare.position.copy(sun2.position);
    scene.add(flare);

    const flags = new THREE.Group();
    flags.userData.tex = flagTexture(loadFlag());
    scene.add(flags);
    flagsRef.current = flags;

    let streakNext = 0;

    rebuildVessel();

    let last = 0;
    let hudAccum = 0;
    const loop = (time) => {
      const dt = last ? Math.min((time - last) / 1000, 0.05) : 0;
      last = time;
      const s = simRef.current;
      const { onFrame: of, onHud: oh, timeScale: ts } = cbRef.current;
      if (of) of(dt * (ts || 1), ts || 1);

      // altitude-based sky color (azure → cobalt → violet → black)
      const altSky = s ? s.pos.length() - R : 0;
      let bgSky;
      if (altSky < 10000) bgSky = new THREE.Color(0x8fc4e8).lerp(new THREE.Color(0x2a4a8a), altSky / 10000);
      else if (altSky < 35000) bgSky = new THREE.Color(0x2a4a8a).lerp(new THREE.Color(0x2a1a4a), (altSky - 10000) / 25000);
      else if (altSky < 70000) bgSky = new THREE.Color(0x2a1a4a).lerp(new THREE.Color(0x05080c), (altSky - 35000) / 35000);
      else bgSky = new THREE.Color(0x05080c);
      scene.background = bgSky;

      // wind streaks (Mach 1+ inside the atmosphere)
      const streaks = streaksRef.current;
      if (streaks && s) {
        const fastSky = s.vel.length() > 340 && altSky < 70000 && s.status === "flight";
        if (fastSky) {
          for (let si = 0; si < 2; si++) {
            const st = streaks[streakNext];
            streakNext = (streakNext + 1) % streaks.length;
            const camDir = camera.getWorldDirection(new THREE.Vector3());
            const right = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize();
            const upv = new THREE.Vector3().crossVectors(right, camDir).normalize();
            st.mesh.position.copy(camera.position).addScaledVector(camDir, 12).addScaledVector(right, (Math.random() - 0.5) * 18).addScaledVector(upv, (Math.random() - 0.5) * 18);
            st.vel.copy(camDir).multiplyScalar(-(140 + Math.random() * 90));
            st.life = 0.45;
            st.mesh.visible = true;
          }
        }
        streaks.forEach((st) => {
          if (!st.mesh.visible) return;
          st.life -= dt;
          if (st.life <= 0) { st.mesh.visible = false; return; }
          st.mesh.position.addScaledVector(st.vel, dt);
          st.mesh.scale.z = 1 + (1 - st.life / 0.45) * 4;
        });
      }

      // flags planted during EVA
      if (s && s.flags && flagsRef.current) {
        const fg = flagsRef.current;
        while (fg.children.length < s.flags.length) fg.add(buildFlag(s.flags[fg.children.length], fg.userData.tex));
      }

      if (vesselRef.current && s) {
        vesselRef.current.position.copy(s.pos);
        vesselRef.current.quaternion.copy(s.quat);

        // drifting cloud bands over the planet
        if (kerbinCloudsRef.current) kerbinCloudsRef.current.rotation.y += dt * 0.004;

        // interstage shrouds split away with each spent booster stage
        if (s.stage !== lastStageRef.current) {
          lastStageRef.current = s.stage;
          const next = shroudsRef.current.find((sh) => sh.userData.jettison < 0);
          if (next) next.userData.jettison = 0;
        }
        for (const sh of shroudsRef.current) {
          if (sh.userData.jettison < 0) continue;
          const j = (sh.userData.jettison += dt);
          if (j > 1.6) { sh.visible = false; continue; }
          const k = Math.min(1, j / 1.1);
          const [ha, hb] = sh.userData.halves;
          ha.position.x = -k * 1.7;
          hb.position.x = k * 1.7;
          ha.rotation.z = -k * 0.55;
          hb.rotation.z = k * 0.55;
          for (const m of sh.userData.mats) {
            m.transparent = true;
            m.opacity = 1 - k;
            m.depthWrite = false;
          }
        }

        // control-surface deflection, gear retract, rover wheel spin, gimbal, flex, rcs
        const anim = animRef.current;
        const cp = s.ctrlPitch || 0, cr = s.ctrlRoll || 0, cy = s.ctrlYaw || 0;
        for (const p of anim.elevons) {
          const side = p.userData.side || 1;
          const target = THREE.MathUtils.clamp(cp * 0.4 + cr * 0.5 * side, -0.7, 0.7);
          p.rotation.x += (target - p.rotation.x) * 0.2;
        }
        for (const r of anim.rudders) {
          const side = r.userData.side || 1;
          const t = THREE.MathUtils.clamp(cy * 0.45 * side, -0.26, 0.26);
          r.rotation.y += (t - r.rotation.y) * 0.2;
        }
        const firing = !!s.thrustOn;
        let gx = 0, gz = 0;
        for (const g of anim.gimbals) {
          const range = g.userData.gimbalRange || 0;
          const tx = firing ? THREE.MathUtils.clamp(cp * range, -range, range) : 0;
          const tz = firing ? THREE.MathUtils.clamp(cy * range, -range, range) : 0;
          g.rotation.x += (tx - g.rotation.x) * 0.18;
          g.rotation.z += (tz - g.rotation.z) * 0.18;
          gx = tx; gz = tz;
        }
        // tilt the exhaust plume along with the gimbal
        const ex = exhaustRef.current;
        if (ex) {
          ex.group.rotation.x += (gx - ex.group.rotation.x) * 0.18;
          ex.group.rotation.z += (gz - ex.group.rotation.z) * 0.18;
        }
        const gearTarget = s.gearDown ? 0 : 1.3;
        for (const g of anim.gears) g.rotation.x += (gearTarget - g.rotation.x) * 0.08;
        for (const w of anim.wheels) w.rotation.z = s.wheelSpin || 0;

        // structural flex — upper stages bend opposite to angular acceleration under thrust
        const fu = flexUpperRef.current;
        if (fu && s.angVel) {
          const pv = prevAngVelRef.current;
          const ax = (s.angVel.x - pv.x) / Math.max(dt, 0.001);
          const az = (s.angVel.z - pv.z) / Math.max(dt, 0.001);
          pv.set(s.angVel.x, s.angVel.y, s.angVel.z);
          const load = firing ? 1 : 0.25;
          const tx = THREE.MathUtils.clamp(-ax * 0.05 * load, -0.035, 0.035);
          const tz = THREE.MathUtils.clamp(-az * 0.05 * load, -0.035, 0.035);
          fu.rotation.x += (tx - fu.rotation.x) * 0.1;
          fu.rotation.z += (tz - fu.rotation.z) * 0.1;
        }

        updateRcs(dt, s, anim.rcs);
      }

      // live trajectory preview (throttled)
      trajAccum.current += dt;
      const traj = trajRef.current;
      if (traj && s && trajAccum.current > 0.15) {
        trajAccum.current = 0;
        const moving = s.vel.length() > 5;
        traj.visible = moving && s.status !== "prelaunch";
        if (traj.visible) {
          const pts = sampleOrbit3D(s.pos, s.vel, MU, 180);
          const arr = traj.geometry.attributes.position.array;
          for (let i = 0; i < pts.length && i < 181; i++) {
            arr[i * 3] = pts[i].x;
            arr[i * 3 + 1] = pts[i].y;
            arr[i * 3 + 2] = pts[i].z;
          }
          traj.geometry.setDrawRange(0, Math.min(pts.length, 181));
          traj.geometry.attributes.position.needsUpdate = true;
        }
      }

      // descent guide + ground target ring when low above a body
      const desc = descentRef.current;
      if (desc && s) {
        let nb = BODIES3D[0], nd = Infinity;
        for (const b of BODIES3D) { const d = s.pos.distanceTo(b.pos); if (d < nd) { nd = d; nb = b; } }
        const agl = nd - nb.radius;
        if (agl < 10000 && agl > -500 && s.status === "flight") {
          const pts = [];
          let p = s.pos.clone(), v = s.vel.clone();
          let hit = null;
          for (let i = 0; i < 240; i++) {
            const dr = nb.pos.clone().sub(p);
            const d2 = dr.lengthSq() || 1;
            const a = dr.multiplyScalar(nb.mu / (Math.sqrt(d2) * d2));
            v.addScaledVector(a, 0.5);
            p.addScaledVector(v, 0.5);
            pts.push(p.clone());
            if (p.distanceTo(nb.pos) <= nb.radius) { hit = p.clone(); break; }
          }
          if (hit) {
            const arr = desc.line.geometry.attributes.position.array;
            const n = Math.min(pts.length, 240);
            for (let i = 0; i < n; i++) { arr[i * 3] = pts[i].x; arr[i * 3 + 1] = pts[i].y; arr[i * 3 + 2] = pts[i].z; }
            desc.line.geometry.setDrawRange(0, n);
            desc.line.geometry.attributes.position.needsUpdate = true;
            desc.line.visible = true;
            const nrm = hit.clone().sub(nb.pos).normalize();
            desc.ring.position.copy(hit).addScaledVector(nrm, 2);
            desc.ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm);
            desc.ring.visible = true;
          } else {
            desc.line.visible = false; desc.ring.visible = false;
          }
        } else {
          desc.line.visible = false; desc.ring.visible = false;
        }
      }

      // EVA Kerbal
      if (s && s.eva && s.eva.active) {
        if (!kerbalRef.current) {
          const k = buildKerbal();
          scene.add(k);
          kerbalRef.current = k;
        }
        kerbalRef.current.visible = true;
        kerbalRef.current.position.copy(s.eva.pos);
        kerbalRef.current.quaternion.copy(s.eva.quat);
        setVisor(kerbalRef.current, visorRef.current);
      } else if (kerbalRef.current) {
        kerbalRef.current.visible = false;
      }

      // exhaust — altitude-reactive plume + Mach vapor cone + re-entry plasma
      const ex = exhaustRef.current;
      const eff = effectsRef.current;
      if (s) {
        const altK = Math.max(0, s.pos.length() - R);
        const pRatio = Math.exp(-altK / 5600); // 1 atm at sea level → 0 in vacuum
        const speed = s.vel.length();
        const descending = s.vel.dot(s.pos.clone().normalize()) < 0;

        // plume: tight bright yellow-orange at sea level → broad translucent
        // violet-blue in vacuum, with glowing Mach shock diamonds near 1 atm
        const thrusting = s.status === "flight" && s.throttle > 0.02 && ((s.fuels || []).some((f) => f > 0) || (s.jetSpool || 0) > 0.02);
        if (ex) {
          ex.group.visible = thrusting;
          if (thrusting) {
            const k = 0.5 + s.throttle * 0.9;
            const wide = 1 + (1 - pRatio) * 1.8; // vacuum plume broadens
            ex.cone.scale.set(k * wide, 0.6 + s.throttle * 1.4, k * wide);
            ex.core.scale.set(k * (1 + (1 - pRatio) * 0.8), 0.5 + s.throttle * 1.2, k * (1 + (1 - pRatio) * 0.8));
            // lerp colour yellow-orange (sea level) → violet-blue (vacuum)
            const sl = new THREE.Color(0xffb347);
            const vac = new THREE.Color(0x6a5cff);
            ex.cone.material.color.copy(sl).lerp(vac, 1 - pRatio);
            ex.cone.material.opacity = 0.9 * (0.5 + 0.5 * pRatio);
            ex.light.intensity = 2 + s.throttle * 5;
            if (ex.diamond) {
              ex.diamond.material.opacity = 0.8 * pRatio * s.throttle; // shock diamonds fade in vacuum
              ex.diamond.scale.set(k, 0.4 + s.throttle * 0.8, k);
            }
          }
        }

        // transonic vapor cone + Mach 1 sonic boom
        if (eff) {
          const aSound = Math.max(295, 340 - Math.min(altK, 11000) * 0.0041);
          const mach = speed / aSound;
          if (s.status !== "flight") machRef.current = 0;
          const coneOn = mach > 0.9 && mach < 1.15 && altK < 30000 && s.status === "flight" && !s.horizontal;
          eff.vapor.visible = coneOn;
          if (coneOn) {
            const o = 0.34 - Math.abs(mach - 1.0) * 1.3;
            eff.vapor.material.opacity = Math.max(0, Math.min(0.5, o));
            eff.vapor.rotation.z += dt * 2;
          }
          if (mach >= 1.0 && machRef.current < 1.0 && altK < 30000 && s.status === "flight" && !s.horizontal) {
            boomSfx();
            boomShakeRef.current = 1.0;
          }
          machRef.current = mach;
        }

        // re-entry plasma: high-speed descent in the atmosphere
        const plasmaOn = speed > 1400 && altK < 55000 && descending && s.status === "flight" && pRatio > 0.0001;
        if (eff) {
          eff.plasma.visible = plasmaOn;
          eff.plasmaTail.visible = plasmaOn;
          if (plasmaOn) {
            const heat = Math.min(1, (speed - 1400) / 1600) * Math.min(1, pRatio * 60);
            eff.plasma.material.opacity = 0.6 * heat;
            eff.plasmaTail.material.opacity = 0.5 * heat;
            const flick = 0.9 + 0.1 * Math.sin(time * 30);
            eff.plasma.scale.set(flick, 1.4, flick);
          }
        }
        // trailing embers while plasma is active
        const em = embersRef.current;
        if (em && plasmaOn) {
          em.emit += dt;
          while (em.emit > 0.02) {
            em.emit -= 0.02;
            const e = em.pool[em.next];
            em.next = (em.next + 1) % em.pool.length;
            const nose = new THREE.Vector3(0, 1, 0).applyQuaternion(s.quat);
            const tail = s.pos.clone().addScaledVector(nose, -(eff?.halfH || 1) - 0.5);
            e.mesh.visible = true;
            e.mesh.position.copy(tail).add(new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2));
            e.vel.copy(nose).multiplyScalar(-(40 + Math.random() * 30)).add(new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10));
            e.life = e.max = 0.5 + Math.random() * 0.4;
            e.mesh.scale.setScalar(0.6 + Math.random());
          }
        }
        if (em) {
          for (const e of em.pool) {
            if (!e.mesh.visible) continue;
            e.life -= dt;
            if (e.life <= 0) { e.mesh.visible = false; continue; }
            e.mesh.position.addScaledVector(e.vel, dt);
            e.mesh.material.opacity = 0.8 * (e.life / e.max);
          }
        }
      }

      // flight vectors (F12): velocity / thrust / drag / lift on the rocket
      const vc = vectorsRef.current;
      if (vc && s) {
        const on = showVectorsRef.current && s.status === "flight";
        const place = (arrow, dir, mag) => {
          if (!on || !dir || mag < 1e-4) { arrow.visible = false; return; }
          arrow.visible = true;
          arrow.position.copy(s.pos);
          arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
          const len = Math.min(8, 1 + Math.sqrt(mag) * 0.6);
          arrow.scale.set(1, len, 1);
        };
        const vDir = s.vel.length() > 1 ? s.vel.clone().normalize() : new THREE.Vector3(0, 1, 0).applyQuaternion(s.quat);
        place(vc.vVel, vDir, s.vel.length());
        place(vc.vThr, s.aThrust ? s.aThrust.clone() : new THREE.Vector3(0, 1, 0).applyQuaternion(s.quat), s.aThrust ? s.aThrust.length() : 0);
        place(vc.vDrag, s.aDrag || null, s.aDrag ? s.aDrag.length() : 0);
        place(vc.vLift, s.aLift || null, s.aLift ? s.aLift.length() : 0);
      }

      // Launch Umbilical Tower (swing-arms, beacon, cryo venting)
      if (lutRef.current && s) lutRef.current.update(s, dt, time / 1000);

      // smoke
      updateSmoke(dt, s);

      // sun follows rocket for self-shadows
      if (sunRef.current && s) {
        sunRef.current.position.copy(s.pos).addScaledVector(SUN_DIR, 350);
        sunRef.current.target.position.copy(s.pos);
        sunRef.current.target.updateMatrixWorld();
      }

      // fade distant-planet sky dots out as the craft approaches them, so the
      // sphere takes over up close instead of a giant additive glow washing it out
      if (s) {
        for (const p of planetSpritesRef.current) {
          const d = s.pos.distanceTo(p.pos);
          p.sprite.material.opacity = Math.max(0, Math.min(0.9, (d - p.radius * 2) / (p.radius * 6)));
        }
      }

      updateCamera(dt, s);
      hudAccum += dt;
      if (hudAccum > 0.1) { hudAccum = 0; oh && oh(); }

      renderer.render(scene, camera);
      rafRef.current = requestAnimationFrame(loop);
    };
    const rafRef = { current: 0 };
    rafRef.current = requestAnimationFrame(loop);

    const onResize = () => {
      if (!mount) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener("resize", onResize);

    // pointer / wheel
    const el = renderer.domElement;
    let dragging = false;
    let lx = 0;
    let ly = 0;
    const onDown = (e) => {
      if (e.button === 2) { dragging = true; lx = e.clientX; ly = e.clientY; el.setPointerCapture?.(e.pointerId); }
    };
    const onMove = (e) => {
      if (!dragging) return;
      const o = orbitRef.current;
      o.theta -= (e.clientX - lx) * 0.01;
      o.phi = Math.max(0.15, Math.min(Math.PI - 0.15, o.phi - (e.clientY - ly) * 0.01));
      lx = e.clientX; ly = e.clientY;
    };
    const onUp = () => { dragging = false; };
    const onWheel = (e) => {
      e.preventDefault();
      const o = orbitRef.current;
      o.dist = Math.max(3, Math.min(5000, o.dist + e.deltaY * 0.02));
    };
    const onCtx = (e) => e.preventDefault();
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("contextmenu", onCtx);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", onResize);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("contextmenu", onCtx);
      renderer.dispose();
      if (mount && renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // rebuild vessel on craft change
  useEffect(() => {
    rebuildVessel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [craft]);

  // camera update — stays locked onto the rocket at every altitude by moving
  // the camera by the rocket's exact world-position delta each frame, so it
  // never lags behind or clips out at high orbital speeds.
  function updateCamera(dt, s) {
    const cam = cameraRef.current;
    if (!cam || !s) return;
    const o = orbitRef.current;
    const m = camRef.current;
    // lock the camera on the vessel's true centre (the mesh sits lifted above
    // its physics origin so the engines rest on the pad deck)
    const vesselAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(s.quat);
    const vesselCenter = vesselRef.current?.userData.centerY || 0;
    const target = (s.eva && s.eva.active)
      ? s.eva.pos.clone()
      : s.pos.clone().addScaledVector(vesselAxis, vesselCenter);
    if (!camLagQuatRef.current) camLagQuatRef.current = s.quat.clone();
    const lagRate = (m === "chase" || m === "locked") ? 2.4 : 20;
    camLagQuatRef.current.slerp(s.quat, 1 - Math.exp(-lagRate * dt));
    const visQuat = (m === "chase" || m === "locked") ? camLagQuatRef.current : s.quat;
    const nose = new THREE.Vector3(0, 1, 0).applyQuaternion(visQuat);
    const radial = s.pos.clone().normalize();

    // IVA sits inside the cockpit — it doesn't orbit the rocket.
    if (m === "iva") {
      const halfH = vesselRef.current?.userData.halfH || 1;
      const camPos = target.clone().addScaledVector(nose, halfH * 0.9);
      cam.position.copy(camPos);
      cam.up.copy(nose);
      cam.lookAt(target.clone().addScaledVector(nose, 30));
      targetPrevRef.current = target.clone();
      return;
    }

    // desired relative offset from the target, from orbit angles + camera mode
    let offset;
    let up;
    if (m === "free") {
      offset = new THREE.Vector3(Math.sin(o.phi) * Math.cos(o.theta), Math.cos(o.phi), Math.sin(o.phi) * Math.sin(o.theta)).multiplyScalar(o.dist);
      up = new THREE.Vector3(0, 1, 0);
    } else {
      // chase / locked: sit behind and slightly below/beside the rocket, looking
      // UP at the centre of mass so the rocket points upward into the blue sky
      // above Kerbin's horizon instead of looking straight down from the nose.
      let right = new THREE.Vector3().crossVectors(nose, radial);
      if (right.lengthSq() < 1e-4) right = new THREE.Vector3().crossVectors(radial, new THREE.Vector3(0, 1, 0));
      if (right.lengthSq() < 1e-4) right = new THREE.Vector3().crossVectors(radial, new THREE.Vector3(0, 0, 1));
      right.normalize();
      // mostly behind the nose, a bit below the COM (toward the planet) and a
      // little to the side — the ground clamp below keeps it above the surface.
      const dir = right
        .clone()
        .multiplyScalar(0.25)
        .addScaledVector(nose, -0.55)
        .addScaledVector(radial, -0.35)
        .normalize();
      offset = dir.multiplyScalar(o.dist);
      up = m === "chase" ? nose.clone() : new THREE.Vector3(0, 1, 0);
    }

    let desiredCamPos = target.clone().add(offset);
    const camR = desiredCamPos.length();
    if (camR < R + 3) desiredCamPos = desiredCamPos.clone().normalize().multiplyScalar(R + 3);

    // Move the camera by the rocket's exact movement delta so it never drifts
    // off the rocket. A teleport (reset / relaunch) snaps instead of lerping.
    if (targetPrevRef.current) {
      const delta = target.clone().sub(targetPrevRef.current);
      if (delta.length() > 10000) cam.position.copy(desiredCamPos);
      else cam.position.add(delta);
    } else {
      cam.position.copy(desiredCamPos);
    }
    targetPrevRef.current = target.clone();
    // Gently correct toward the desired offset — only smooths orbit dragging
    // and attitude changes; the lock-on delta above keeps the rocket centred.
    cam.position.lerp(desiredCamPos, 0.15);
    cam.up.lerp(up, 0.15).normalize();
    // throttle-linked launch shake that eases off once the rocket clears the
    // atmosphere (strongest near the pad, gone in vacuum)
    if (s && s.throttle > 0.05 && s.status === "flight") {
      const altK = Math.max(0, s.pos.length() - R);
      const atm = Math.exp(-altK / 5600); // 1 at sea level → 0 in vacuum
      const shake = s.throttle * atm * 0.18;
      if (shake > 0.002) {
        cam.position.x += (Math.random() - 0.5) * shake;
        cam.position.y += (Math.random() - 0.5) * shake;
        cam.position.z += (Math.random() - 0.5) * shake;
      }
    }
    // sonic boom impulse — decays over ~1 s
    if (boomShakeRef.current > 0.001) {
      const sh = boomShakeRef.current * 0.35;
      cam.position.x += (Math.random() - 0.5) * sh;
      cam.position.y += (Math.random() - 0.5) * sh;
      cam.position.z += (Math.random() - 0.5) * sh;
      boomShakeRef.current *= Math.exp(-dt * 2.5);
    }
    cam.lookAt(target);
  }

  function updateSmoke(dt, s) {
    const smoke = smokeRef.current;
    if (!smoke || !s) return;
    const ex = exhaustRef.current;
    const thrusting =
      (s.status === "flight" && s.throttle > 0.05 && (s.fuels || []).some((f) => f > 0)) ||
      (s.launch && s.launch.mes && s.status === "prelaunch");
    const halfH = vesselRef.current?.userData.halfH || 1;
    const nose = new THREE.Vector3(0, 1, 0).applyQuaternion(s.quat);
    const nozzle = s.pos.clone().addScaledVector(nose, -(halfH + 0.5));
    const altK = Math.max(0, s.pos.length() - R);
    // billow thick smoke sideways across the launchpad deck while near the ground
    const trench = thrusting && altK < 300;

    if (thrusting) {
      smoke.emit += dt;
      while (smoke.emit > 0.03) {
        smoke.emit -= 0.03;
        const p = smoke.puffs[smoke.next];
        smoke.next = (smoke.next + 1) % smoke.puffs.length;
        p.mesh.visible = true;
        p.mesh.position.copy(nozzle);
        if (trench && Math.random() < 0.6) {
          // ground-hugging sideways deflection off the flame trench
          const side = new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
          p.vel.copy(side).multiplyScalar(6 + Math.random() * 8).add(new THREE.Vector3(0, 1 + Math.random() * 2, 0));
          p.life = p.max = 1.4 + Math.random() * 0.8;
          p.mesh.scale.setScalar(0.6);
        } else {
          p.vel.copy(nose).multiplyScalar(-(8 + Math.random() * 6)).add(
            new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4),
          );
          p.life = p.max = 0.8 + Math.random() * 0.6;
          p.mesh.scale.setScalar(0.4);
        }
      }
    }
    smoke.puffs.forEach((p) => {
      if (!p.mesh.visible) return;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; return; }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(0.96);
      const t = 1 - p.life / p.max;
      p.mesh.scale.setScalar(0.4 + t * 3.5);
      p.mesh.material.opacity = 0.5 * (p.life / p.max);
    });
  }

  function updateRcs(dt, s, rcsGroups) {
    const puff = rcsPuffRef.current;
    if (!puff || !puff.pool.length || !s) return;
    const ctrlMag = Math.abs(s.ctrlPitch || 0) + Math.abs(s.ctrlYaw || 0) + Math.abs(s.ctrlRoll || 0);
    const fire = !!(s.rcsOn && rcsGroups.length && (s.rcsActive || ctrlMag > 0.1));
    if (fire) {
      puff.emit += dt;
      if (puff.emit > 0.045) {
        puff.emit = 0;
        for (const g of rcsGroups) {
          const wp = new THREE.Vector3();
          g.getWorldPosition(wp);
          const idx = (puff.next = (puff.next + 1) % puff.pool.length);
          const p = puff.pool[idx];
          p.mesh.visible = true;
          p.mesh.position.copy(wp);
          const outward = wp.clone().sub(s.pos);
          if (outward.lengthSq() < 1e-4) outward.set(0, 1, 0); else outward.normalize();
          p.dir.copy(outward).multiplyScalar(3 + Math.random() * 2);
          p.life = p.max = 0.16 + Math.random() * 0.08;
          p.mesh.scale.setScalar(1);
          p.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), outward);
        }
        if (rcsGroups[0]) puff.light.position.copy(rcsGroups[0].getWorldPosition(new THREE.Vector3()));
        puff.light.intensity = 1.6;
        rcsTss();
      }
    } else {
      puff.light.intensity *= Math.exp(-dt * 8);
    }
    for (const p of puff.pool) {
      if (!p.mesh.visible) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      p.mesh.position.addScaledVector(p.dir, dt);
      const t = 1 - p.life / p.max;
      p.mesh.scale.setScalar(1 + t * 2.2);
      p.mesh.material.opacity = 0.65 * (p.life / p.max);
    }
  }

  return <div ref={mountRef} className="absolute inset-0 h-full w-full" />;
}
