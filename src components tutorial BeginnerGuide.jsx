import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { GraduationCap, ChevronLeft, ChevronRight, X, ArrowRight } from "lucide-react";
import {
  TUTORIAL_STEPS,
  getTutorial,
  nextStep,
  prevStep,
  skipTutorial,
  finishTutorial,
} from "@/lib/tutorial";

const PAGE_NAMES = { "/": "Space Center", "/vab": "VAB", "/flight": "Flight" };

const POS = {
  left: "left-5 top-1/2 -translate-y-1/2",
  right: "right-5 top-1/2 -translate-y-1/2",
  top: "top-20 left-1/2 -translate-x-1/2",
  bottom: "bottom-44 left-1/2 -translate-x-1/2",
};
const ARROW = { left: "→", right: "←", top: "↓", bottom: "↑" };

function MarkerChip({ side, label }) {
  return (
    <div className={`pointer-events-none fixed z-40 ${POS[side]}`}>
      <div className="flex items-center gap-2 rounded-sm border border-[#8fe36b] bg-[#8fe36b]/15 px-3 py-2 shadow-lg">
        <span className="font-heading text-[15px] leading-none text-[#a7f08a] animate-pulse">{ARROW[side]}</span>
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#e7f1ec]">{label}</span>
      </div>
    </div>
  );
}

export default function BeginnerGuide() {
  const location = useLocation();
  const navigate = useNavigate();
  const [state, setState] = useState({ active: false, step: 0 });

  useEffect(() => {
    setState(getTutorial());
    const handler = () => setState(getTutorial());
    window.addEventListener("tutorial:change", handler);
    return () => window.removeEventListener("tutorial:change", handler);
  }, []);

  if (!state.active) return null;
  const step = TUTORIAL_STEPS[state.step];
  if (!step) return null;

  const total = TUTORIAL_STEPS.length;
  const isLast = state.step === total - 1;
  const onPage = location.pathname === step.page;
  const pageName = PAGE_NAMES[step.page] || step.page;

  return (
    <>
      {step.marker && onPage && <MarkerChip side={step.marker.side} label={step.marker.label} />}

      <div className="pointer-events-auto fixed bottom-4 left-1/2 z-50 w-[440px] max-w-[94vw] -translate-x-1/2">
        <div className="rounded-sm border border-[#8fe36b]/40 bg-[#0a1215]/95 p-3.5 shadow-2xl backdrop-blur">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-[#8fe36b]" />
              <span className="font-heading text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a7f08a]">
                Beginner Mode
              </span>
            </div>
            <button type="button" onClick={skipTutorial} className="text-[#5f7a76] transition-colors hover:text-[#e8798a]" aria-label="Skip tutorial">
              <X className="h-4 w-4" />
            </button>
          </div>

          <h3 className="mt-2 font-heading text-[14px] font-semibold uppercase tracking-[0.08em] text-[#e7f1ec]">
            {step.title}
          </h3>
          <p className="mt-1.5 text-[12px] leading-relaxed text-[#b9cbc4]">{step.body}</p>

          {!onPage && (
            <button
              type="button"
              onClick={() => navigate({ to: step.page })}
              className="mt-2.5 flex items-center gap-1.5 rounded-sm border border-[#8fe36b]/50 bg-[#8fe36b]/15 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#a7f08a] transition-colors hover:bg-[#8fe36b]/25"
            >
              <ArrowRight className="h-3 w-3" /> Take me to the {pageName}
            </button>
          )}

          <div className="mt-3 flex items-center gap-1">
            {TUTORIAL_STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1 flex-1 rounded-full ${
                  i === state.step ? "bg-[#8fe36b]" : i < state.step ? "bg-[#5f7a76]/60" : "bg-[#24322f]"
                }`}
              />
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between">
            <button
              type="button"
              onClick={prevStep}
              disabled={state.step === 0}
              className="flex items-center gap-1 rounded-sm border border-[#2c3d38] px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fa5a0] transition-colors hover:text-[#a7f08a] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Back
            </button>
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#5f7a76]">
              {state.step + 1} / {total}
            </span>
            {isLast ? (
              <button
                type="button"
                onClick={finishTutorial}
                className="flex items-center gap-1 rounded-sm border border-[#8fe36b]/50 bg-[#8fe36b]/15 px-2.5 py-1.5 font-heading text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a7f08a] transition-colors hover:bg-[#8fe36b]/25"
              >
                Finish <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={nextStep}
                className="flex items-center gap-1 rounded-sm border border-[#8fe36b]/50 bg-[#8fe36b]/15 px-2.5 py-1.5 font-heading text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a7f08a] transition-colors hover:bg-[#8fe36b]/25"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
