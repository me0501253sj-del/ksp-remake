import { DEFAULT_FLAG, normalizeFlag } from "@/lib/flag";

function Emblem({ emblem, color, accent }) {
  switch (emblem) {
    case "star": {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 24 : 10;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
      }
      return <polygon points={pts.join(" ")} fill={color} />;
    }
    case "wing":
      return (
        <>
          <path d="M-24 12 L0 -20 L24 12 L13 12 L0 -3 L-13 12 Z" fill={color} />
          <path d="M-14 18 L0 2 L14 18 L7 18 L0 11 L-7 18 Z" fill={accent} />
        </>
      );
    case "kerbal":
      return (
        <>
          <circle r="17" fill={color} />
          <ellipse cy="-2" rx="10.5" ry="7" fill={accent} />
        </>
      );
    case "orbit":
      return (
        <>
          <circle r="8" fill={color} />
          <ellipse rx="23" ry="9" fill="none" stroke={color} strokeWidth="4" transform="rotate(-22)" />
        </>
      );
    default:
      return (
        <>
          <path d="M0 -26 L10 -6 L10 18 L-10 18 L-10 -6 Z" fill={color} />
          <path d="M-10 2 L-21 18 L-10 18 Z" fill={accent} />
          <path d="M10 2 L21 18 L10 18 Z" fill={accent} />
          <circle cy="-8" r="4" fill={accent} />
        </>
      );
  }
}

export default function AgencyFlag({ flag, className = "" }) {
  const f = normalizeFlag(flag || DEFAULT_FLAG);
  const banner = f.style === "banner";
  return (
    <svg viewBox="0 0 160 100" className={className} role="img" aria-label={`${f.name} flag`}>
      <rect width="160" height="100" fill={f.bg} />
      {f.style === "split" && <polygon points="0,100 160,0 160,100" fill={f.accent} />}
      {f.style === "pennant" && <polygon points="102,0 160,50 102,100" fill={f.accent} />}
      {f.style === "roundel" && <circle cx="80" cy="45" r="27" fill="none" stroke={f.accent} strokeWidth="5" />}
      {banner && <rect y="82" width="160" height="18" fill={f.accent} />}
      <g transform={`translate(${banner ? 34 : 80} ${banner ? 42 : 42})`}>
        <Emblem emblem={f.emblem} color={f.ink} accent={f.accent} />
      </g>
      <text
        x={banner ? 152 : 80}
        y={banner ? 47 : 87}
        textAnchor={banner ? "end" : "middle"}
        fill={f.ink}
        fontFamily="Chakra Petch, sans-serif"
        fontWeight="700"
        fontSize="17"
        letterSpacing="2"
      >
        {f.monogram}
      </text>
    </svg>
  );
}
