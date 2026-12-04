// Hand-drawn SVG elevations for each Kerbal Space Center facility.
// Every building is drawn in a 240x200 box and sits on the ground line.

const SHELL = "#2b3a3e";
const SHELL_DARK = "#1b2629";
const EDGE = "#57706f";
const GLASS = "#8fe36b";
const GLASS_DIM = "#4d7a52";

function Vab() {
  return (
    <g>
      <rect x="34" y="34" width="172" height="166" fill={SHELL} stroke={EDGE} strokeWidth="1.5" />
      <rect x="26" y="26" width="188" height="14" fill={SHELL_DARK} stroke={EDGE} strokeWidth="1.5" />
      <line x1="120" y1="6" x2="120" y2="26" stroke={EDGE} strokeWidth="2" />
      <circle cx="120" cy="6" r="3" fill={GLASS} opacity="0.8" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x={44 + i * 39} y="52" width="32" height="140" fill={SHELL_DARK} stroke={EDGE} strokeWidth="1" />
          <line x1={60 + i * 39} y1="58" x2={60 + i * 39} y2="186" stroke="#33474b" strokeWidth="1" />
        </g>
      ))}
      <rect x="44" y="52" width="146" height="5" fill={GLASS_DIM} opacity="0.5" />
      <circle cx="120" cy="118" r="15" fill="none" stroke={GLASS} strokeWidth="1.6" opacity="0.75" />
      <path d="M112 126 L120 106 L128 126" fill="none" stroke={GLASS} strokeWidth="1.6" opacity="0.75" />
      <rect x="34" y="188" width="172" height="12" fill="#141d20" stroke={EDGE} strokeWidth="1.5" />
    </g>
  );
}

function Launchpad() {
  return (
    <g>
      <rect x="18" y="176" width="204" height="24" fill="#151f22" stroke={EDGE} strokeWidth="1.5" />
      <rect x="40" y="168" width="160" height="10" fill={SHELL} stroke={EDGE} strokeWidth="1" />
      {/* service tower */}
      <g stroke={EDGE} strokeWidth="1.4" fill="none">
        <line x1="176" y1="168" x2="176" y2="44" />
        <line x1="204" y1="168" x2="204" y2="44" />
        <line x1="176" y1="44" x2="204" y2="44" />
        {[60, 84, 108, 132, 156].map((y) => (
          <g key={y}>
            <line x1="176" y1={y} x2="204" y2={y} />
            <line x1="176" y1={y} x2="204" y2={y + 24} strokeWidth="0.9" opacity="0.7" />
          </g>
        ))}
        <line x1="190" y1="44" x2="190" y2="20" strokeWidth="2" />
      </g>
      <circle cx="190" cy="18" r="2.6" fill="#ff8a5c" />
      {/* rocket */}
      <g>
        <rect x="96" y="86" width="26" height="82" rx="2" fill="#dfe8e3" stroke="#9fb0ab" strokeWidth="1" />
        <path d="M96 86 L109 62 L122 86 Z" fill="#e8efeb" stroke="#9fb0ab" strokeWidth="1" />
        <rect x="96" y="120" width="26" height="6" fill={GLASS_DIM} opacity="0.7" />
        <path d="M96 150 L84 168 L96 168 Z" fill="#b9c6c1" />
        <path d="M122 150 L134 168 L122 168 Z" fill="#b9c6c1" />
        <rect x="100" y="168" width="18" height="6" fill="#6d7d79" />
      </g>
      <rect x="56" y="196" width="128" height="4" fill={GLASS_DIM} opacity="0.35" />
    </g>
  );
}

function Tracking() {
  return (
    <g>
      <rect x="36" y="122" width="120" height="78" fill={SHELL} stroke={EDGE} strokeWidth="1.5" />
      <rect x="30" y="114" width="132" height="10" fill={SHELL_DARK} stroke={EDGE} strokeWidth="1.5" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={50 + i * 34} y="140" width="20" height="16" fill={GLASS} opacity="0.5" />
      ))}
      <rect x="36" y="188" width="120" height="12" fill="#141d20" stroke={EDGE} strokeWidth="1" />
      {/* dish */}
      <g transform="translate(176 96) rotate(-24)">
        <ellipse cx="0" cy="0" rx="42" ry="16" fill={SHELL_DARK} stroke={EDGE} strokeWidth="1.6" />
        <ellipse cx="0" cy="-2" rx="34" ry="12" fill="none" stroke={GLASS_DIM} strokeWidth="1" opacity="0.8" />
        <line x1="0" y1="0" x2="0" y2="-30" stroke={EDGE} strokeWidth="1.6" />
        <circle cx="0" cy="-30" r="4" fill={GLASS} opacity="0.9" />
        <line x1="0" y1="16" x2="0" y2="86" stroke={EDGE} strokeWidth="3" />
      </g>
      <path d="M164 196 L196 196 L188 176 L172 176 Z" fill="#151f22" stroke={EDGE} strokeWidth="1" />
    </g>
  );
}

function Rnd() {
  return (
    <g>
      <path d="M40 196 L40 130 A60 60 0 0 1 160 130 L160 196 Z" fill={SHELL} stroke={EDGE} strokeWidth="1.5" />
      <path d="M56 196 L56 134 A44 44 0 0 1 144 134 L144 196 Z" fill={SHELL_DARK} stroke={EDGE} strokeWidth="1" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={68 + i * 26} y="152" width="16" height="26" fill={GLASS} opacity="0.45" />
      ))}
      <rect x="32" y="190" width="136" height="10" fill="#141d20" stroke={EDGE} strokeWidth="1" />
      <line x1="100" y1="72" x2="100" y2="40" stroke={EDGE} strokeWidth="2" />
      <circle cx="100" cy="38" r="3" fill={GLASS} />
      <ellipse cx="100" cy="112" rx="18" ry="7" fill="none" stroke={GLASS_DIM} strokeWidth="1.4" />
    </g>
  );
}

function Sph() {
  return (
    <g>
      <rect x="14" y="120" width="212" height="80" fill={SHELL} stroke={EDGE} strokeWidth="1.5" />
      <rect x="8" y="112" width="224" height="12" fill={SHELL_DARK} stroke={EDGE} strokeWidth="1.5" />
      {/* open sliding doors looking out to the runway */}
      <rect x="20" y="128" width="86" height="66" fill="#9fc4d6" opacity="0.22" stroke={EDGE} strokeWidth="1" />
      <rect x="134" y="128" width="86" height="66" fill="#9fc4d6" opacity="0.22" stroke={EDGE} strokeWidth="1" />
      <rect x="106" y="128" width="28" height="66" fill={SHELL_DARK} stroke={EDGE} strokeWidth="1" />
      {/* yellow safety line */}
      <rect x="16" y="190" width="208" height="4" fill="#f2c014" opacity="0.8" />
      {/* spaceplane silhouette inside */}
      <g opacity="0.9">
        <ellipse cx="120" cy="150" rx="46" ry="8" fill="#dfe8e3" stroke="#9fb0ab" strokeWidth="1" />
        <path d="M166 150 L182 142 L182 150 Z" fill="#dfe8e3" stroke="#9fb0ab" strokeWidth="1" />
        <path d="M96 142 L120 126 L144 142 Z" fill="#b9c6c1" stroke="#9fb0ab" strokeWidth="1" />
      </g>
      <rect x="14" y="192" width="212" height="8" fill="#141d20" stroke={EDGE} strokeWidth="1.5" />
    </g>
  );
}

const ART = { vab: Vab, launchpad: Launchpad, tracking: Tracking, rnd: Rnd, sph: Sph };

export default function BuildingArt({ type }) {
  const Shape = ART[type] || Vab;
  return (
    <svg viewBox="0 0 240 200" className="h-full w-full" aria-hidden="true">
      <Shape />
    </svg>
  );
}
