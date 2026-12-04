import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Flame, ChevronUp, Gauge, RotateCcw, Rocket, Clock, BookOpen, Camera, Trophy, XCircle, User, Video, Compass, ArrowLeftRight, Plane, Undo2, Zap, Crosshair } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { KERBIN, CELESTIAL_BODIES, biomeAt } from "@/lib/orbital";
import { apsides3D } from "@/lib/orbit3d";
import { G0, PARTS_BY_ID } from "@/lib/parts";
import { formatMass } from "@/lib/engineering";
import { monopropCapacity, bellyClearance, serializeSim, deserializeSim } from "@/lib/flightHelpers";
import { propagateKepler } from "@/lib/kepler3d";
import { stepEva } from "@/lib/evaPhysics";
import { useFlightKeys } from "@/hooks/useFlightKeys";
import { loadCareer, vehicleComplexity, vehicleCost, crewSeats, recordMission, formatFunds, scienceParts, recordScienceExperiment } from "@/lib/career";
import { saveRecording } from "@/lib/recordings";
import { saveFlight, takeResume, formatMET } from "@/lib/missionSaves";
import ThermalGauge from "./ThermalGauge";
import StageStatusLights from "./StageStatusLights";
import FuelMonitor from "./FuelMonitor";
import FlightScene3D from "./FlightScene3D";
import FlightManual from "./FlightManual";
import FlightHints from "./FlightHints";
import CrewPortrait from "./CrewPortrait";
import EvaRadialMenu from "./EvaRadialMenu";
import CommNetPanel from "./CommNetPanel";
import SignalWarning from "./SignalWarning";
import RcsControls from "./RcsControls";
import Navball from "./Navball";
import SasModes from "./SasModes";
import FlightGauges from "./FlightGauges";
import ResourceTransferPanel from "./ResourceTransferPanel";
import FlightActions from "./FlightActions";
import MissionResult from "./MissionResult";
import { commsState, loadRelay, saveRelay } from "@/lib/comms";
import { launchAzimuth, loadSettings as loadLaunchProfile } from "@/lib/planner";
import { startCountdown, cancelCountdown, advanceCountdown, createCalloutTracker } from "@/lib/launchSequence";
import { initVoices, speak as speakCallout } from "@/lib/launchAudio";
import LaunchCountdown from "./LaunchCountdown";
import MissionCallouts from "./MissionCallouts";

const R = KERBIN.radius;
const MU = KERBIN.mu;
const BODIES = CELESTIAL_BODIES.map((b, i) => ({
  idx: i,
  name: b.name,
  radius: b.radius,
  mu: b.mu,
  hasAtm: !!b.atmHeight,
  atmHeight: b.atmHeight || 0,
  pos: new THREE.Vector3(...b.pos),
}));
const CAM_MODES = ["chase", "free", "locked", "iva"];
const CAM_LABELS = { chase: "Chase", free: "Free Orbit", locked: "Locked", iva: "IVA Cockpit" };
// Time-warp levels: 1×–4× are physics warp (stable in atmosphere); ≥5× is
// on-rails Keplerian propagation, only allowed in vacuum while not thrusting.
const WARP_LEVELS = [1, 2, 4, 5, 10, 50, 100, 1000, 10000, 100000];
const QUICKSAVE_KEY = "ksp_quicksave";

function Readout({ label, value, unit, accent }) {
  return (
    <div className="min-w-[88px] border-l border-[#2c3d38] pl-2.5 first:border-0 first:pl-0">
      <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76]">{label}</p>
      <p className={`font-heading text-[17px] font-semibold leading-tight tabular-nums ${accent ? "text-[#8fe36b]" : "text-[#e7f1ec]"}`}>
        {value}
        <span className="ml-1 text-[9px] font-normal text-[#6b8280]">{unit}</span>
      </p>
    </div>
  );
}

export default function FlightSim({ craft, analysis }) {
  const sim = useRef(null);
  const craftRef = useRef(craft);
  const analysisRef = useRef(analysis);
  craftRef.current = craft;
  analysisRef.current = analysis;
  const input = useRef({ pitch: 0, yaw: 0, roll: 0 });
  const igniteRef = useRef(null);
  const evaInput = useRef({ fwd: 0, strafe: 0, up: 0, down: 0 });
  const rcsInput = useRef({ fwd: 0, back: 0, up: 0, down: 0, left: 0, right: 0 });
  const lockRef = useRef(false);
  const relayRef = useRef(false);
  const touchdownToastedRef = useRef(false);
  const quicksaveRef = useRef(null);
  const calloutRef = useRef(null);
  if (!calloutRef.current) calloutRef.current = createCalloutTracker();
  const [cdT, setCdT] = useState(null);
  const cdTRef = useRef(null);
  cdTRef.current = cdT;
  const [callout, setCallout] = useState(null);
  const [radioOn, setRadioOn] = useState(true);
  const radioOnRef = useRef(true);
  radioOnRef.current = radioOn;

  const [hud, setHud] = useState({ h: 0, v: 0, vspeed: 0, t: 0, stage: 0, throttle: 1, status: "prelaunch", mass: 0, twr: 0, fuelPct: 0, fuelMass: 0, fuelCap: 0, fuelRate: 0, totalFuel: 0, totalCap: 0, thrustOn: false, pitch: 0, thermal: { active: false }, body: "Kerbin", biome: "Grasslands", apText: "—", peText: "—", peDanger: false, evaActive: false, evaSurface: false, evaFuel: 0,       comms: null, mono: 0, monoMax: 0, gearDown: false, brakes: false, jet: false, jetFuel: 0, jetSpool: 0, ablator: 0, ablatorMax: 0, gforce: 0 });
  const [sepPulse, setSepPulse] = useState(false);
  const sepTimerRef = useRef(null);
  const [camMode, setCamMode] = useState("chase");
  const [timeScale, setTimeScale] = useState(1);
  const [manualOpen, setManualOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [relay, setRelay] = useState(false);
  const [rcsActive, setRcsActive] = useState({ fwd: false, back: false, up: false, down: false, left: false, right: false });
  const [career, setCareer] = useState({ mode: "sandbox", funds: 25000, reputation: 50 });
  const [profile, setProfile] = useState(null);
  const [result, setResult] = useState(null);
  const [apMode, setApMode] = useState("off");
  const [showVectors, setShowVectors] = useState(false);
  const [altMode, setAltMode] = useState("asl");
  const [rcsOn, setRcsOn] = useState(false);
  const [visor, setVisor] = useState(false);
  const apRef = useRef("off");
  const apHoldRef = useRef(null);
  apRef.current = apMode;
  relayRef.current = relay;
  const navigate = useNavigate();

  useEffect(() => {
    setCareer(loadCareer());
    const storedRelay = loadRelay().deployed;
    setRelay(storedRelay);
    relayRef.current = storedRelay;
    setProfile(loadLaunchProfile());
    try { quicksaveRef.current = JSON.parse(localStorage.getItem(QUICKSAVE_KEY) || "null"); } catch { quicksaveRef.current = null; }
    return () => clearTimeout(sepTimerRef.current);
  }, []);

  // T-10 launch countdown driver — advances the sequencer and fires the
  // main-engine-start (T-3) and liftoff (T-0) events. Spacebar still works.
  useEffect(() => {
    initVoices();
    const id = setInterval(() => {
      const s = sim.current;
      if (!s || !s.launch) return;
      if (s.launch.countdown) {
        const ev = advanceCountdown(s.launch, 0.1);
        setCdT(Math.max(0, Math.ceil(s.launch.countdownT)));
        for (const e of ev) {
          if (e.kind === "mes") {
            setThrottle(1);
            s.launch.crewArmRetracted = true;
            s.launch.mes = true;
          } else if (e.kind === "liftoff") {
            if (igniteRef.current) igniteRef.current();
            s.launch.armsRetracted = true;
            s.launch.cryo = false;
          }
        }
      } else if (cdTRef.current != null) {
        setCdT(null);
      }
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleRelay = useCallback(() => {
    setRelay((r) => {
      const next = !r;
      relayRef.current = next;
      saveRelay({ deployed: next });
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    const sph = craftRef.current.mode === "sph";
    const sym = Math.max(1, craftRef.current.symmetry || 1);
    const totalLF =
      (craftRef.current.stack || []).reduce((s, it) => s + (PARTS_BY_ID[it.partId]?.resources?.LiquidFuel || 0), 0) +
      (craftRef.current.radial || []).reduce((s, it) => s + (PARTS_BY_ID[it.partId]?.resources?.LiquidFuel || 0) * sym, 0);
    const belly = sph ? bellyClearance(craftRef.current) : 0.15;
    // bottomOffset = distance from the centre of mass down to the lowest engine
    // bell / landing leg. The flight scene measures it precisely from the built
    // mesh and writes it back to the sim; here we seed it from the stack length
    // so the prelaunch vessel already rests its lowest point on the pad deck.
    const bottomOffset = sph ? belly : (analysisRef.current?.length || 1) / 2;
    sim.current = {
      pos: new THREE.Vector3(0, R + (sph ? belly : bottomOffset + 0.1), sph ? 140 : 0),
      vel: new THREE.Vector3(0, 0, 0),
      quat: sph ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2) : new THREE.Quaternion(),
      t: 0,
      stage: 0,
      throttle: sph ? 0 : 1,
      fuelUsed: 0,
      dropped: 0,
      fuels: analysisRef.current.rows.map((r) => r.fuelMass),
      mono: monopropCapacity(craftRef.current),
      monoMax: monopropCapacity(craftRef.current),
      ablator: (craftRef.current.stack || []).reduce((s, it) => s + (PARTS_BY_ID[it.partId]?.resources?.Ablator || 0), 0),
      ablatorMax: (craftRef.current.stack || []).reduce((s, it) => s + (PARTS_BY_ID[it.partId]?.resources?.Ablator || 0), 0),
      status: "prelaunch",
      maxAlt: 0,
      maxV: 0,
      last: 0,
      partTemps: [],
      impactSpeed: 0,
      landed: false,
      eva: null,
      recorder: [],
      recAccum: 0,
      flags: [],
      horizontal: sph,
      gearDown: sph,
      belly,
      bottomOffset,
      brakes: false,
      jetFuel: totalLF,
      jetSpool: 0,
      onGround: sph,
      angVel: new THREE.Vector3(),
      rcsOn: false,
      launch: { countdown: false, countdownT: 0, phase: "idle", armsRetracted: false, crewArmRetracted: false, cryo: true, mes: false },
    };
    calloutRef.current = createCalloutTracker();
    setCdT(null);
    touchdownToastedRef.current = false;
  }, []);

  useEffect(() => {
    reset();
  }, [reset, analysis]);

  // Resume a saved mission queued from the Tracking Station before navigating
  useEffect(() => {
    const pending = takeResume();
    const s = sim.current;
    if (!pending || !s) return;
    deserializeSim(s, pending);
    touchdownToastedRef.current = false;
    setResult(null);
    toast.success("Flight resumed");
  }, []);

  const setThrottle = useCallback((v) => {
    if (sim.current) sim.current.throttle = Math.min(1, Math.max(0, v));
  }, []);

  const nextStage = useCallback(() => {
    const s = sim.current;
    if (!s) return;
    const rows = analysisRef.current.rows;
    if (s.stage + 1 >= rows.length) return;
    const target = rows[s.stage + 1]?.massStart || 0;
    s.dropped = Math.max(0, analysisRef.current.wetMass - s.fuelUsed - target);
    s.stage += 1;
    setSepPulse(true);
    clearTimeout(sepTimerRef.current);
    sepTimerRef.current = setTimeout(() => setSepPulse(false), 2800);
  }, []);

  const cycleCam = useCallback(() => {
    setCamMode((m) => CAM_MODES[(CAM_MODES.indexOf(m) + 1) % CAM_MODES.length]);
  }, []);

  const toggleTime = useCallback(() => {
    setTimeScale((t) => (t === 1 ? 0.25 : 1));
  }, []);

  // `,` / `.` cycle time warp. Physics warp (≤4×) is always allowed; on-rails
  // levels (≥5×) are gated to vacuum + not thrusting + not on the ground so a
  // craft in atmosphere or mid-burn can't be blown off its trajectory.
  const cycleWarp = useCallback((dir) => {
    setTimeScale((cur) => {
      const idx = WARP_LEVELS.indexOf(cur);
      let next = idx < 0 ? 0 : idx + dir;
      next = Math.max(0, Math.min(WARP_LEVELS.length - 1, next));
      const s = sim.current;
      if (s) {
        let nb = BODIES[0], nd = Infinity;
        for (const b of BODIES) { const d = s.pos.distanceTo(b.pos); if (d < nd) { nd = d; nb = b; } }
        const alt = nd - nb.radius;
        const inSpace = alt > Math.max(nb.atmHeight, 5000) && !s.onGround && !(s.throttle > 0.02 && (s.fuels || []).some((f) => f > 0)) && !s.horizontal;
        if (!inSpace) next = Math.min(next, 2); // index 2 = 4× physics warp
      }
      return WARP_LEVELS[next];
    });
  }, []);

  const quicksave = useCallback(() => {
    const s = sim.current;
    if (!s || s.status !== "flight") { toast.error("Quicksave is only available during flight"); return; }
    try {
      quicksaveRef.current = serializeSim(s);
      localStorage.setItem(QUICKSAVE_KEY, JSON.stringify(quicksaveRef.current));
      toast.success("Quicksaving…");
    } catch { toast.error("Quicksave failed"); }
  }, []);

  const quickload = useCallback(() => {
    const s = sim.current;
    if (!s) return;
    let data = quicksaveRef.current;
    if (!data) {
      try { data = JSON.parse(localStorage.getItem(QUICKSAVE_KEY) || "null"); } catch { data = null; }
    }
    if (!data) { toast.error("No quicksave to load"); return; }
    deserializeSim(s, data);
    touchdownToastedRef.current = false;
    setResult(null);
    toast.success("Quickloaded");
  }, []);

  // Named mission save — writes the craft part tree plus the full simulation
  // snapshot (position, velocity, fuel per stage, MET, flags, EVA) so the
  // flight can be resumed later from the Tracking Station.
  const saveMission = useCallback(() => {
    const s = sim.current;
    if (!s || s.status === "ended") { toast.error("Fly the vessel before saving"); return; }
    try {
      saveFlight({
        name: `${craftRef.current?.name || "Flight"} · ${formatMET(s.t)}`,
        craft: craftRef.current,
        sim: serializeSim(s),
      });
      toast.success("Flight saved — resume it from the Tracking Station");
    } catch {
      toast.error("Save failed");
    }
  }, []);

  const startLaunchCountdown = useCallback(() => {
    const s = sim.current;
    if (!s || !s.launch || s.status !== "prelaunch") return;
    startCountdown(s.launch);
    setCdT(10);
  }, []);

  // physics step (called every frame by the 3D scene)
  const step = useCallback((dt, warp = 1) => {
    const s = sim.current;
    if (!s) return;
    if (dt <= 0) return;
    s.mdot = 0;
    const realDt = warp > 0 ? dt / warp : dt;

    // EVA Kerbal physics — runs independently of the vessel's flight status.
    // EVA always advances at real time so jetpack handling stays the same at
    // any time-warp level.
    if (s.eva && s.eva.active) stepEva(s, realDt, evaInput.current, BODIES);

    if (s.status !== "flight") return;

    // ---- On-rails time warp (≥5× in vacuum, not thrusting) ----------------
    // Advance the whole orbit in one Keplerian step around the dominant body,
    // which stays stable at any warp factor where per-frame physics would
    // diverge. EVA, atmospheric flight, and engine burns stay on physics.
    if (warp > 4 && !s.horizontal && !s.onGround) {
      let nb = BODIES[0], nd = Infinity;
      for (const b of BODIES) { const d = s.pos.distanceTo(b.pos); if (d < nd) { nd = d; nb = b; } }
      const alt = nd - nb.radius;
      const burning = s.throttle > 0.02 && (s.fuels || []).some((f) => f > 0);
      if (alt > Math.max(nb.atmHeight, 5000) && !burning) {
        const rel = s.pos.clone().sub(nb.pos);
        const relv = s.vel.clone();
        if (propagateKepler(rel, relv, nb.mu, dt) && rel.length() > nb.radius + Math.max(nb.atmHeight, 5000)) {
          s.pos.copy(nb.pos).add(rel);
          s.vel.copy(relv);
          s.t += dt;
          s.bodyIdx = nb.idx;
          s.maxAlt = Math.max(s.maxAlt, alt);
          s.maxV = Math.max(s.maxV, s.vel.length());
          return;
        }
      }
    }

    // Physics warp (≤4×): cap the per-frame dt so the integrator stays stable
    // even if a high warp was requested while still in atmosphere.
    dt = Math.min(dt, 4 * realDt);

    // probe control is disabled with no signal (or during plasma blackout)
    const locked = lockRef.current;

    // ---- Horizontal (SPH) flight: jets, wings, landing gear, rover wheels ----
    if (s.horizontal) {
      const craft = craftRef.current;
      const analysis = analysisRef.current;
      const inp = input.current;
      s.ctrlPitch = inp.pitch;
      s.ctrlRoll = inp.roll;
      s.ctrlYaw = inp.yaw;
      const sym = Math.max(1, craft.symmetry || 1);
      const stackParts = (craft.stack || []).map((p) => PARTS_BY_ID[p.partId]).filter(Boolean);
      const hasIntake = stackParts.some((p) => p.isIntake);
      const hasWheels = (craft.radial || []).some((r) => PARTS_BY_ID[r.partId]?.isWheel);
      const jetParts = (analysis.engines || []).filter((e) => e.part.isJet).map((e) => e.part);

      let body = BODIES[0], nearestD = Infinity;
      const aGrav = new THREE.Vector3();
      for (const b of BODIES) {
        const d = b.pos.clone().sub(s.pos);
        const dist = d.length();
        if (dist < nearestD) { nearestD = dist; body = b; }
        if (dist > 1) aGrav.add(d.multiplyScalar(b.mu / (dist * dist * dist)));
      }
      s.bodyIdx = body.idx;
      const alt = nearestD - body.radius;
      const radial = s.pos.clone().sub(body.pos).normalize();
      const rho = body.hasAtm ? 1.225 * Math.exp(-Math.max(alt, 0) / 5600) : 0;
      const mass = Math.max(analysis.wetMass - s.fuelUsed - s.dropped, 0.05);

      const forward = new THREE.Vector3(0, 1, 0).applyQuaternion(s.quat).normalize();
      const top = new THREE.Vector3(0, 0, 1).applyQuaternion(s.quat).normalize();
      const speed = s.vel.length();
      const gearH = s.belly || 0.6;
      const onGround = s.onGround || nearestD <= body.radius + gearH + 0.1;
      const roverMode = onGround && hasWheels && !jetParts.length;

      // attitude (airborne plane): W/S pitch, Q/E roll, A/D yaw
      if (!locked && !roverMode) {
        s.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), inp.pitch * 1.1 * dt));
        s.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), inp.roll * 1.1 * dt));
        s.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), inp.yaw * 0.8 * dt));
        s.quat.normalize();
      }

      // jet thrust: spool over ~2 s, flame out above 25 km or with no intake
      const wantJet = s.throttle > 0.02 && s.jetFuel > 0 && hasIntake && alt < 25000;
      const targetSpool = wantJet ? Math.min(1, s.throttle) : 0;
      const spoolTC = jetParts[0]?.spoolTime || 2;
      s.jetSpool += (targetSpool - s.jetSpool) * (1 - Math.exp(-dt / spoolTC));
      s.jetSpool = Math.max(0, Math.min(1, s.jetSpool));
      const airF = Math.min(1, rho / 1.225);
      let thrustForce = 0;
      if (s.jetSpool > 0.001 && jetParts.length) {
        thrustForce = jetParts.reduce((sum, p) => sum + (p.maxThrustASL || 0), 0) * s.jetSpool * airF;
        const isp = jetParts[0]?.ispASL || 8000;
        const burn = Math.min((thrustForce / (isp * G0)) * dt, s.jetFuel);
        s.jetFuel -= burn;
        s.fuelUsed += burn;
        s.mdot = burn / dt;
      }
      s.thrustOn = thrustForce > 0.01;
      const aThrust = forward.clone().multiplyScalar(thrustForce / mass);

      // aerodynamic lift from wings/control surfaces (∝ ½ρv² · lift · AoA)
      let totalLift = 0;
      (craft.stack || []).forEach((it) => { totalLift += PARTS_BY_ID[it.partId]?.lift || 0; });
      (craft.radial || []).forEach((it) => { totalLift += (PARTS_BY_ID[it.partId]?.lift || 0) * sym; });
      const vDir = speed > 1 ? s.vel.clone().normalize() : forward.clone();
      const aoa = Math.max(0, forward.dot(vDir));
      const liftMag = 0.5 * rho * speed * speed * totalLift * 0.0015 * (0.6 + 0.8 * aoa);
      const aLift = top.clone().multiplyScalar(liftMag / mass);

      // drag
      const rad = Math.max(...(craft.stack || []).map((p) => PARTS_BY_ID[p.partId]?.radius || 0.6), 0.6);
      const area = Math.PI * rad * rad;
      const dragMag = 0.5 * rho * speed * speed * 0.4 * area * 0.01;
      const aDrag = speed > 0.1 ? s.vel.clone().normalize().multiplyScalar(-dragMag / mass) : new THREE.Vector3();

      // rover wheel drive + steering (ground mode, no jets)
      let aDrive = new THREE.Vector3();
      if (roverMode) {
        const drive = (inp.pitch > 0 ? 1 : inp.pitch < 0 ? -1 : 0);
        const fFlat = forward.clone(); fFlat.y = 0; fFlat.normalize();
        aDrive = fFlat.multiplyScalar((drive * 6) / mass);
        if (!locked && inp.yaw) {
          s.quat.multiply(new THREE.Quaternion().setFromAxisAngle(top, inp.yaw * 1.6 * dt));
          s.quat.normalize();
        }
      }

      const a = aGrav.clone().add(aThrust).add(aLift).add(aDrag).add(aDrive);
      const prevVel = s.vel.clone();
      s.vel.add(a.multiplyScalar(dt));
      s.pos.add(s.vel.clone().multiplyScalar(dt));
      s.t += dt;
      s.maxAlt = Math.max(s.maxAlt, alt);
      s.maxV = Math.max(s.maxV, speed);
      s.aThrust = aThrust.clone();
      s.aDrag = aDrag.clone();
      s.aLift = aLift.clone();
      s.gForce = s.vel.clone().sub(prevVel).length() / (Math.max(dt, 1e-4) * 9.81);

      // ground support on gear, rolling friction + brakes; gentle touchdown
      const wasGround = s.onGround;
      const groundR = body.radius + (s.gearDown ? gearH : 0.05);
      const curR = s.pos.clone().sub(body.pos).length();
      if (curR <= groundR + 0.05) {
        const ur = s.pos.clone().sub(body.pos).normalize();
        s.pos.copy(body.pos.clone().add(ur.clone().multiplyScalar(groundR)));
        const vRad = s.vel.dot(ur);
        if (vRad < 0) {
          if (!s.gearDown && Math.abs(vRad) > 12) {
            s.impactSpeed = Math.abs(vRad);
            s.landed = false;
            s.status = "ended";
            return;
          }
          s.vel.add(ur.clone().multiplyScalar(-vRad));
        }
        s.onGround = true;
        if (!wasGround && s.gearDown) s.touchedDown = true;
        // wheel friction — brakes grip hard, free roll coasts to a stop
        const roll = s.brakes ? 5.0 : 0.45;
        const horiz = s.vel.clone().sub(ur.clone().multiplyScalar(s.vel.dot(ur)));
        if (horiz.length() > 0.001) {
          const decel = Math.min(horiz.length(), roll * dt);
          s.vel.sub(horiz.normalize().multiplyScalar(decel));
        }
      } else {
        s.onGround = false;
      }

      if (onGround) {
        const hSpeed = s.vel.clone().sub(radial.clone().multiplyScalar(s.vel.dot(radial))).length();
        s.wheelSpin = (s.wheelSpin || 0) + (hSpeed / 0.35) * dt;
      }

      s.recAccum = (s.recAccum || 0) + dt;
      if (s.recAccum > 0.5) { s.recAccum = 0; s.recorder.push([s.pos.x, s.pos.y, s.pos.z]); if (s.recorder.length > 800) s.recorder.shift(); }
      return;
    }

    // attitude control — angular momentum with rotational inertia + SAS damping
    const inp = input.current;
    const ap = apRef.current;
    s.ctrlPitch = inp.pitch;
    s.ctrlRoll = inp.roll;
    s.ctrlYaw = inp.yaw;
    const rcs = rcsInput.current;
    const rcsMag = Math.abs(rcs.fwd - rcs.back) + Math.abs(rcs.up - rcs.down) + Math.abs(rcs.left - rcs.right);
    s.rcsActive = !!(s.rcsOn && rcsMag > 0 && s.mono > 0);
    if (!s.angVel) s.angVel = new THREE.Vector3();
    const Ltot = analysisRef.current.length || 4;
    const attMass = Math.max(analysisRef.current.wetMass - s.fuelUsed - s.dropped, 0.05);
    const inertia = attMass * Ltot * 0.01 + 0.4;
    const resp = 3.2 / inertia;
    const maxRate = 1.7 / Math.sqrt(inertia);
    const sas = ap !== "off" && !locked;
    const av = s.angVel;
    const des = locked ? new THREE.Vector3() : (sas ? new THREE.Vector3() : new THREE.Vector3(inp.pitch, inp.roll, inp.yaw).multiplyScalar(maxRate));
    const k = locked ? resp : (sas ? resp * 1.8 : (inp.pitch || inp.yaw || inp.roll ? resp : resp * 0.22));
    av.x += (des.x - av.x) * (1 - Math.exp(-k * dt));
    av.y += (des.y - av.y) * (1 - Math.exp(-k * dt));
    av.z += (des.z - av.z) * (1 - Math.exp(-k * dt));
    s.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), av.x * dt));
    s.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), av.y * dt));
    s.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), av.z * dt));
    s.quat.normalize();
    if (sas) {
      let targetDir = null;
      // resolve the nearest body + local frame from the live sim state (the
      // pos/body/radial aliases below are declared later, so use s directly)
      let nb = BODIES[0], nd = Infinity;
      for (const b of BODIES) { const d = s.pos.distanceTo(b.pos); if (d < nd) { nd = d; nb = b; } }
      const rad = s.pos.clone().sub(nb.pos).normalize();
      const relPos = s.pos.clone().sub(nb.pos);
      const h = new THREE.Vector3().crossVectors(relPos, s.vel);
      if (ap === "prograde" && s.vel.length() > 2) targetDir = s.vel.clone().normalize();
      else if (ap === "retrograde" && s.vel.length() > 2) targetDir = s.vel.clone().multiplyScalar(-1).normalize();
      else if (ap === "normal" && h.lengthSq() > 1e-4) targetDir = h.clone().normalize();
      else if (ap === "antinormal" && h.lengthSq() > 1e-4) targetDir = h.clone().multiplyScalar(-1).normalize();
      else if (ap === "radialIn") targetDir = rad.clone().multiplyScalar(-1);
      else if (ap === "radialOut") targetDir = rad.clone();
      if (targetDir) {
        const tq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), targetDir);
        s.quat.slerp(tq, 1 - Math.exp(-1.8 * dt));
        s.quat.normalize();
      } else if (ap === "hold") {
        if (!apHoldRef.current) apHoldRef.current = s.quat.clone();
        s.quat.slerp(apHoldRef.current, 1 - Math.exp(-2.2 * dt));
        s.quat.normalize();
      }
      // "stability" / "maneuver"(no node) → just damp angular velocity (handled above)
    } else {
      apHoldRef.current = null;
    }

    // RCS translation (gated by R): H/N fore-aft, I/K up-down, J/L lateral
    if (!locked && s.rcsOn && rcsMag > 0 && s.mono > 0) {
      const fore = new THREE.Vector3(0, 1, 0).applyQuaternion(s.quat);
      const upAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(s.quat);
      const rightAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(s.quat);
      const acc = 0.35;
      s.vel.addScaledVector(fore, (rcs.fwd - rcs.back) * acc * dt);
      s.vel.addScaledVector(upAxis, (rcs.up - rcs.down) * acc * dt);
      s.vel.addScaledVector(rightAxis, (rcs.left - rcs.right) * acc * dt);
      s.mono = Math.max(0, s.mono - 0.6 * rcsMag * dt);
    }

    const pos = s.pos;
    const vel = s.vel;
    // N-body gravity: sum acceleration from every body, track the nearest.
    let nearest = BODIES[0], nearestD = Infinity;
    const aGrav = new THREE.Vector3();
    for (const b of BODIES) {
      const d = b.pos.clone().sub(pos);
      const dist = d.length();
      if (dist < nearestD) { nearestD = dist; nearest = b; }
      if (dist > 1) aGrav.add(d.multiplyScalar(b.mu / (dist * dist * dist)));
    }
    s.bodyIdx = nearest.idx;
    const body = nearest;
    const r = nearestD;
    const alt = r - body.radius;
    const radial = pos.clone().sub(body.pos).normalize();
    const rho = body.hasAtm ? 1.225 * Math.exp(-Math.max(alt, 0) / 5600) : 0;
    const mass = Math.max(analysisRef.current.wetMass - s.fuelUsed - s.dropped, 0.05);
    const rows = analysisRef.current.rows;

    let burnIdx = -1;
    for (let i = Math.min(s.stage, rows.length - 1); i >= 0; i--) {
      if (rows[i].thrustVac > 0) { burnIdx = i; break; }
    }
    const row = burnIdx >= 0 ? rows[burnIdx] : null;
    const fuel = burnIdx >= 0 ? s.fuels[burnIdx] || 0 : 0;
    const nose = new THREE.Vector3(0, 1, 0).applyQuaternion(s.quat).normalize();

    let thrust = 0;
    let mdot = 0;
    if (row && fuel > 0.0001) {
      const pRatio = body.hasAtm ? Math.exp(-Math.max(alt, 0) / 5600) : 0;
      const thrustAtP = row.thrustVac + (row.thrustSL - row.thrustVac) * pRatio;
      thrust = thrustAtP * s.throttle;
      const ispNow = row.thrustVac > 0 ? row.ispVac * (thrustAtP / row.thrustVac) : 0;
      if (ispNow > 0) mdot = thrust / (ispNow * G0);
    }
    s.thrustOn = thrust > 0.01;
    // Engine thrust applies along the rocket's local rotated up vector:
    // rocketQuaternion * Vector3(0, thrust, 0), so pitching/yawing tilts the
    // actual velocity vector and orbital trajectory in that direction.
    const aThrust = new THREE.Vector3(0, thrust, 0).applyQuaternion(s.quat).multiplyScalar(1 / mass);

    const speed = vel.length();
    const hasNose = craftRef.current.stack.some((p) => PARTS_BY_ID[p.partId]?.shape === "nose");
    const cd = hasNose ? 0.24 : 0.62;
    const rad = Math.max(...craftRef.current.stack.map((p) => PARTS_BY_ID[p.partId]?.radius || 0.6), 0.6);
    const area = Math.PI * rad * rad;
    const dragMag = 0.5 * rho * speed * speed * cd * area * 0.001;
    const velDir = speed > 0.001 ? vel.clone().multiplyScalar(1 / speed) : nose.clone();
    const aDrag = velDir.clone().multiplyScalar(-dragMag / mass);

    const a = aGrav.add(aThrust).add(aDrag);
    const prevVel = vel.clone();
    vel.add(a.multiplyScalar(dt));
    pos.add(vel.clone().multiplyScalar(dt));
    s.t += dt;
    // expose force/acceleration vectors for the F12 flight-vector overlay + G-force
    s.aThrust = aThrust.clone();
    s.aDrag = aDrag.clone();
    s.aLift = new THREE.Vector3();
    s.gForce = vel.clone().sub(prevVel).length() / (Math.max(dt, 1e-4) * 9.81);

    const burned = Math.min(mdot * dt, fuel);
    if (burnIdx >= 0) s.fuels[burnIdx] = Math.max(fuel - burned, 0);
    s.fuelUsed += burned;
    s.mdot = fuel > 0.0001 ? mdot : 0;
    s.maxAlt = Math.max(s.maxAlt, alt);
    s.maxV = Math.max(s.maxV, speed);
    s.recAccum = (s.recAccum || 0) + dt;
    if (s.recAccum > 0.5) {
      s.recAccum = 0;
      s.recorder.push([pos.x, pos.y, pos.z]);
      if (s.recorder.length > 800) s.recorder.shift();
    }

    // thermal (atmospheric heating only — moons have no atmosphere)
    const stackP = craftRef.current.stack.map((p) => PARTS_BY_ID[p.partId]).filter(Boolean);
    if (stackP.length && body.hasAtm) {
      if (!s.partTemps || s.partTemps.length !== stackP.length) s.partTemps = stackP.map(() => 290);
      const ambient = 290 - Math.min(Math.max(alt, 0) / 70000, 1) * 40;
      const rhoHeat = Math.sqrt(Math.max(rho, 0));
      const n = stackP.length;
      const movingUp = vel.dot(radial) >= 0;
      for (let i = 0; i < n; i++) {
        const exp = movingUp ? (n - i) / n : (i + 1) / n;
        const exposure = exp * exp;
        let heatIn = 9e-9 * rhoHeat * speed * speed * speed * exposure;
        const part = stackP[i];
        // heat shields ablate to shed re-entry heat — consume Ablator and cap the temp
        if (part?.resources?.Ablator && s.ablator > 0 && heatIn > 0) {
          const burn = Math.min(s.ablator, heatIn * dt * 0.5);
          s.ablator = Math.max(0, s.ablator - burn);
          heatIn *= 0.35;
        }
        const T = s.partTemps[i];
        const radL = 5.67e-8 * Math.pow(T, 4) * 1e-4;
        const cool = (T - ambient) / 120;
        s.partTemps[i] = Math.max(T + (heatIn - radL - cool) * dt, ambient - 10);
      }
    }

    // surface collision against any celestial body. Rest the vessel's LOWEST
    // point (engine bell / landing leg) on the surface, not its centre of mass:
    // the COM sits bottomOffset above the ground so the bottom half of the
    // rocket never gets pulled underground on the first physics tick.
    const groundClearance = s.bottomOffset || 0;
    for (const b of BODIES) {
      const d = pos.clone().sub(b.pos).length();
      const restR = b.radius + groundClearance + 0.1;
      if (d <= restR) {
        const ur = pos.clone().sub(b.pos).normalize();
        pos.copy(b.pos.clone().add(ur.clone().multiplyScalar(restR)));
        const vRad = vel.dot(ur);
        s.impactSpeed = Math.abs(vRad);
        s.landed = true;
        s.bodyIdx = b.idx;
        if (vRad < 0) vel.add(ur.clone().multiplyScalar(-vRad));
        s.status = "ended";
        break;
      }
    }
  }, []);

  const updateHud = useCallback(() => {
    const s = sim.current;
    if (!s) return;
    let body = BODIES[0], nearestD = Infinity;
    for (const b of BODIES) {
      const d = s.pos.clone().sub(b.pos).length();
      if (d < nearestD) { nearestD = d; body = b; }
    }
    const alt = nearestD - body.radius;
    const speed = s.vel.length();
    const radial = s.pos.clone().sub(body.pos).normalize();
    const vspeed = s.vel.dot(radial);
    const mass = Math.max(analysisRef.current.wetMass - s.fuelUsed - s.dropped, 0.05);
    const rows = analysisRef.current.rows;
    let idx = -1;
    for (let i = Math.min(s.stage, rows.length - 1); i >= 0; i--) {
      if (rows[i].thrustVac > 0) { idx = i; break; }
    }
    const row = idx >= 0 ? rows[idx] : null;
    const pRatio = body.hasAtm ? Math.exp(-Math.max(alt, 0) / 5600) : 0;
    const thrustNow = row ? (row.thrustVac + (row.thrustSL - row.thrustVac) * pRatio) * s.throttle : 0;
    const nose = new THREE.Vector3(0, 1, 0).applyQuaternion(s.quat);
    const pitchDeg = (Math.acos(THREE.MathUtils.clamp(nose.dot(radial), -1, 1)) * 180) / Math.PI;

    let thermal = { active: false, hottest: null, parts: [] };
    const ts = craftRef.current.stack.map((p) => ({ uid: p.uid, part: PARTS_BY_ID[p.partId] })).filter((x) => x.part);
    if (s.partTemps && s.partTemps.length === ts.length && ts.length) {
      const parts = ts
        .map((x, i) => ({
          uid: x.uid,
          name: x.part.short || x.part.name,
          temp: s.partTemps[i],
          maxTemp: x.part.maxTemp || 2000,
          ratio: s.partTemps[i] / (x.part.maxTemp || 2000),
        }))
        .sort((a, b) => b.ratio - a.ratio);
      thermal = { active: parts[0] && parts[0].temp > 320, hottest: parts[0], parts };
    }

    // Live apoapsis / periapsis relative to the dominant body. Only meaningful
    // once the vessel is actually moving, so the pad reads "—".
    let apText = "—", peText = "—", peDanger = false, peAltVal = -Infinity;
    if (speed > 10) {
      const els = apsides3D(s.pos.clone().sub(body.pos), s.vel, body.mu);
      const peAlt = els.periapsis - body.radius;
      peAltVal = peAlt;
      const apAlt = isFinite(els.apoapsis) ? els.apoapsis - body.radius : Infinity;
      const fmtAlt = (alt) => {
        if (!isFinite(alt)) return "ESCAPE";
        const a = Math.round(alt);
        if (Math.abs(a) < 1000) return `${a} m`;
        return `${(alt / 1000).toFixed(alt < 100000 ? 1 : 0)} km`;
      };
      peText = fmtAlt(peAlt);
      peDanger = peAlt < 0;
      apText = fmtAlt(apAlt);
    }

    const comms = commsState({
      pos: s.pos,
      speed,
      alt,
      hasAtm: body.hasAtm,
      atmHeight: body.atmHeight,
      crewed: crewSeats(craftRef.current) > 0,
      relay: relayRef.current,
    });
    lockRef.current = comms.locked;

    if (s.touchedDown && !touchdownToastedRef.current) {
      touchdownToastedRef.current = true;
      toast.success("Touchdown — wheels down");
    }

    if (calloutRef.current) {
      const calls = calloutRef.current({
        status: s.status,
        alt,
        speed,
        rho: body.hasAtm ? 1.225 * Math.exp(-Math.max(alt, 0) / 5600) : 0,
        bodyName: body.name,
        periapsisAlt: peAltVal,
        descending: vspeed < 0,
        landed: !!s.landed,
        impactSpeed: s.impactSpeed || 0,
        stage: s.stage,
      });
      if (calls.length) {
        const last = calls[calls.length - 1];
        setCallout({ text: last.text, id: Date.now() + Math.random() });
        if (radioOnRef.current) speakCallout(last.text);
      }
    }

    setHud({
      h: alt,
      v: speed,
      vspeed,
      t: s.t,
      stage: s.stage,
      throttle: s.throttle,
      status: s.status,
      mass,
      twr: thrustNow / mass / 9.81,
      fuelPct: row && row.fuelMass > 0 ? Math.max((s.fuels[idx] || 0) / row.fuelMass, 0) : 0,
      fuelMass: idx >= 0 ? s.fuels[idx] || 0 : 0,
      fuelCap: row?.fuelMass || 0,
      fuelRate: s.mdot || 0,
      totalFuel: (s.fuels || []).reduce((a, b) => a + b, 0),
      totalCap: rows.reduce((a, r) => a + (r.fuelMass || 0), 0),
      thrustOn: !!s.thrustOn,
      pitch: pitchDeg,
      thermal,
      body: body.name,
      biome: biomeAt(CELESTIAL_BODIES[body.idx], s.pos),
      apText,
      peText,
      peDanger,
      evaActive: !!(s.eva && s.eva.active),
      evaSurface: !!(s.eva && s.eva.onSurface),
      evaFuel: s.eva && s.eva.fuel != null ? s.eva.fuel : 0,
      comms,
      mono: s.mono || 0,
      monoMax: s.monoMax || 0,
      gearDown: !!s.gearDown,
      brakes: !!s.brakes,
      jet: !!s.horizontal,
      jetFuel: s.jetFuel || 0,
      jetSpool: s.jetSpool || 0,
      ablator: s.ablator || 0,
      ablatorMax: s.ablatorMax || 0,
      gforce: s.gforce || 0,
    });
  }, []);

  // keyboard (attitude, RCS, staging, camera, time warp, quicksave, EVA)
  useFlightKeys({
    sim, input, rcsInput, evaInput, lockRef, igniteRef,
    nextStage, setThrottle, cycleCam, toggleTime, cycleWarp, quicksave, quickload,
    setRcsOn, setShowVectors, setManualOpen, setApMode, setRcsActive,
  });

  // record the mission to the career history when the flight ends
  useEffect(() => {
    const s = sim.current;
    if (!s || s.status !== "ended" || result) return;
    const impactSpeed = s.impactSpeed || 0;
    const landed = !!s.landed;
    const res = {
      vessel: craftRef.current.name,
      maxAlt: s.maxAlt,
      maxV: s.maxV,
      duration: s.t,
      impactSpeed,
      landed,
      survived: landed && impactSpeed < 12,
      complexity: vehicleComplexity(analysisRef.current, craftRef.current),
      crewSeats: crewSeats(craftRef.current),
      partCount: analysisRef.current.partCount,
      stageCount: craftRef.current.stages.length,
      engineCount: analysisRef.current.engines.length,
      instruments: scienceParts(craftRef.current),
    };
    const summary = recordMission(res);
    setResult({ ...res, ...summary });
    setCareer(loadCareer());
  }, [hud.status, result]);

  const ignite = () => {
    const s = sim.current;
    if (!s) return;
    if (s.status === "prelaunch") {
      if (career.mode === "career") {
        const cost = vehicleCost(vehicleComplexity(analysisRef.current, craftRef.current));
        if (career.funds < cost) {
          toast.error(`Insufficient funds — launch costs ${cost.toLocaleString()} funds`);
          return;
        }
      }
      s.status = "flight";
      s.last = 0;
      if (s.launch) { cancelCountdown(s.launch); s.launch.armsRetracted = true; s.launch.cryo = false; }
      setCdT(null);
      setResult(null);
    } else if (s.status === "ended") {
      reset();
      sim.current.status = "flight";
      setResult(null);
    }
  };
  igniteRef.current = ignite;

  const goRunway = () => {
    const s = sim.current;
    if (!s) return;
    s.vel.set(0, 0, 0);
    if (s.angVel) s.angVel.set(0, 0, 0);
    s.pos.set(0, R + (s.belly || bellyClearance(craftRef.current)), 140);
    s.quat.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    s.status = "prelaunch"; s.t = 0; s.fuelUsed = 0; s.dropped = 0;
    s.fuels = analysisRef.current.rows.map((r) => r.fuelMass);
    s.recorder = []; s.maxAlt = 0; s.maxV = 0;
    s.horizontal = true; s.gearDown = true; s.brakes = false; s.onGround = true;
    s.jetSpool = 0; s.throttle = 0; s.eva = null;
    setResult(null);
    toast.success("Repositioned to the runway");
  };
  const goLaunchpad = () => {
    const s = sim.current;
    if (!s) return;
    const sph = craftRef.current.mode === "sph";
    s.vel.set(0, 0, 0);
    if (s.angVel) s.angVel.set(0, 0, 0);
    s.pos.set(0, R + (sph ? (s.belly || bellyClearance(craftRef.current)) : (s.bottomOffset || (analysisRef.current?.length || 1) / 2) + 0.1), 0);
    if (sph) s.quat.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2); else s.quat.identity();
    s.status = "prelaunch"; s.t = 0; s.fuelUsed = 0; s.dropped = 0;
    s.fuels = analysisRef.current.rows.map((r) => r.fuelMass);
    s.recorder = []; s.maxAlt = 0; s.maxV = 0;
    s.horizontal = sph; s.gearDown = sph; s.brakes = false; s.onGround = false;
    s.jetSpool = 0; s.throttle = sph ? 0 : 1; s.eva = null;
    setResult(null);
    toast.success("Returned to the launchpad");
  };
  const reboot = () => { reset(); setResult(null); toast.success("Rebooted to the launchpad"); };

  const endMission = () => {
    const s = sim.current;
    if (!s || s.status !== "flight") return;
    s.landed = false;
    s.status = "ended";
  };

  const evaCanEVA = () => {
    const s = sim.current;
    if (!s) return false;
    let body = BODIES[0], nearestD = Infinity;
    for (const b of BODIES) {
      const d = s.pos.clone().sub(b.pos).length();
      if (d < nearestD) { nearestD = d; body = b; }
    }
    const alt = nearestD - body.radius;
    return s.status === "ended" || (s.status === "flight" && alt > Math.max(body.atmHeight, 10000));
  };

  const activateEVA = () => {
    const s = sim.current;
    if (!s) return;
    if (!evaCanEVA()) { toast.error("EVA is only available when landed, or in space above 70 km"); return; }
    const nose = new THREE.Vector3(0, 1, 0).applyQuaternion(s.quat);
    s.eva = {
      active: true,
      pos: s.pos.clone().addScaledVector(nose, 2.5),
      vel: s.vel.clone(),
      quat: new THREE.Quaternion(),
      onSurface: s.status === "ended",
      fuel: 100,
    };
    updateHud();
  };

  const collectSample = () => {
    const s = sim.current;
    if (!s?.eva?.active || !s.eva.onSurface) { toast.error("Land the Kerbal on the surface to collect a sample"); return; }
    const body = CELESTIAL_BODIES[s.bodyIdx] || CELESTIAL_BODIES[0];
    const biome = biomeAt(body, s.eva.pos);
    const res = recordScienceExperiment(body.name, biome, "Surface Sample");
    setCareer(loadCareer());
    if (res.duplicate) toast.message(`Surface Sample · ${body.name} ${biome} (already logged)`);
    else toast.success(`Surface Sample · ${body.name} ${biome} · +${res.points} science`);
  };

  const crewReport = () => {
    const s = sim.current;
    const pos = s?.eva?.active ? s.eva.pos : s?.pos;
    if (!pos) { toast.error("No crew report available"); return; }
    let bodyIdx = 0, nearestD = Infinity;
    for (const b of BODIES) {
      const d = pos.clone().sub(b.pos).length();
      if (d < nearestD) { nearestD = d; bodyIdx = b.idx; }
    }
    const body = CELESTIAL_BODIES[bodyIdx];
    const biome = biomeAt(body, pos);
    const res = recordScienceExperiment(body.name, biome, "Crew Report");
    setCareer(loadCareer());
    if (res.duplicate) toast.message(`Crew Report · ${body.name} ${biome} (already logged)`);
    else toast.success(`Crew Report · ${body.name} ${biome} · +${res.points} science`);
  };

  const plantFlag = () => {
    const s = sim.current;
    if (!s?.eva?.active || !s.eva.onSurface) { toast.error("Land the Kerbal on the surface to plant a flag"); return; }
    s.flags = s.flags || [];
    s.flags.push({ pos: s.eva.pos.clone(), quat: s.eva.quat.clone() });
    toast.success("Flag planted");
  };

  const cycleAp = () => setApMode((m) => (m === "off" ? "stability" : m === "stability" ? "prograde" : "off"));
  const AP_LABELS = { off: "AP Off", stability: "Stability", prograde: "Prograde", retrograde: "Retrograde", normal: "Normal", antinormal: "Anti-Norm", radialIn: "Radial In", radialOut: "Radial Out", hold: "Hold" };

  const returnToVessel = () => {
    const s = sim.current;
    if (!s?.eva) return;
    s.eva = null;
    evaInput.current = { fwd: 0, strafe: 0, up: 0, down: 0 };
    updateHud();
  };

  const handleSaveRecording = () => {
    const s = sim.current;
    if (!s || !s.recorder || s.recorder.length < 3) { toast.error("Not enough flight data to record yet"); return; }
    saveRecording({
      id: `rec-${Date.now().toString(36)}`,
      name: craftRef.current.name,
      vessel: craftRef.current.name,
      date: Date.now(),
      duration: s.t,
      maxAlt: s.maxAlt,
      maxV: s.maxV,
      points: s.recorder,
    });
    toast.success("Flight recording saved — view it in Recordings");
  };

  const statusLabel =
    hud.status === "prelaunch"
      ? "ON PAD"
      : hud.status === "ended"
        ? "TOUCHDOWN"
        : hud.body && hud.body !== "Kerbin"
          ? "VACUUM"
          : hud.h > 70000
            ? "VACUUM"
            : "ASCENT";

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#050a0d]">
      <FlightScene3D
        craft={craft}
        simRef={sim}
        camMode={camMode}
        setCamMode={setCamMode}
        timeScale={timeScale}
        visor={visor}
        onFrame={step}
        onHud={updateHud}
        showVectors={showVectors}
      />

      <LaunchCountdown cdT={cdT} status={hud.status} onStart={startLaunchCountdown} disabled={hud.status !== "prelaunch"} />
      <MissionCallouts callout={callout} radioOn={radioOn} onToggle={() => setRadioOn((r) => !r)} />

      {/* top-left telemetry */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4">
        <div className="flex flex-col">
          <div
            className={`rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/80 px-3 py-2 backdrop-blur ${
              hud.comms && !hud.comms.crewed && (hud.comms.blackout || hud.comms.control === "lost") ? "opacity-40" : ""
            }`}
          >
            <div className="flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${hud.status === "flight" ? "bg-[#8fe36b]" : "bg-[#f6e05e]"}`} />
              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#8fa5a0]">{statusLabel}</span>
            </div>
            <div className="mt-1.5 flex items-end gap-4">
              <Readout label="Altitude" value={(hud.h / 1000).toFixed(2)} unit="km" accent />
              <Readout label="Velocity" value={hud.v.toFixed(0)} unit="m/s" />
              <Readout label="V-Speed" value={`${hud.vspeed >= 0 ? "+" : ""}${hud.vspeed.toFixed(0)}`} unit="m/s" />
              <Readout label="Pitch" value={hud.pitch.toFixed(0)} unit="°" />
              <Readout label="TWR" value={hud.twr.toFixed(2)} />
            </div>
            <div className="mt-1.5 flex items-end gap-4 border-t border-[#2c3d38]/60 pt-1.5">
              <div className="min-w-[88px]">
                <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76]">Apoapsis</p>
                <p className="font-heading text-[15px] font-semibold leading-tight tabular-nums text-[#f6e05e]">{hud.apText}</p>
              </div>
              <div className="min-w-[88px] border-l border-[#2c3d38] pl-2.5">
                <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76]">Periapsis</p>
                <p className={`font-heading text-[15px] font-semibold leading-tight tabular-nums ${hud.peDanger ? "text-[#fc8181]" : "text-[#8fe36b]"}`}>{hud.peText}</p>
              </div>
            </div>
          </div>
          <CommNetPanel comms={hud.comms} relay={relay} onToggleRelay={toggleRelay} />
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <div className="rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/80 px-3 py-2 text-right backdrop-blur">
            <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76]">Mission Time</p>
            <p className="font-heading text-[16px] font-semibold tabular-nums text-[#e7f1ec]">
              T+ {Math.floor(hud.t / 60)}:{Math.floor(hud.t % 60).toString().padStart(2, "0")}
            </p>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-[#8fa5a0]">{formatMass(hud.mass)}</p>
            {career.mode === "career" && (
              <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#8fe36b]">
                Funds {formatFunds(career.funds)}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={goRunway} className="flex items-center gap-1 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fa5a0] backdrop-blur transition-colors hover:border-[#8fe36b]/50 hover:text-[#a7f08a]" title="Reposition to the runway">
              <Plane className="h-3.5 w-3.5" /> Launch
            </button>
            <button type="button" onClick={goLaunchpad} className="flex items-center gap-1 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fa5a0] backdrop-blur transition-colors hover:border-[#8fe36b]/50 hover:text-[#a7f08a]" title="Return to the launchpad">
              <Undo2 className="h-3.5 w-3.5" /> Return
            </button>
            <button type="button" onClick={reboot} className="flex items-center gap-1 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fa5a0] backdrop-blur transition-colors hover:text-[#dbe6e2]" title="Reboot to the launchpad">
              <RotateCcw className="h-3.5 w-3.5" /> Reboot
            </button>
          </div>
        </div>
      </div>

      <SignalWarning comms={hud.comms} />
      <ThermalGauge thermal={hud.thermal} />
      <FlightHints hud={hud} />
      <StageStatusLights rows={analysis.rows} hud={hud} sepPulse={sepPulse} />
      <FuelMonitor hud={hud} />

      {/* camera + bullet-time + manual */}
      <div className="absolute left-4 top-1/2 flex -translate-y-1/2 flex-col gap-1.5">
        <button
          type="button"
          onClick={cycleCam}
          className="flex items-center gap-1.5 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fa5a0] backdrop-blur transition-colors hover:text-[#a7f08a]"
          title="Cycle camera (V)"
        >
          <Camera className="h-3.5 w-3.5" /> {CAM_LABELS[camMode]}
        </button>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={toggleTime}
            className={`flex items-center gap-1.5 rounded-sm border px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] backdrop-blur transition-colors ${
              timeScale < 1 ? "border-[#8fe36b]/60 bg-[#8fe36b]/15 text-[#a7f08a]" : timeScale > 1 ? "border-[#63b3ed]/60 bg-[#63b3ed]/15 text-[#63b3ed]" : "border-[#2c3d38] bg-[#070d10]/85 text-[#8fa5a0] hover:text-[#a7f08a]"
            }`}
            title="Bullet-time (B) · Time warp , / . · Quicksave F5 · Quickload F9"
          >
            <Clock className="h-3.5 w-3.5" /> {timeScale > 1 ? `Warp ${timeScale.toLocaleString()}×` : timeScale < 1 ? `${timeScale}× Slow` : "Real-time"}
          </button>
          <div className="flex gap-1">
            <button type="button" onClick={() => cycleWarp(-1)} className="flex-1 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 py-1 font-mono text-[10px] text-[#8fa5a0] backdrop-blur hover:text-[#a7f08a]" title="Warp slower (,)">,</button>
            <button type="button" onClick={() => cycleWarp(1)} className="flex-1 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 py-1 font-mono text-[10px] text-[#8fa5a0] backdrop-blur hover:text-[#a7f08a]" title="Warp faster (.)">.</button>
          </div>
          <div className="flex gap-1">
            <button type="button" onClick={quicksave} className="flex-1 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-[#8fa5a0] backdrop-blur hover:text-[#a7f08a]" title="Quicksave (F5)">F5 Save</button>
            <button type="button" onClick={quickload} className="flex-1 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-[#8fa5a0] backdrop-blur hover:text-[#a7f08a]" title="Quickload (F9)">F9 Load</button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setManualOpen(true)}
          className="flex items-center gap-1.5 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fa5a0] backdrop-blur transition-colors hover:text-[#a7f08a]"
          title="Flight manual (M)"
        >
          <BookOpen className="h-3.5 w-3.5" /> Manual
        </button>
        <button
          type="button"
          onClick={() => setTransferOpen(true)}
          className="flex items-center gap-1.5 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fa5a0] backdrop-blur transition-colors hover:text-[#a7f08a]"
          title="Transfer fuel, oxidizer and electricity between docked ships"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" /> Transfer
        </button>
        <button
          type="button"
          onClick={cycleAp}
          className={`flex items-center gap-1.5 rounded-sm border px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] backdrop-blur transition-colors ${
            apMode !== "off" ? "border-[#63b3ed]/60 bg-[#63b3ed]/15 text-[#63b3ed]" : "border-[#2c3d38] bg-[#070d10]/85 text-[#8fa5a0] hover:text-[#a7f08a]"
          }`}
          title="Autopilot (T): Stability / Prograde / Off — pick modes next to the navball"
        >
          <Compass className="h-3.5 w-3.5" /> {AP_LABELS[apMode] || "SAS"}
        </button>
        <button
          type="button"
          onClick={() => { const sc = sim.current; if (sc) { sc.rcsOn = !sc.rcsOn; setRcsOn(sc.rcsOn); } }}
          className={`flex items-center gap-1.5 rounded-sm border px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] backdrop-blur transition-colors ${
            rcsOn ? "border-[#8fe36b]/60 bg-[#8fe36b]/15 text-[#a7f08a]" : "border-[#2c3d38] bg-[#070d10]/85 text-[#8fa5a0] hover:text-[#a7f08a]"
          }`}
          title="Toggle RCS thrusters (R)"
        >
          <Zap className="h-3.5 w-3.5" /> RCS {rcsOn ? "On" : "Off"}
        </button>
        <button
          type="button"
          onClick={() => setShowVectors((v) => !v)}
          className={`flex items-center gap-1.5 rounded-sm border px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] backdrop-blur transition-colors ${
            showVectors ? "border-[#8fe36b]/60 bg-[#8fe36b]/15 text-[#a7f08a]" : "border-[#2c3d38] bg-[#070d10]/85 text-[#8fa5a0] hover:text-[#a7f08a]"
          }`}
          title="Toggle 3D flight vectors (F12): velocity, thrust, drag, lift"
        >
          <Crosshair className="h-3.5 w-3.5" /> Vectors
        </button>
        {!hud.evaActive && (
          <button type="button" onClick={activateEVA} disabled={!evaCanEVA()} className="flex items-center gap-1.5 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fa5a0] backdrop-blur transition-colors hover:text-[#a7f08a] disabled:opacity-40" title="Send a Kerbal on EVA (landed or in space)">
            <User className="h-3.5 w-3.5" /> EVA
          </button>
        )}
      </div>

      {hud.evaActive && (
        <EvaRadialMenu
          hud={hud}
          onSample={collectSample}
          onCrewReport={crewReport}
          onFlag={plantFlag}
          onRepair={() => toast.success("Repairs complete")}
          onVisor={() => setVisor((v) => !v)}
          onReturn={returnToVessel}
        />
      )}

      {!hud.evaActive && (
        <RcsControls
          mono={hud.mono}
          monoMax={hud.monoMax}
          active={rcsActive}
          locked={!!hud.comms?.locked}
          onHold={(dir, on) => {
            rcsInput.current[dir] = on ? 1 : 0;
            setRcsActive((a) => (a[dir] === on ? a : { ...a, [dir]: on }));
          }}
        />
      )}

      {/* throttle */}
      <div className="absolute bottom-4 left-4 w-56 rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/85 p-3 backdrop-blur">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-[#8fa5a0]">
            <Gauge className="h-3 w-3" /> Throttle
          </span>
          <span className="font-heading text-[12px] tabular-nums text-[#a7f08a]">{Math.round(hud.throttle * 100)}%</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#1a2725]">
          <div className="h-full bg-[#8fe36b] transition-all duration-150" style={{ width: `${hud.throttle * 100}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.14em] text-[#4d6360]">
          <span>Stage {hud.stage}</span>
          <span>Fuel {Math.round(hud.fuelPct * 100)}%</span>
        </div>
        {hud.jet && (
          <div className="mt-1 flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.14em]">
            <span className={hud.gearDown ? "text-[#8fe36b]" : "text-[#5f7a76]"}>{hud.gearDown ? "Gear Down" : "Gear Up (G)"}</span>
            <span className={hud.brakes ? "text-[#f6e05e]" : "text-[#4d6360]"}>{hud.brakes ? "Brakes ON" : "Brakes (B)"}</span>
          </div>
        )}
        {hud.jet && (
          <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.12em] text-[#63b3ed]">
            Intake Air · LF {Math.round(hud.jetFuel)} · Spool {Math.round(hud.jetSpool * 100)}%
          </p>
        )}
        {profile && hud.status === "prelaunch" && (
          <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-[#63b3ed]">
            Az {launchAzimuth(profile.inclination).toFixed(0)}° · Pitch-over {profile.pitchOverAlt} m · Ap {profile.apoapsis} km
          </p>
        )}
        {career.mode === "career" && hud.status === "prelaunch" && (
          <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.12em] text-[#8fe36b]">
            Launch cost {vehicleCost(vehicleComplexity(analysisRef.current, craftRef.current)).toLocaleString()}
          </p>
        )}
        <div className="mt-2 flex gap-1.5">
          <button type="button" onClick={() => setThrottle(hud.throttle - 0.1)} className="flex-1 rounded-sm border border-[#2c3d38] py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-[#8fa5a0] hover:text-[#dbe6e2]">Ctrl −</button>
          <button type="button" onClick={() => setThrottle(hud.throttle + 0.1)} className="flex-1 rounded-sm border border-[#2c3d38] py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-[#8fa5a0] hover:text-[#dbe6e2]">Shift +</button>
        </div>
      </div>

      {/* navball anchored dead-centre at the bottom; the altimeter / vertical
          speed / G-force cluster docks to its immediate left (12 px gap) and
          SAS modes to its right, so nothing overlaps the ball or CAP COM */}
      <div className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2">
        <div className="relative flex items-end justify-center">
          <div className="absolute bottom-0 right-full mr-3 flex items-end">
            <FlightGauges hud={hud} altMode={altMode} setAltMode={setAltMode} gforce={hud.gforce} />
          </div>
          <Navball simRef={sim} apMode={apMode} locked={!!hud.comms?.locked} />
          <div className="absolute bottom-0 left-full ml-3 flex items-end gap-2">
            <SasModes apMode={apMode} setApMode={setApMode} locked={!!hud.comms?.locked} />
            {hud.ablatorMax > 0 && (
              <div className="flex flex-col items-center rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/85 px-2 py-1.5 backdrop-blur">
                <span className="font-mono text-[7px] uppercase tracking-[0.12em] text-[#5f7a76]">Ablator</span>
                <p className="font-heading text-[14px] font-semibold tabular-nums text-[#fc8181]">{Math.round(hud.ablator)}</p>
                <div className="mt-0.5 h-1 w-8 overflow-hidden rounded-full bg-[#101a1d]">
                  <div className="h-full bg-[#fc8181]" style={{ width: `${(hud.ablator / hud.ablatorMax) * 100}%` }} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* flight-vector toggle hint */}
      <div className="pointer-events-none absolute bottom-[236px] left-1/2 z-20 -translate-x-1/2 font-mono text-[8px] uppercase tracking-[0.18em] text-[#4d6360]">
        {showVectors ? "Vectors On (F12)" : "Press F12 for flight vectors"}
      </div>

      <FlightActions
        status={hud.status}
        onEndMission={endMission}
        onReset={reset}
        onSaveMission={saveMission}
        onRecord={handleSaveRecording}
        onStage={nextStage}
        onIgnite={ignite}
      />

      <MissionResult
        result={result}
        careerMode={career.mode}
        onFlyAgain={() => { setResult(null); reset(); }}
        onMissionControl={() => navigate({ to: "/career" })}
      />

      <CrewPortrait g={hud.twr} danger={hud.status === "ended"} name="Jebediah Kerman" />
      <ResourceTransferPanel open={transferOpen} onClose={() => setTransferOpen(false)} craft={craft} />
      <FlightManual open={manualOpen} onClose={() => setManualOpen(false)} />
    </div>
  );
}
