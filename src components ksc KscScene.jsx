import { useNavigate } from "@tanstack/react-router";
import BuildingHotspot from "./BuildingHotspot";
import { setPendingMode } from "@/lib/buildMode";

const STARS = [
  [80, 60, 1.2], [210, 40, 0.9], [340, 92, 1.4], [470, 30, 1], [600, 74, 1.1],
  [760, 48, 0.8], [900, 96, 1.3], [1040, 36, 1], [1180, 82, 1.2], [1330, 54, 0.9],
  [1460, 100, 1.1], [1550, 44, 1.3], [260, 140, 0.8], [700, 132, 0.9], [1260, 148, 1],
];

export default function KscScene() {
  const navigate = useNavigate();
  const buildings = [
    {
      id: "rnd",
      short: "R&D",
      name: "Research & Development",
      tag: "Tech tree · Science mode",
      to: "/rd",
      style: { left: "2%", bottom: "14%", width: "15%" },
    },
    {
      id: "vab",
      short: "VAB",
      name: "Vehicle Assembly Building",
      tag: "Design & stage vehicles",
      to: "/vab",
      style: { left: "19%", bottom: "22%", width: "27%" },
    },
    {
      id: "sph",
      short: "SPH",
      name: "Spaceplane Hangar",
      tag: "Build planes, jets & rovers",
      onClick: () => {
        setPendingMode("sph");
        navigate({ to: "/vab" });
      },
      style: { left: "40%", bottom: "30%", width: "18%" },
    },
    {
      id: "launchpad",
      short: "LC-1",
      name: "Launch Complex 1",
      tag: "Pad operations",
      to: "/flight",
      style: { left: "50%", bottom: "18%", width: "21%" },
    },
    {
      id: "tracking",
      short: "TS",
      name: "Tracking Station",
      tag: "Vessel registry",
      to: "/tracking",
      style: { left: "73%", bottom: "21%", width: "20%" },
    },
  ];

  return (
    <div className="absolute inset-0 overflow-hidden">
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#08131c" />
            <stop offset="38%" stopColor="#123042" />
            <stop offset="66%" stopColor="#3a5a63" />
            <stop offset="82%" stopColor="#8d8a72" />
            <stop offset="100%" stopColor="#c79a6b" />
          </linearGradient>
          <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3d4f3a" />
            <stop offset="100%" stopColor="#1b2620" />
          </linearGradient>
          <radialGradient id="sunGlow" cx="0.78" cy="0.74" r="0.35">
            <stop offset="0%" stopColor="#ffd9a0" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffd9a0" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1600" height="900" fill="url(#sky)" />
        {STARS.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#e6f4ff" opacity={0.15 + (i % 4) * 0.12} />
        ))}
        <circle cx="1250" cy="690" r="260" fill="url(#sunGlow)" />

        {/* distant mountain ranges */}
        <path
          d="M0 700 L120 610 L210 660 L330 566 L430 646 L520 600 L640 686 L740 630 L860 700 L960 648 L1080 700 L1200 640 L1320 700 L1440 650 L1600 706 L1600 900 L0 900 Z"
          fill="#1d3038"
          opacity="0.9"
        />
        <path
          d="M0 742 L150 690 L280 736 L400 678 L540 744 L680 700 L820 752 L960 706 L1120 756 L1280 702 L1440 758 L1600 720 L1600 900 L0 900 Z"
          fill="#16262c"
        />

        {/* ground */}
        <rect y="742" width="1600" height="158" fill="url(#ground)" />
        <path d="M0 742 L1600 742" stroke="#6f8a5e" strokeWidth="2" opacity="0.5" />

        {/* runway */}
        <path d="M600 900 L700 762 L960 762 L1180 900 Z" fill="#26332f" opacity="0.85" />
        <path d="M780 900 L820 790 L860 790 L880 900 Z" fill="#8fa39a" opacity="0.18" />

        {/* service road */}
        <path d="M0 806 L1600 800" stroke="#3a4a42" strokeWidth="7" opacity="0.55" />
        <path d="M0 806 L1600 800" stroke="#9fb08f" strokeWidth="1" strokeDasharray="22 26" opacity="0.25" />
      </svg>

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(4,10,12,0.65)_100%)]" />

      {buildings.map((b) => (
        <BuildingHotspot key={b.id} building={b} />
      ))}

    </div>
  );
}
