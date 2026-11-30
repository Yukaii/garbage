import { useEffect, useRef, useState } from 'react';
import { Clock, MapPin, ShoppingBag } from 'lucide-react';
import type { WelcomeCopy } from './i18n';

interface ScrollRoadSectionProps {
  copy: WelcomeCopy;
  reducedMotion: boolean;
}

const STEP_ICONS = [MapPin, Clock, ShoppingBag] as const;

export function ScrollRoadSection({ copy, reducedMotion }: ScrollRoadSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stepsRef = useRef<HTMLOListElement>(null);
  const [activeStep, setActiveStep] = useState<number>(reducedMotion ? 2 : 0);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    if (reducedMotion) {
      setActiveStep(2);
      el.style.setProperty('--road-tx', '490px');
      el.style.setProperty('--road-scale', '1');
      return;
    }

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const node = sectionRef.current;
      const steps = stepsRef.current;
      if (!node || !steps) return;
      // Track the step cards, not the whole section: progress runs from the first
      // card's top to the last card's bottom crossing mid-viewport, so on mobile
      // (stacked cards) whichever card is centred is the one the truck is at.
      const rect = steps.getBoundingClientRect();
      const readingLine = (window.innerHeight || 800) * 0.5;
      const raw = (readingLine - rect.top) / Math.max(1, rect.height);
      const progress = Math.max(0, Math.min(1, raw));

      // Move truck smoothly across SVG coordinate space x: 0 -> 490 (stops at ~95, ~340, ~585)
      const tx = Math.round(progress * 490 * 10) / 10;
      node.style.setProperty('--road-tx', `${tx}px`);
      node.style.setProperty('--road-scale', String(Math.max(0.06, progress)));

      const nextStep = progress < 0.34 ? 0 : progress < 0.72 ? 1 : 2;
      setActiveStep((prev) => (prev === nextStep ? prev : nextStep));
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const how = copy.howItWorks;

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      aria-labelledby="how-it-works-heading"
      className="scroll-mt-28 py-14 sm:scroll-mt-20 sm:py-20"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full bg-teal-500/12 px-3 py-1 text-xs font-extrabold tracking-wide text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
            {how.eyebrow}
          </p>
          <h2
            id="how-it-works-heading"
            className="mt-3 text-2xl font-black tracking-tight text-[var(--w-ink)] sm:text-4xl"
          >
            {how.title}
          </h2>
          <p className="mt-2.5 text-base text-[var(--w-ink-muted)] sm:text-lg">
            {how.subtitle}
          </p>
        </div>

        {/* Sticky-friendly scroll-driven road track */}
        <div className="zine-card sticky top-26 z-20 sm:top-18 mt-8 overflow-hidden rounded-2xl p-3 sm:p-4">
          <svg
            viewBox="0 0 720 118"
            className="block h-auto w-full"
            aria-hidden="true"
          >

            {/* Road strip */}
            <rect x="20" y="64" width="680" height="36" rx="18" fill="#334155" className="svg-light-only" />
            <rect x="20" y="64" width="680" height="36" rx="18" fill="#0f172a" className="svg-dark-only" />

            {/* Dashed center line */}
            <line
              x1="44"
              y1="82"
              x2="676"
              y2="82"
              stroke="#94a3b8"
              strokeWidth="2.5"
              strokeDasharray="12 12"
              strokeOpacity="0.45"
            />

            {/* Illuminated progress trail (scaled via transform: scaleX only) */}
            <rect
              x="76"
              y="79"
              width="520"
              height="6"
              rx="3"
              fill="#facc15"
              style={{
                transformOrigin: '76px 82px',
                transform: reducedMotion ? 'scaleX(1)' : 'scaleX(var(--road-scale, 0.06))',
              }}
            />

            {/* Three checkpoint stop signs along the road */}
            {[
              { x: 96, idx: 0 },
              { x: 344, idx: 1 },
              { x: 592, idx: 2 },
            ].map(({ x, idx }) => {
              const reached = reducedMotion || activeStep >= idx;
              return (
                <g key={idx} transform={`translate(${x}, 18)`}>
                  <line x1="0" y1="22" x2="0" y2="54" stroke={reached ? '#f59e0b' : '#94a3b8'} strokeWidth="3" />
                  <circle
                    cx="0"
                    cy="16"
                    r="14"
                    fill={reached ? '#facc15' : '#e2e8f0'}
                    stroke="#1c1917"
                    strokeWidth="2.2"
                  />
                  <text
                    x="0"
                    y="21"
                    textAnchor="middle"
                    fill="#1c1917"
                    fontSize="13"
                    fontWeight="900"
                  >
                    {idx + 1}
                  </text>
                  {/* Curb dot */}
                  <circle
                    cx="0"
                    cy="64"
                    r="6"
                    fill={reached ? '#facc15' : '#64748b'}
                    stroke="#1c1917"
                    strokeWidth="2"
                  />
                </g>
              );
            })}

            {/* Scroll-driven mini convoy (faces right, glides from x=0..490 via translate3d) */}
            <g
              style={{
                transform: reducedMotion
                  ? 'translate3d(490px, 0, 0)'
                  : 'translate3d(var(--road-tx, 0px), 0, 0)',
                willChange: reducedMotion ? 'auto' : 'transform',
              }}
            >
              {/* Mini recycling truck sidekick (trailing left) */}
              <g transform="translate(14, 46)">
                <rect x="0" y="14" width="28" height="16" rx="3" fill="#ffffff" stroke="#1c1917" strokeWidth="1.8" />
                <rect x="2" y="22" width="24" height="5" fill="#0d9488" />
                <rect x="4" y="6" width="16" height="9" rx="2" fill="#d97706" stroke="#1c1917" strokeWidth="1.5" />
                <path d="M28 10 H40 Q46 10 48 18 V30 H28 Z" fill="#f8fafc" stroke="#1c1917" strokeWidth="1.8" />
                <path d="M31 13 H39 L43 19 H31 Z" fill="#bae6fd" stroke="#1c1917" strokeWidth="1.4" />
                <circle cx="10" cy="32" r="5" fill="#1e293b" stroke="#e2e8f0" strokeWidth="1.5" />
                <circle cx="38" cy="32" r="5" fill="#1e293b" stroke="#e2e8f0" strokeWidth="1.5" />
              </g>

              {/* Mini yellow garbage truck (leading right) */}
              <g transform="translate(72, 34)">
                {/* Tiny music note */}
                <text x="48" y="4" fontSize="13" fill="#f59e0b" fontWeight="900">♪</text>
                {/* Compactor body */}
                <rect x="6" y="10" width="48" height="32" rx="6" fill="#facc15" stroke="#1c1917" strokeWidth="2.2" />
                <rect x="7" y="25" width="46" height="7" fill="#0d9488" />
                {/* Rear hopper */}
                <path d="M0 16 L8 12 V40 L2 40 Z" fill="#eab308" stroke="#1c1917" strokeWidth="2" />
                {/* Cab (right) */}
                <path
                  d="M54 12 H70 Q79 12 81 24 V42 H54 Z"
                  fill="#facc15"
                  stroke="#1c1917"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                {/* Windshield */}
                <path d="M58 16 H68 L74 26 H58 Z" fill="#bae6fd" stroke="#1c1917" strokeWidth="1.8" />
                {/* Headlight */}
                <rect x="77" y="31" width="5" height="6" rx="2" fill="#fef08a" stroke="#1c1917" strokeWidth="1.4" />
                {/* Roof beacon */}
                <circle cx="64" cy="9" r="3.5" fill="#f97316" stroke="#1c1917" strokeWidth="1.5" />
                {/* Wheels */}
                <circle cx="22" cy="44" r="7.5" fill="#1e293b" stroke="#facc15" strokeWidth="2" />
                <circle cx="66" cy="44" r="7.5" fill="#1e293b" stroke="#facc15" strokeWidth="2" />
              </g>
            </g>
          </svg>
        </div>

        {/* 3 Step cards */}
        <ol ref={stepsRef} className="mt-6 grid gap-5 md:grid-cols-3">
          {how.steps.map((step, index) => {
            const Icon = STEP_ICONS[index];
            const isActive = reducedMotion || activeStep === index;
            return (
              <li
                key={step.tag}
                className={`zine-card relative flex flex-col rounded-2xl p-6 transition-transform duration-200 ${
                  isActive
                    ? 'ring-2 ring-amber-400 dark:ring-amber-400/90'
                    : 'opacity-90'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-300/45 px-3 py-1 text-xs font-extrabold tracking-wide text-stone-900 dark:bg-amber-400/20 dark:text-amber-300">
                    {how.stopBadge(index + 1)}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--w-surface-soft)] text-teal-700 dark:text-teal-300">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                </div>
                <p className="mt-4 text-xs font-bold tracking-wider text-[var(--w-ink-muted)]">
                  {step.tag}
                </p>
                <h3 className="mt-1.5 text-lg font-extrabold text-[var(--w-ink)]">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--w-ink-muted)]">
                  {step.body}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
