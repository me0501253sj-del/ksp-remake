import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import BuildingArt from "./BuildingArt";

function Body({ building }) {
  return (
    <>
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_bottom,rgba(143,227,107,0.18),transparent_70%)] opacity-0 blur-xl transition-opacity duration-500 group-hover:opacity-100" />
      <div className="aspect-[6/5] w-full transition-transform duration-500 ease-out group-hover:-translate-y-1.5">
        <BuildingArt type={building.id} />
      </div>
      <div className="mt-1 flex items-center justify-center gap-1.5 opacity-90">
        <span className="font-heading text-[11px] font-semibold uppercase tracking-[0.22em] text-[#dbe6e2]">
          {building.short}
        </span>
        <ArrowUpRight className="h-3 w-3 text-[#8fe36b] opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:opacity-100" />
      </div>
      <div className="mx-auto mt-1 max-w-[15rem] overflow-hidden text-center">
        <p className="font-heading text-[10px] uppercase tracking-[0.16em] text-[#8fa5a0] transition-colors duration-300 group-hover:text-[#cfe0da]">
          {building.name}
        </p>
        <p className="mt-0.5 text-[10px] leading-tight text-[#6b8280] opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          {building.tag}
        </p>
      </div>
    </>
  );
}

export default function BuildingHotspot({ building }) {
  const style = building.style;
  const base =
    "group absolute flex flex-col items-center outline-none transition-all duration-500 hover:z-20 focus-visible:z-20";

  if (building.to) {
    return (
      <Link to={building.to} className={base} style={style} aria-label={building.name}>
        <Body building={building} />
      </Link>
    );
  }

  return (
    <button type="button" onClick={building.onClick} className={base} style={style} aria-label={building.name}>
      <Body building={building} />
    </button>
  );
}
