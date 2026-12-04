import { useEffect, useRef } from "react";
import * as THREE from "three";
import { CELESTIAL_BODIES } from "@/lib/orbital";

const NAV_BODIES = CELESTIAL_BODIES.map((b) => ({ pos: new THREE.Vector3(b.pos[0], b.pos[1], b.pos[2]), radius: b.radius }));

// Pro-grade KSP navball: a canvas attitude indicator with blue sky / brown
// ground hemispheres, a pitch ladder, a heading tape, and live prograde /
// retrograde markers. Runs its own rAF loop reading the live sim orientation
// so it stays smooth regardless of the 10 Hz HUD refresh.
export default function Navball({ simRef, apMode, locked }) {
  const canvasRef = useRef(null);
  const rafRef = useRef(0);
  const apRef = useRef(apMode);
  apRef.current = apMode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = (canvas.width = 220);
    const H = (canvas.height = 220);
    const cx = W / 2;
    const cy = H / 2;
    const R = 96;
    const k = 1.6; // px per degree of pitch

    const UP = new THREE.Vector3(0, 1, 0); // global "north-ish" reference axis
    let last = 0;

    const draw = (time) => {
      const dt = last ? Math.min((time - last) / 1000, 0.05) : 0;
      last = time;
      const s = simRef.current;
      ctx.clearRect(0, 0, W, H);

      // bezel
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R + 8, 0, Math.PI * 2);
      ctx.fillStyle = "#0a1215";
      ctx.fill();
      ctx.strokeStyle = "#2c3d38";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.clip();

      let pitch = 0,
        roll = 0,
        heading = 0,
        prograde = null,
        retrograde = null;
      if (s && s.quat) {
        let body = NAV_BODIES[0];
        let nearestD = Infinity;
        // find nearest body for the local "up" (radial) and horizon
        for (const b of NAV_BODIES) {
          const d = s.pos.distanceTo(b.pos);
          if (d < nearestD) {
            nearestD = d;
            body = b;
          }
        }
        const radial = s.pos.clone().sub(body.pos).normalize();
        const nose = new THREE.Vector3(0, 1, 0).applyQuaternion(s.quat).normalize();
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(s.quat).normalize();
        const top = new THREE.Vector3(0, 0, 1).applyQuaternion(s.quat).normalize();

        pitch = (Math.asin(THREE.MathUtils.clamp(nose.dot(radial), -1, 1)) * 180) / Math.PI;
        roll = (Math.atan2(right.dot(radial), top.dot(radial)) * 180) / Math.PI;

        // heading: project nose onto the local horizon, measure from a stable North
        let north = new THREE.Vector3().crossVectors(UP, radial);
        if (north.lengthSq() < 1e-4) north = new THREE.Vector3(1, 0, 0);
        north.normalize();
        const east = new THREE.Vector3().crossVectors(radial, north).normalize();
        const noseH = nose.clone().sub(radial.clone().multiplyScalar(nose.dot(radial)));
        if (noseH.lengthSq() > 1e-6) {
          noseH.normalize();
          heading = (Math.atan2(noseH.dot(east), noseH.dot(north)) * 180) / Math.PI;
          if (heading < 0) heading += 360;
        }

        // prograde / retrograde markers — orthographic projection onto the ball
        const qInv = s.quat.clone().invert();
        const project = (dir) => {
          const b = dir.clone().applyQuaternion(qInv); // body frame: x=right, y=nose, z=top
          if (b.y < -0.05) return null; // behind the ball
          const sx = cx + (b.x / Math.max(Math.hypot(b.x, b.z), 0.001)) * R * Math.sqrt(Math.max(b.y, 0)) * 1.0;
          const sy = cy - (b.z / Math.max(Math.hypot(b.x, b.z), 0.001)) * R * Math.sqrt(Math.max(b.y, 0)) * 1.0;
          return { x: sx, y: sy, front: b.y > 0 };
        };
        if (s.vel.length() > 3) {
          prograde = project(s.vel.clone().normalize());
          retrograde = project(s.vel.clone().multiplyScalar(-1).normalize());
        }
      }

      // rotate the ball by roll, translate by pitch
      ctx.translate(cx, cy);
      ctx.rotate((-roll * Math.PI) / 180);
      ctx.translate(0, pitch * k);

      // sky / ground split along the horizon (y = 0 in ball space)
      ctx.fillStyle = "#3a7bd5"; // sky
      ctx.fillRect(cx - R - 40, -R - 200, (R + 40) * 2, R + 200);
      ctx.fillStyle = "#7a4a2a"; // ground
      ctx.fillRect(cx - R - 40, 0, (R + 40) * 2, R + 200);
      // horizon line
      ctx.strokeStyle = "#f4f4ee";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - R - 40, 0);
      ctx.lineTo(cx + R + 40, 0);
      ctx.stroke();

      // pitch ladder (every 10°)
      ctx.strokeStyle = "rgba(244,244,238,0.65)";
      ctx.fillStyle = "rgba(244,244,238,0.7)";
      ctx.font = "8px monospace";
      ctx.textAlign = "center";
      for (let p = -90; p <= 90; p += 10) {
        if (p === 0) continue;
        const y = -p * k;
        const w = p % 30 === 0 ? 46 : 22;
        ctx.lineWidth = p % 30 === 0 ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(cx - w, y);
        ctx.lineTo(cx + w, y);
        ctx.stroke();
        if (p % 30 === 0) ctx.fillText(`${Math.abs(p)}`, cx - w - 8, y + 3);
      }
      ctx.restore();

      // prograde / retrograde markers (drawn in screen space, already ball-aligned)
      ctx.save();
      ctx.clip();
      const drawMarker = (m, color, glyph) => {
        if (!m) return;
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = "bold 9px monospace";
        ctx.fillText(glyph, m.x, m.y + 3);
      };
      drawMarker(prograde, "#8fe36b", "●");
      drawMarker(retrograde, "#f6e05e", "✕");
      ctx.restore();

      // fixed aircraft symbol (always centered, level on screen)
      ctx.save();
      ctx.strokeStyle = "#f6e05e";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy);
      ctx.lineTo(cx - 10, cy);
      ctx.moveTo(cx + 10, cy);
      ctx.lineTo(cx + 34, cy);
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      ctx.restore();

      // heading tape across the top
      ctx.save();
      ctx.fillStyle = "rgba(10,18,21,0.85)";
      ctx.fillRect(cx - 44, 6, 88, 16);
      ctx.strokeStyle = "#2c3d38";
      ctx.strokeRect(cx - 44, 6, 88, 16);
      ctx.fillStyle = "#e7f1ec";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${Math.round(heading).toString().padStart(3, "0")}°`, cx, 18);
      ctx.restore();

      // SAS indicator
      if (apRef.current && apRef.current !== "off" && !locked) {
        ctx.save();
        ctx.fillStyle = "#63b3ed";
        ctx.font = "bold 9px monospace";
        ctx.textAlign = "center";
        ctx.fillText("SAS", cx, cy + R + 18);
        ctx.restore();
      }

      rafRef.current = requestAnimationFrame(draw);
    };
    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, [simRef, locked]);

  return (
    <div className="pointer-events-none">
      <canvas ref={canvasRef} className="block h-[176px] w-[176px]" />
    </div>
  );
}
