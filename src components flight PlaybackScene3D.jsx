import { useEffect, useRef } from "react";
import * as THREE from "three";
import { KERBIN } from "@/lib/orbital";

const R = KERBIN.radius;

export default function PlaybackScene3D({ points, index }) {
  const mountRef = useRef(null);
  const idxRef = useRef(index);
  idxRef.current = index;
  const ptsRef = useRef(points);
  ptsRef.current = points;

  useEffect(() => {
    const mount = mountRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05080c);
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200000000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(mount.clientWidth || 1, mount.clientHeight || 1);
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";

    scene.add(new THREE.Mesh(new THREE.SphereGeometry(R, 48, 48), new THREE.MeshStandardMaterial({ color: 0x2f7e8c, roughness: 0.85 })));
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(R + KERBIN.atmHeight, 32, 32), new THREE.MeshBasicMaterial({ color: 0x6fb6d6, transparent: true, opacity: 0.06, side: THREE.BackSide, depthWrite: false })));

    const sg = new THREE.BufferGeometry();
    const sp = new Float32Array(1500 * 3);
    for (let i = 0; i < 1500; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(800000);
      sp[i * 3] = v.x; sp[i * 3 + 1] = v.y; sp[i * 3 + 2] = v.z;
    }
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdff0ff, size: 800, sizeAttenuation: true, transparent: true, opacity: 0.8 })));
    scene.add(new THREE.HemisphereLight(0x9fc4d6, 0x121a20, 0.6));
    scene.add(new THREE.AmbientLight(0x2a3842, 0.4));
    const sun = new THREE.DirectionalLight(0xfff2dc, 1.1);
    sun.position.set(1, 0.6, 0.5);
    scene.add(sun);

    const lineGeo = new THREE.BufferGeometry();
    const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x8fe36b, transparent: true, opacity: 0.8 }));
    scene.add(line);
    const marker = new THREE.Mesh(
      new THREE.ConeGeometry(8000, 22000, 14),
      new THREE.MeshStandardMaterial({ color: 0x8fe36b, emissive: 0x8fe36b, emissiveIntensity: 0.35 }),
    );
    scene.add(marker);

    const orbit = { radius: 280000, theta: 0, phi: 1.2, target: new THREE.Vector3(0, R, 0) };
    const updateCam = () => {
      camera.position.set(
        orbit.target.x + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta),
        orbit.target.y + orbit.radius * Math.cos(orbit.phi),
        orbit.target.z + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
      );
      camera.lookAt(orbit.target);
    };
    updateCam();

    let down = null, dragging = null;
    const onDown = (e) => { down = { x: e.clientX, y: e.clientY }; if (e.button === 2 || e.button === 1) dragging = "orbit"; else if (e.button === 0 && e.shiftKey) dragging = "pan"; };
    const onMove = (e) => {
      if (!down || !dragging) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      down = { x: e.clientX, y: e.clientY };
      if (dragging === "orbit") { orbit.theta -= dx * 0.01; orbit.phi = Math.min(1.45, Math.max(0.15, orbit.phi - dy * 0.01)); }
      else { orbit.target.x -= dx * orbit.radius * 0.001; orbit.target.y += dy * orbit.radius * 0.001; }
      updateCam();
    };
    const onUp = () => { down = null; dragging = null; };
    const onWheel = (e) => { e.preventDefault(); orbit.radius = Math.min(8000000, Math.max(20000, orbit.radius * (1 + e.deltaY * 0.001))); updateCam(); };
    const el = renderer.domElement;
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("contextmenu", (e) => e.preventDefault());

    const ro = new ResizeObserver(() => {
      const w = mount.clientWidth || 1, h = mount.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    });
    ro.observe(mount);

    let raf = 0;
    const loop = () => {
      const pts = ptsRef.current;
      if (pts && pts.length) {
        const arr = new Float32Array(pts.length * 3);
        for (let i = 0; i < pts.length; i++) { arr[i * 3] = pts[i][0]; arr[i * 3 + 1] = pts[i][1]; arr[i * 3 + 2] = pts[i][2]; }
        lineGeo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
        const i = Math.min(Math.floor(idxRef.current), pts.length - 1);
        const p = new THREE.Vector3(pts[i][0], pts[i][1], pts[i][2]);
        marker.position.copy(p);
        marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
        orbit.target.lerp(p, 0.06);
        updateCam();
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("wheel", onWheel);
      renderer.dispose();
      if (el.parentNode === mount) mount.removeChild(el);
    };
  }, []);

  return <div ref={mountRef} className="absolute inset-0 h-full w-full" />;
}
