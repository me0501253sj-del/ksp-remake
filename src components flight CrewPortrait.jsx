import { useEffect, useRef } from "react";
import * as THREE from "three";
import { buildKerbalKSP, setKerbalExpression, setKerbalBlink } from "@/lib/kerbal3d";

// Bottom-right HUD crew portrait: a lit, live 3D Kerbal head whose
// expression reacts to G-forces and explosions during flight.
export default function CrewPortrait({ g = 0, danger = false, name = "Jebediah Kerman" }) {
  const mountRef = useRef(null);
  const propsRef = useRef({ g, danger });
  propsRef.current = { g, danger };

  useEffect(() => {
    const mount = mountRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a1215);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
    camera.position.set(0, 0.95, 2.7);
    camera.lookAt(0, 0.9, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(mount.clientWidth || 120, mount.clientHeight || 110);
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";

    scene.add(new THREE.HemisphereLight(0x9fc4d6, 0x101820, 0.6));
    const key = new THREE.DirectionalLight(0xfff0dc, 1.1);
    key.position.set(1.2, 2, 2);
    scene.add(key);
    const rim = new THREE.PointLight(0x8fe36b, 0.7, 10);
    rim.position.set(-1.2, 1.2, -1);
    scene.add(rim);

    const k = buildKerbalKSP("pilot", { hair: "tuft" });
    scene.add(k);

    let raf = 0;
    let last = 0;
    let expr = "grin";
    let blinkT = 2;
    let blinkDur = 0;
    const loop = (time) => {
      const dt = last ? (time - last) / 1000 : 0;
      last = time;
      blinkT -= dt;
      if (blinkT <= 0) {
        blinkT = 2.4 + Math.random() * 3.6;
        blinkDur = 0.14;
      }
      if (blinkDur > 0) {
        blinkDur -= dt;
        setKerbalBlink(k, 0.08);
      } else {
        setKerbalBlink(k, 1);
      }
      const { g, danger } = propsRef.current;
      const ud = k.userData;
      ud.head.rotation.x = Math.sin(time * 0.0015) * 0.05 - Math.min(g * 0.05, 0.28);
      ud.head.rotation.y = Math.sin(time * 0.001) * 0.14;
      const next = danger ? "scream" : g > 2.2 ? "wow" : "grin";
      if (next !== expr) { expr = next; setKerbalExpression(k, expr); }
      k.position.y = Math.sin(time * 0.002) * 0.01;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onResize = () => {
      camera.aspect = (mount.clientWidth || 120) / (mount.clientHeight || 110);
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth || 120, mount.clientHeight || 110);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="absolute bottom-20 right-4 z-20 w-[120px] overflow-hidden rounded-sm border border-[#2c3d38] bg-[#0a1215] shadow-xl">
      <div ref={mountRef} className="h-[110px] w-full" />
      <div className="border-t border-[#24322f] px-2 py-1">
        <p className="truncate font-mono text-[8px] uppercase tracking-[0.14em] text-[#a7f08a]">{name}</p>
      </div>
    </div>
  );
}
