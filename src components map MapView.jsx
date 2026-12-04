import { useEffect, useMemo, useRef, useState } from "react";
import { Crosshair } from "lucide-react";
import {
  KERBIN,
  CELESTIAL_BODIES,
  orbitalState,
  positionAt,
  velocityAt,
  orbitPath,
  apsides,
  applyManeuver,
  patchedConics,
  formatAlt,
  normAngle,
} from "@/lib/orbital";
import ManeuverEditor from "./ManeuverEditor";
import CommNetPanel from "@/components/flight/CommNetPanel";
import { commsState, loadRelay, saveRelay } from "@/lib/comms";

const STARS = Array.from({ length: 140 }, (_, i) => ({
  x: (Math.sin(i * 53.13) * 0.5 + 0.5),
  y: (Math.cos(i * 37.77) * 0.5 + 0.5),
  a: 0.2 + ((i * 7) % 9) / 12,
}));

// Selectable flight targets drawn on the orbital map. Positions match the
// 3D flight scene (CELESTIAL_BODIES in @/lib/orbital), projected to the 2D plane.
// Interplanetary bodies sit far outside Kerbin's SOI; selecting one zooms the
// map out to system scale so the whole Kerbol system is visible.
const TARGETS = CELESTIAL_BODIES
  .filter((b) => b.targetable && b.name !== "Kerbin")
  .map((b) => ({
    name: b.name,
    x: b.pos[0],
    y: b.pos[1],
    dist: Math.hypot(b.pos[0], b.pos[1]) || 1,
    radius: b.radius,
    color: b.color,
  }));

function parkingOrbit() {
  const r = KERBIN.radius + 100000;
  const v = Math.sqrt(KERBIN.mu / r);
  return orbitalState({ x: r, y: 0 }, { x: 0, y: v });
}

export default function MapView({ analysis }) {
  const canvasRef = useRef(null);
  const scaleRef = useRef({ scale: 1, cx: 0, cy: 0 });
  const [orbit, setOrbit] = useState(parkingOrbit);
  const [vesselNu] = useState(0);
  const [node, setNode] = useState(null);
  const [drag, setDrag] = useState(null);
  const [resizeKey, setResizeKey] = useState(0);
  const [relay, setRelay] = useState(false);
  const [target, setTarget] = useState(null);

  useEffect(() => {
    setRelay(loadRelay().deployed);
  }, []);

  // Handle offset = HANDLE_BASE px + Δv * HANDLE_K px. Dragging projects the
  // pointer displacement along the handle's screen direction and inverts this.
  const HANDLE_BASE = 18;
  const HANDLE_K = 0.06;

  const post = useMemo(() => {
    if (!node) return null;
    const pos = positionAt(orbit.a, orbit.e, orbit.omega, node.nu);
    const vel = velocityAt(orbit.a, orbit.e, orbit.omega, node.nu, KERBIN.mu, orbit.h >= 0 ? 1 : -1);
    const result = applyManeuver(pos, vel, { prograde: node.prograde, radial: node.radial });
    return { ...result, pos, vel };
  }, [orbit, node]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = rect.width;
    const H = rect.height;
    const cx = W / 2;
    const cy = H / 2;

    const curAps = apsides(orbit.a, orbit.e);
    let maxR = Math.max(KERBIN.radius * 1.15, isFinite(curAps.apoapsis) ? curAps.apoapsis : orbit.a * 4);
    if (post) {
      const pa = apsides(post.a, post.e);
      maxR = Math.max(maxR, isFinite(pa.apoapsis) ? pa.apoapsis : post.a * 4, post.r);
    }
    if (target) {
      const t = TARGETS.find((x) => x.name === target);
      if (t) maxR = Math.max(maxR, t.dist * 1.12);
    }
    const scale = (Math.min(W, H) / 2) * 0.86 / maxR;
    scaleRef.current = { scale, cx, cy };
    const w2s = (wx, wy) => ({ x: cx + wx * scale, y: cy - wy * scale });

    // background
    ctx.fillStyle = "#050a0d";
    ctx.fillRect(0, 0, W, H);
    STARS.forEach((s) => {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = "#dff0ff";
      ctx.fillRect(s.x * W, s.y * H, 1.3, 1.3);
    });
    ctx.globalAlpha = 1;

    // Kerbin
    const kR = KERBIN.radius * scale;
    const kg = ctx.createRadialGradient(cx - kR * 0.35, cy - kR * 0.35, kR * 0.1, cx, cy, kR);
    kg.addColorStop(0, "#2f7a86");
    kg.addColorStop(0.6, "#1a4a55");
    kg.addColorStop(1, "#0c2228");
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.arc(cx, cy, kR, 0, Math.PI * 2);
    ctx.fill();
    // atmosphere
    ctx.strokeStyle = "rgba(120,180,200,0.16)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, (KERBIN.radius + KERBIN.atmHeight) * scale, 0, Math.PI * 2);
    ctx.stroke();

    const drawPath = (a, e, omega, color, dashed = false) => {
      const pts = orbitPath(a, e, omega);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.7;
      ctx.setLineDash(dashed ? [4, 4] : []);
      ctx.beginPath();
      pts.forEach((p, i) => {
        const s = w2s(p.x, p.y);
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    };

    const drawHandle = (s, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#070d10";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 6, 0, Math.PI * 2);
      ctx.stroke();
    };

    // patched-conics trajectory (RK4): bright blue around Kerbin, orange inside Mun SOI
    const tPos = positionAt(orbit.a, orbit.e, orbit.omega, vesselNu);
    const tVel = velocityAt(orbit.a, orbit.e, orbit.omega, vesselNu, KERBIN.mu, orbit.h >= 0 ? 1 : -1);
    const pred = patchedConics(tPos, tVel, CELESTIAL_BODIES);
    const drawSeg = (seg, dashed, alpha) => {
      ctx.strokeStyle = seg.color;
      ctx.lineWidth = 1.9;
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.setLineDash(dashed ? [5, 5] : []);
      ctx.beginPath();
      seg.pts.forEach((pt, i) => {
        const s = w2s(pt.x, pt.y);
        if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    };
    const label = (p, text, color) => {
      const s = w2s(p.x, p.y);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "9px 'JetBrains Mono', monospace";
      ctx.fillStyle = color;
      ctx.fillText(text, s.x + 7, s.y - 5);
    };
    pred.segments.forEach((seg) => {
      drawSeg(seg, false, 1);
      if (seg.pts.length < 3) return;
      if (seg.pePt) label(seg.pePt, "Pe", seg.body.name === "Kerbin" ? "#a7f08a" : "#f6ad55");
      if (seg.apPt && isFinite(seg.ap) && seg.ap < 8e7) label(seg.apPt, "Ap", "#f6e05e");
    });
    // surface impact crosshair (red/orange X) on the body the path hits
    if (pred.impact) {
      const s = w2s(pred.impact.x, pred.impact.y);
      ctx.strokeStyle = "#fc6b3a";
      ctx.lineWidth = 2.4;
      const sz = 9;
      ctx.beginPath();
      ctx.moveTo(s.x - sz, s.y - sz); ctx.lineTo(s.x + sz, s.y + sz);
      ctx.moveTo(s.x + sz, s.y - sz); ctx.lineTo(s.x - sz, s.y + sz);
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, sz + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    // post-maneuver predicted trajectory (dotted yellow)
    if (post) {
      const postPred = patchedConics(post.pos, post.vel, CELESTIAL_BODIES);
      postPred.segments.forEach((seg) => drawSeg(seg, true, 0.95));
      if (postPred.impact) {
        const s = w2s(postPred.impact.x, postPred.impact.y);
        ctx.strokeStyle = "#f6e05e";
        ctx.lineWidth = 2;
        const sz = 7;
        ctx.beginPath();
        ctx.moveTo(s.x - sz, s.y - sz); ctx.lineTo(s.x + sz, s.y + sz);
        ctx.moveTo(s.x + sz, s.y - sz); ctx.lineTo(s.x - sz, s.y + sz);
        ctx.stroke();
      }
    }

    // vessel
    const vp = positionAt(orbit.a, orbit.e, orbit.omega, vesselNu);
    const vs = w2s(vp.x, vp.y);
    ctx.fillStyle = "#e7f1ec";
    ctx.beginPath();
    ctx.arc(vs.x, vs.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#050a0d";
    ctx.lineWidth = 1;
    ctx.stroke();

    // selected target body (Mun / Minmus): orbit ring, body marker, bearing line
    if (target) {
      const t = TARGETS.find((x) => x.name === target);
      if (t) {
        ctx.save();
        ctx.strokeStyle = t.color;
        ctx.globalAlpha = 0.3;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.arc(cx, cy, t.dist * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        const ts = w2s(t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.arc(ts.x, ts.y, Math.max(5, t.radius * scale), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#050a0d";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#dbe6e2";
        ctx.font = "9px 'JetBrains Mono', monospace";
        ctx.fillText(t.name, ts.x + 8, ts.y + 3);
        ctx.strokeStyle = t.color;
        ctx.globalAlpha = 0.4;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(vs.x, vs.y);
        ctx.lineTo(ts.x, ts.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // CommNet laser links back to the KSC Tracking Station
    const link = commsState({ pos: { x: vp.x, y: vp.y, z: 0 }, relay });
    const beamColor = link.quality === "green" ? "#8fe36b" : link.quality === "orange" ? "#f6ad55" : "#fc8181";
    const ks = w2s(0, KERBIN.radius);
    const beam = (a, b, color, dashed) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.9;
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      ctx.setLineDash(dashed ? [5, 5] : []);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    };
    beam(ks, vs, beamColor, link.blocked);

    if (relay) {
      const rp = { x: 9000000 * Math.cos(2.1), y: 9000000 * Math.sin(2.1) };
      const rs = w2s(rp.x, rp.y);
      if (link.blocked) beam(vs, rs, "#f6ad55", false);
      ctx.fillStyle = "#f6ad55";
      ctx.fillRect(rs.x - 3, rs.y - 3, 6, 6);
      ctx.font = "8px 'JetBrains Mono', monospace";
      ctx.fillText("RELAY", rs.x + 7, rs.y + 3);
    }

    ctx.fillStyle = "#8fe36b";
    ctx.beginPath();
    ctx.arc(ks.x, ks.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "8px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#9db3ad";
    ctx.fillText("KSC", ks.x + 6, ks.y + 3);

    // maneuver node with draggable prograde / radial handles
    if (node) {
      const np = positionAt(orbit.a, orbit.e, orbit.omega, node.nu);
      const ns = w2s(np.x, np.y);
      const vel = velocityAt(orbit.a, orbit.e, orbit.omega, node.nu, KERBIN.mu, orbit.h >= 0 ? 1 : -1);
      const vlen = Math.hypot(vel.x, vel.y) || 1;
      const rlen = Math.hypot(np.x, np.y) || 1;
      const pux = vel.x / vlen, puy = vel.y / vlen; // prograde (world)
      const rux = np.x / rlen, ruy = np.y / rlen; // radial outward (world)
      const pgOff = HANDLE_BASE + node.prograde * HANDLE_K;
      const rdOff = HANDLE_BASE + node.radial * HANDLE_K;
      const pgS = { x: ns.x + pux * pgOff, y: ns.y - puy * pgOff };
      const rdS = { x: ns.x + rux * rdOff, y: ns.y - ruy * rdOff };
      // node core
      ctx.strokeStyle = "#f6ad55";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ns.x, ns.y, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#070d10";
      ctx.beginPath();
      ctx.arc(ns.x, ns.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f6ad55";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ns.x, ns.y, 4, 0, Math.PI * 2);
      ctx.stroke();
      // prograde line + handle
      ctx.strokeStyle = node.prograde >= 0 ? "#8fe36b" : "#63b3ed";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ns.x, ns.y);
      ctx.lineTo(pgS.x, pgS.y);
      ctx.stroke();
      drawHandle(pgS, node.prograde >= 0 ? "#8fe36b" : "#63b3ed");
      // radial line + handle
      ctx.strokeStyle = node.radial >= 0 ? "#f6e05e" : "#b794f4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ns.x, ns.y);
      ctx.lineTo(rdS.x, rdS.y);
      ctx.stroke();
      drawHandle(rdS, node.radial >= 0 ? "#f6e05e" : "#b794f4");
      // normal / anti-normal handle (out of plane — drawn vertically)
      const nmS = { x: ns.x, y: ns.y - (HANDLE_BASE + (node.normal || 0) * HANDLE_K) };
      ctx.strokeStyle = node.normal >= 0 ? "#b794f4" : "#9ad8f0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ns.x, ns.y);
      ctx.lineTo(nmS.x, nmS.y);
      ctx.stroke();
      drawHandle(nmS, node.normal >= 0 ? "#b794f4" : "#9ad8f0");
    }
  }, [orbit, node, vesselNu, post, resizeKey, relay, target]);

  useEffect(() => {
    const onResize = () => setResizeKey((k) => k + 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const pointerWorld = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const { scale, cx, cy } = scaleRef.current;
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    return { x: (sx - cx) / scale, y: -(sy - cy) / scale, sx, sy };
  };

  const nodeDirs = (n) => {
    const np = positionAt(orbit.a, orbit.e, orbit.omega, n.nu);
    const vel = velocityAt(orbit.a, orbit.e, orbit.omega, n.nu, KERBIN.mu, orbit.h >= 0 ? 1 : -1);
    const vlen = Math.hypot(vel.x, vel.y) || 1;
    const rlen = Math.hypot(np.x, np.y) || 1;
    return { pux: vel.x / vlen, puy: vel.y / vlen, rux: np.x / rlen, ruy: np.y / rlen };
  };
  const nodeScreenPos = (n) => {
    const { scale, cx, cy } = scaleRef.current;
    const np = positionAt(orbit.a, orbit.e, orbit.omega, n.nu);
    return { x: cx + np.x * scale, y: cy - np.y * scale };
  };

  const onPointerDown = (e) => {
    const w = pointerWorld(e);
    if (node) {
      const ns = nodeScreenPos(node);
      const d = nodeDirs(node);
      const pgS = { x: ns.x + d.pux * (HANDLE_BASE + node.prograde * HANDLE_K), y: ns.y - d.puy * (HANDLE_BASE + node.prograde * HANDLE_K) };
      const rdS = { x: ns.x + d.rux * (HANDLE_BASE + node.radial * HANDLE_K), y: ns.y - d.ruy * (HANDLE_BASE + node.radial * HANDLE_K) };
      if (Math.hypot(w.sx - pgS.x, w.sy - pgS.y) < 12) { setDrag({ type: "prograde", start: node.prograde, sx: e.clientX, sy: e.clientY, dirs: d }); return; }
      if (Math.hypot(w.sx - rdS.x, w.sy - rdS.y) < 12) { setDrag({ type: "radial", start: node.radial, sx: e.clientX, sy: e.clientY, dirs: d }); return; }
      const nmS = { x: ns.x, y: ns.y - (HANDLE_BASE + (node.normal || 0) * HANDLE_K) };
      if (Math.hypot(w.sx - nmS.x, w.sy - nmS.y) < 12) { setDrag({ type: "normal", start: node.normal || 0, sx: e.clientX, sy: e.clientY }); return; }
      if (Math.hypot(w.sx - ns.x, w.sy - ns.y) < 15) { setDrag({ type: "node" }); return; }
    }
    const nu = normAngle(Math.atan2(w.y, w.x) - orbit.omega);
    setNode({ nu, prograde: 0, radial: 0, normal: 0 });
    setDrag({ type: "node" });
  };

  const onPointerMove = (e) => {
    if (!drag) return;
    if (drag.type === "node") {
      const w = pointerWorld(e);
      const nu = normAngle(Math.atan2(w.y, w.x) - orbit.omega);
      setNode((n) => (n ? { ...n, nu } : n));
      return;
    }
    if (drag.type === "normal") {
      const along = -(e.clientY - drag.sy);
      setNode((n) => (n ? { ...n, normal: Math.max(-1500, Math.min(1500, drag.start + along / HANDLE_K)) } : n));
      return;
    }
    const along =
      drag.type === "prograde"
        ? (e.clientX - drag.sx) * drag.dirs.pux + (e.clientY - drag.sy) * (-drag.dirs.puy)
        : (e.clientX - drag.sx) * drag.dirs.rux + (e.clientY - drag.sy) * (-drag.dirs.ruy);
    if (drag.type === "prograde") {
      setNode((n) => (n ? { ...n, prograde: Math.max(-3000, Math.min(3000, drag.start + along / HANDLE_K)) } : n));
    } else {
      setNode((n) => (n ? { ...n, radial: Math.max(-1500, Math.min(1500, drag.start + along / HANDLE_K)) } : n));
    }
  };

  const onPointerUp = () => setDrag(null);

  const curAps = apsides(orbit.a, orbit.e);
  const vesselPoint = positionAt(orbit.a, orbit.e, orbit.omega, vesselNu);
  const comms = useMemo(
    () => commsState({ pos: { x: vesselPoint.x, y: vesselPoint.y, z: 0 }, relay }),
    [vesselPoint.x, vesselPoint.y, relay],
  );

  const toggleRelay = () => {
    setRelay((r) => {
      const next = !r;
      saveRelay({ deployed: next });
      return next;
    });
  };

  const burnRate = analysis.hasEngines ? (analysis.rows?.[0]?.thrustSL || 0) / Math.max(analysis.wetMass || 1, 0.1) : 0;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#050a0d]">
      <canvas
        ref={canvasRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        className="absolute inset-0 h-full w-full cursor-crosshair"
      />

      {/* Orbit readout */}
      <div className="pointer-events-none absolute left-4 top-4 rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/85 px-3 py-2 backdrop-blur">
        <div className="flex items-center gap-2">
          <Crosshair className="h-3.5 w-3.5 text-[#8fe36b]" />
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#8fa5a0]">Current Orbit</span>
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-0.5 font-mono text-[10px] tabular-nums">
          <span className="text-[#5f7a76]">Pe</span>
          <span className="text-right text-[#a7f08a]">{formatAlt(curAps.periapsis)}</span>
          <span className="text-[#5f7a76]">Ap</span>
          <span className="text-right text-[#f6e05e]">
            {isFinite(curAps.apoapsis) ? formatAlt(curAps.apoapsis) : "ESCAPE"}
          </span>
          <span className="text-[#5f7a76]">e</span>
          <span className="text-right text-[#b9cbc4]">{orbit.e.toFixed(3)}</span>
        </div>
      </div>

      <div className="absolute left-4 top-[124px] z-20">
        <CommNetPanel comms={comms} relay={relay} onToggleRelay={toggleRelay} />
      </div>

      {/* Flight target selector — Mun / Minmus */}
      <div className="absolute bottom-4 left-4 z-20 rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/85 px-3 py-2 backdrop-blur">
        <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#8fa5a0]">Flight Target</p>
        <div className="mt-1.5 flex max-w-[280px] flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setTarget(null)}
            className={`rounded-sm border px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors ${
              target === null ? "border-[#8fe36b]/60 bg-[#8fe36b]/15 text-[#a7f08a]" : "border-[#2c3d38] text-[#8fa5a0] hover:text-[#dbe6e2]"
            }`}
          >
            None
          </button>
          {TARGETS.map((t) => (
            <button
              key={t.name}
              type="button"
              onClick={() => setTarget(t.name)}
              className={`rounded-sm border px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors ${
                target === t.name ? "border-[#8fe36b]/60 bg-[#8fe36b]/15 text-[#a7f08a]" : "border-[#2c3d38] text-[#8fa5a0] hover:text-[#dbe6e2]"
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>
        {target && (() => {
          const t = TARGETS.find((x) => x.name === target);
          return t ? (
            <p className="mt-1.5 font-mono text-[9px] text-[#9db3ad]">
              {(t.dist / 1000).toFixed(0)} km · r {(t.radius / 1000).toFixed(0)} km
            </p>
          ) : null;
        })()}
      </div>

      <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/85 px-3 py-1.5 backdrop-blur">
        <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-[#5f7a76]">
          {node ? "Drag the node · prograde / radial / normal handles shape the burn · orange = Mun encounter · red X = surface impact" : "Click anywhere on the orbit to plot a maneuver"}
        </p>
      </div>

      {node && (
        <div className="absolute right-4 top-4">
          <ManeuverEditor
            node={node}
            setNode={setNode}
            orbit={orbit}
            post={post}
            budget={analysis.totalDeltaV}
            burnRate={burnRate}
            onClear={() => setNode(null)}
          />
        </div>
      )}
    </div>
  );
}
