import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { WelcomeCopy } from './i18n';

interface FlyingBag {
  id: number;
  fill: string;
  tie: string;
  highlight: string;
}

interface HitPop {
  id: number;
  /** Index into the current locale's hitFeedback, so a language switch mid-flight relabels it. */
  feedbackIndex: number;
}

const BAG_PALETTES = [
  { fill: '#38bdf8', tie: '#0284c7', highlight: '#bae6fd' },
  { fill: '#f472b6', tie: '#db2777', highlight: '#fbcfe8' },
  { fill: '#e2e8f0', tie: '#64748b', highlight: '#ffffff' },
] as const;

/** Windows that get Taiwan's classic iron window grilles (鐵窗): x, y, w, h. */
const GRILLE_WINDOWS = [
  [38, 192, 16, 18],
  [180, 160, 18, 20],
  [446, 176, 18, 20],
  [608, 162, 16, 18],
  [716, 172, 18, 20],
] as const;

/** Wall-mounted AC units: x, y. */
const AC_UNITS = [
  [62, 216],
  [150, 164],
  [300, 200],
  [584, 196],
  [760, 160],
] as const;

/** Arcade (騎樓) pillar x positions along the ground floor. */
const ARCADE_PILLARS = [24, 96, 168, 240, 312, 384, 456, 528, 600, 672, 744, 816] as const;

interface HeroSceneProps {
  copy: WelcomeCopy;
  reducedMotion: boolean;
}

export function HeroScene({ copy, reducedMotion }: HeroSceneProps) {
  const [score, setScore] = useState(0);
  const [bags, setBags] = useState<FlyingBag[]>([]);
  const [hits, setHits] = useState<HitPop[]>([]);
  const [throwPulse, setThrowPulse] = useState(0);
  const [lastFeedbackIndex, setLastFeedbackIndex] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const nextIdRef = useRef(1);
  const scoreRef = useRef(0);
  const timersRef = useRef(new Set<number>());
  // The truck stays mounted; the catch bounce is replayed via WAAPI so the
  // wheels, notes and beacon keep animating instead of restarting.
  const truckCatchRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const later = (fn: () => void, ms: number) => {
    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer);
      fn();
    }, ms);
    timersRef.current.add(timer);
  };

  const game = copy.hero.game;
  const lastFeedback =
    lastFeedbackIndex !== null
      ? game.hitFeedback[lastFeedbackIndex % game.hitFeedback.length]
      : '';

  const rankMessage =
    score === 0
      ? game.ranks.idle
      : score < 3
        ? game.ranks.first
        : score < 6
          ? game.ranks.good
          : score < 10
            ? game.ranks.great
            : game.ranks.master;

  const land = (feedbackIndex: number) => {
    scoreRef.current += 1;
    setScore(scoreRef.current);
    setLastFeedbackIndex(feedbackIndex);
    setAnnouncement(game.ariaAnnouncement(scoreRef.current, game.hitFeedback[feedbackIndex]));
  };

  const handleToss = () => {
    // Explicit read-then-write: React Compiler rewrites `ref.current++` as a pre-increment.
    const id = nextIdRef.current;
    nextIdRef.current = id + 1;
    const palette = BAG_PALETTES[(id - 1) % BAG_PALETTES.length];
    const feedbackIndex = (id - 1) % game.hitFeedback.length;

    if (reducedMotion) {
      land(feedbackIndex);
      return;
    }

    setThrowPulse((p) => p + 1);
    setBags((prev) => [...prev.slice(-5), { id, ...palette }]);

    later(() => {
      land(feedbackIndex);
      truckCatchRef.current?.animate(
        [
          { transform: 'translate3d(0, 0, 0) scale(1)' },
          { transform: 'translate3d(0, -5px, 0) scale(1.025, 0.975)', offset: 0.35 },
          { transform: 'translate3d(0, 1.5px, 0) scale(0.99, 1.015)', offset: 0.7 },
          { transform: 'translate3d(0, 0, 0) scale(1)' },
        ],
        { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
      setHits((prev) => [...prev.slice(-3), { id, feedbackIndex }]);
      later(() => setHits((prev) => prev.filter((item) => item.id !== id)), 720);
    }, 520);

    later(() => setBags((prev) => prev.filter((item) => item.id !== id)), 620);
  };

  return (
    <div className="zine-card overflow-hidden rounded-3xl">
      {/* Interactive SVG stage */}
      {/* The scene describes itself once; the toss button below is the single keyboard/AT control. */}
      <p className="sr-only">{copy.hero.sceneAriaLabel}</p>
      <button
        type="button"
        onClick={handleToss}
        tabIndex={-1}
        aria-hidden="true"
        className="group relative block w-full cursor-pointer border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-500"
      >
        {/* The sky above y=84 and the street-lamp margin left of x=90 are cropped. On phones
            a 7:5 window anchored left keeps the yellow truck and the tossers big enough to play;
            from sm up the whole convoy fits. */}
        <svg
          viewBox="90 84 790 306"
          preserveAspectRatio="xMinYMax slice"
          className="block aspect-[7/5] w-full select-none sm:aspect-[790/306]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="sky-light" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fde68a" stopOpacity="0.55" />
              <stop offset="48%" stopColor="#fed7aa" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#fff7ed" />
            </linearGradient>
            <linearGradient id="sky-dark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#091024" />
              <stop offset="55%" stopColor="#12203f" />
              <stop offset="100%" stopColor="#1e3157" />
            </linearGradient>
            <linearGradient id="headlight-cone" x1="1" y1="0.5" x2="0" y2="0.5">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="lamp-glow" cx="50%" cy="40%" r="55%">
              <stop offset="0%" stopColor="#fde047" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
            </radialGradient>
            <clipPath id="scene-clip">
              <rect x="0" y="0" width="880" height="390" />
            </clipPath>
            {/* Floral print for 阿嬤's shirt */}
            <pattern id="w-floral" width="8" height="8" patternUnits="userSpaceOnUse">
              <rect width="8" height="8" fill="#fde68a" />
              <circle cx="2" cy="2" r="1.6" fill="#f43f5e" />
              <circle cx="6" cy="6" r="1.4" fill="#0d9488" />
            </pattern>
          </defs>

          <g clipPath="url(#scene-clip)">
            {/* Sky layers for light & dark themes */}
            <rect x="0" y="0" width="880" height="300" fill="url(#sky-light)" className="svg-light-only" />
            <rect x="0" y="0" width="880" height="300" fill="url(#sky-dark)" className="svg-dark-only" />

            {/* Soft dusk clouds (light mode) */}
            <g className="svg-light-only" fill="#ffffff" fillOpacity="0.55">
              <ellipse cx="320" cy="122" rx="46" ry="12" />
              <ellipse cx="346" cy="116" rx="30" ry="11" />
              <ellipse cx="590" cy="112" rx="50" ry="12" />
              <ellipse cx="620" cy="106" rx="30" ry="10" />
            </g>

            {/* Crescent moon & twinkling stars */}
            <g>
              <g transform="translate(60 54)">
                <circle cx="775" cy="60" r="24" fill="#fef08a" opacity="0.22" className="svg-dark-only" />
                <path
                  d="M783 44a16 16 0 1 0 11 27 13 13 0 1 1-11-27Z"
                  fill="#fde047"
                />
              </g>
              <g className="svg-dark-only" fill="#fef9c3" transform="translate(30 62)">
                <circle cx="88" cy="46" r="2" className="anim-star" />
                <circle cx="242" cy="36" r="2.2" className="anim-star-delayed" />
                <circle cx="388" cy="54" r="1.8" className="anim-star" />
                <circle cx="510" cy="34" r="2.3" className="anim-star-delayed" />
                <circle cx="640" cy="48" r="1.9" className="anim-star" />
                <circle cx="716" cy="32" r="2" className="anim-star-delayed" />
                <circle cx="834" cy="86" r="1.8" className="anim-star" />
              </g>
            </g>

            {/* Distant Taiwan apartment skyline with iconic rooftop water towers */}
            <g className="svg-light-only" fill="#e7d7c1">
              <rect x="18" y="138" width="96" height="150" rx="4" />
              <rect x="132" y="106" width="118" height="182" rx="4" />
              <rect x="268" y="148" width="104" height="140" rx="4" />
              <rect x="394" y="122" width="124" height="166" rx="4" />
              <rect x="536" y="142" width="110" height="146" rx="4" />
              <rect x="664" y="114" width="126" height="174" rx="4" />
              <rect x="802" y="152" width="70" height="136" rx="4" />
              {/* Stainless rooftop water towers */}
              <rect x="160" y="88" width="16" height="14" rx="3" />
              <rect x="164" y="102" width="2" height="4" />
              <rect x="170" y="102" width="2" height="4" />
              <rect x="442" y="104" width="18" height="14" rx="3" />
              <rect x="446" y="118" width="2" height="4" />
              <rect x="454" y="118" width="2" height="4" />
              <rect x="708" y="96" width="16" height="14" rx="3" />
              <rect x="712" y="110" width="2" height="4" />
              <rect x="718" y="110" width="2" height="4" />
            </g>

            <g className="svg-dark-only" fill="#172542">
              <rect x="18" y="138" width="96" height="150" rx="4" />
              <rect x="132" y="106" width="118" height="182" rx="4" />
              <rect x="268" y="148" width="104" height="140" rx="4" />
              <rect x="394" y="122" width="124" height="166" rx="4" />
              <rect x="536" y="142" width="110" height="146" rx="4" />
              <rect x="664" y="114" width="126" height="174" rx="4" />
              <rect x="802" y="152" width="70" height="136" rx="4" />
              {/* Rooftop water towers */}
              <rect x="160" y="88" width="16" height="14" rx="3" fill="#283c63" />
              <rect x="164" y="102" width="2" height="4" fill="#283c63" />
              <rect x="170" y="102" width="2" height="4" fill="#283c63" />
              <rect x="442" y="104" width="18" height="14" rx="3" fill="#283c63" />
              <rect x="446" y="118" width="2" height="4" fill="#283c63" />
              <rect x="454" y="118" width="2" height="4" fill="#283c63" />
              <rect x="708" y="96" width="16" height="14" rx="3" fill="#283c63" />
              <rect x="712" y="110" width="2" height="4" fill="#283c63" />
              <rect x="718" y="110" width="2" height="4" fill="#283c63" />
            </g>

            {/* Warm lit apartment windows & Taiwanese vertical street signs */}
            <g fill="#fde68a" opacity="0.88">
              <rect x="38" y="158" width="16" height="18" rx="2" />
              <rect x="74" y="158" width="16" height="18" rx="2" />
              <rect x="38" y="192" width="16" height="18" rx="2" />
              <rect x="152" y="126" width="18" height="20" rx="2" />
              <rect x="208" y="126" width="18" height="20" rx="2" />
              <rect x="180" y="160" width="18" height="20" rx="2" />
              <rect x="288" y="168" width="16" height="18" rx="2" />
              <rect x="324" y="168" width="16" height="18" rx="2" />
              <rect x="416" y="142" width="18" height="20" rx="2" />
              <rect x="476" y="142" width="18" height="20" rx="2" />
              <rect x="446" y="176" width="18" height="20" rx="2" />
              <rect x="558" y="162" width="16" height="18" rx="2" />
              <rect x="608" y="162" width="16" height="18" rx="2" />
              <rect x="688" y="136" width="18" height="20" rx="2" />
              <rect x="744" y="136" width="18" height="20" rx="2" />
              <rect x="716" y="172" width="18" height="20" rx="2" />
              <rect x="822" y="174" width="18" height="18" rx="2" />
            </g>

            {/* Cute vertical glowing shop signs (iconic Taiwan alley touch) */}
            <g>
              <rect x="114" y="172" width="14" height="44" rx="4" fill="#fb923c" />
              <circle cx="121" cy="184" r="3" fill="#fff7ed" />
              <rect x="118" y="192" width="6" height="16" rx="2" fill="#fff7ed" opacity="0.85" />

              <rect x="520" y="178" width="14" height="42" rx="4" fill="#2dd4bf" />
              <circle cx="527" cy="190" r="3" fill="#f0fdfa" />
              <rect x="524" y="198" width="6" height="14" rx="2" fill="#f0fdfa" opacity="0.85" />
            </g>

            {/* Iron window grilles (鐵窗) and AC units */}
            <g stroke="#64748b" strokeOpacity="0.75" strokeWidth="1.4" fill="none">
              {GRILLE_WINDOWS.map(([x, y, w, h]) => (
                <g key={`grille-${x}-${y}`}>
                  <rect x={x - 2} y={y - 2} width={w + 4} height={h + 4} rx="1.5" />
                  <line x1={x + w / 3} y1={y - 2} x2={x + w / 3} y2={y + h + 2} />
                  <line x1={x + (2 * w) / 3} y1={y - 2} x2={x + (2 * w) / 3} y2={y + h + 2} />
                  <line x1={x - 2} y1={y + h / 2} x2={x + w + 2} y2={y + h / 2} />
                </g>
              ))}
            </g>
            <g>
              {AC_UNITS.map(([x, y]) => (
                <g key={`ac-${x}-${y}`} opacity="0.9">
                  <rect x={x} y={y} width="17" height="12" rx="1.5" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1.2" />
                  <circle cx={x + 6} cy={y + 6} r="3.6" fill="none" stroke="#94a3b8" strokeWidth="1.2" />
                  <line x1={x + 12} y1={y + 3} x2={x + 12} y2={y + 9} stroke="#94a3b8" strokeWidth="1.2" />
                </g>
              ))}
            </g>

            {/* Ground-floor arcade (騎樓) with shopfront glow */}
            <g className="svg-light-only">
              <rect x="0" y="250" width="880" height="34" fill="#dcc7a8" />
              <rect x="0" y="250" width="880" height="6" fill="#cbb390" />
              {ARCADE_PILLARS.map((x, i) => (
                <g key={`arcade-l-${x}`}>
                  {i % 3 !== 1 && <rect x={x + 14} y="260" width="48" height="24" rx="2" fill="#fde68a" opacity="0.55" />}
                  <rect x={x} y="256" width="10" height="28" fill="#c4a882" />
                </g>
              ))}
            </g>
            <g className="svg-dark-only">
              <rect x="0" y="250" width="880" height="34" fill="#111b33" />
              <rect x="0" y="250" width="880" height="6" fill="#0c1428" />
              {ARCADE_PILLARS.map((x, i) => (
                <g key={`arcade-d-${x}`}>
                  {i % 3 !== 1 && <rect x={x + 14} y="260" width="48" height="24" rx="2" fill="#fbbf24" opacity="0.28" />}
                  <rect x={x} y="256" width="10" height="28" fill="#0a1122" />
                </g>
              ))}
            </g>

            {/* Streetlamps */}
            <g>
              {/* Left streetlamp */}
              <ellipse cx="76" cy="212" rx="58" ry="52" fill="url(#lamp-glow)" />
              <path d="M58 290 V182 Q58 168 74 168 H86" fill="none" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
              <rect x="76" y="165" width="18" height="7" rx="3.5" fill="#fde047" />

              {/* Right streetlamp */}
              <ellipse cx="688" cy="212" rx="58" ry="52" fill="url(#lamp-glow)" />
              <path d="M706 290 V182 Q706 168 690 168 H678" fill="none" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
              <rect x="670" y="165" width="18" height="7" rx="3.5" fill="#fde047" />
            </g>

            {/* Sidewalk & curb */}
            <rect x="0" y="284" width="880" height="26" fill="#d6cbb9" className="svg-light-only" />
            <rect x="0" y="284" width="880" height="26" fill="#26344d" className="svg-dark-only" />
            <line x1="0" y1="308" x2="880" y2="308" stroke="#94a3b8" strokeWidth="2" strokeOpacity="0.45" />

            {/* Asphalt street */}
            <rect x="0" y="310" width="880" height="80" fill="#334155" className="svg-light-only" />
            <rect x="0" y="310" width="880" height="80" fill="#0f172a" className="svg-dark-only" />

            {/* Animated scrolling road dashes */}
            <g className="anim-road-dash" stroke="#facc15" strokeWidth="4" strokeLinecap="round" strokeOpacity="0.72">
              <line x1="-48" y1="352" x2="-22" y2="352" />
              <line x1="0" y1="352" x2="26" y2="352" />
              <line x1="48" y1="352" x2="74" y2="352" />
              <line x1="96" y1="352" x2="122" y2="352" />
              <line x1="144" y1="352" x2="170" y2="352" />
              <line x1="192" y1="352" x2="218" y2="352" />
              <line x1="240" y1="352" x2="266" y2="352" />
              <line x1="288" y1="352" x2="314" y2="352" />
              <line x1="336" y1="352" x2="362" y2="352" />
              <line x1="384" y1="352" x2="410" y2="352" />
              <line x1="432" y1="352" x2="458" y2="352" />
              <line x1="480" y1="352" x2="506" y2="352" />
              <line x1="528" y1="352" x2="554" y2="352" />
              <line x1="576" y1="352" x2="602" y2="352" />
              <line x1="624" y1="352" x2="650" y2="352" />
              <line x1="672" y1="352" x2="698" y2="352" />
              <line x1="720" y1="352" x2="746" y2="352" />
              <line x1="768" y1="352" x2="794" y2="352" />
              <line x1="816" y1="352" x2="842" y2="352" />
              <line x1="864" y1="352" x2="890" y2="352" />
            </g>

            {/* ================= YELLOW GARBAGE TRUCK (HERO) ================= */}
            <g className="anim-convoy-in">
              <g ref={truckCatchRef} className="anim-truck-catch">
                <g className="anim-truck-bob">
                  {/* Ground shadow */}
                  <ellipse cx="248" cy="332" rx="138" ry="10" fill="#0f172a" opacity="0.35" />

                  {/* Headlight beam shining left */}
                  <polygon points="116,282 14,254 14,324 116,302" fill="url(#headlight-cone)" />

                  {/* Floating musical notes rising from the PA roof horn */}
                  <g>
                    {/* Note 1: eighth note */}
                    <g transform="translate(174, 168)">
                      <g className="anim-note-a">
                        <ellipse cx="0" cy="12" rx="6" ry="4.4" transform="rotate(-18 0 12)" fill="#f97316" stroke="#1c1917" strokeWidth="1.2" />
                        <path d="M4.8 11 V-8 Q13 -5 15 2" fill="none" stroke="#f97316" strokeWidth="3" strokeLinecap="round" />
                      </g>
                    </g>
                    {/* Note 2: beamed double eighth */}
                    <g transform="translate(212, 160)">
                      <g className="anim-note-b">
                        <ellipse cx="0" cy="14" rx="5.5" ry="4" transform="rotate(-18 0 14)" fill="#2dd4bf" stroke="#1c1917" strokeWidth="1.2" />
                        <ellipse cx="15" cy="11" rx="5.5" ry="4" transform="rotate(-18 15 11)" fill="#2dd4bf" stroke="#1c1917" strokeWidth="1.2" />
                        <path d="M4.5 13 V-5 L19.5 -8 V10" fill="none" stroke="#2dd4bf" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                      </g>
                    </g>
                    {/* Note 3: high coral note */}
                    <g transform="translate(194, 146)">
                      <g className="anim-note-c">
                        <ellipse cx="0" cy="12" rx="5.5" ry="4.2" transform="rotate(-18 0 12)" fill="#fb7185" stroke="#1c1917" strokeWidth="1.2" />
                        <path d="M4.5 11 V-7 Q12 -4 13 2" fill="none" stroke="#fb7185" strokeWidth="2.8" strokeLinecap="round" />
                      </g>
                    </g>
                  </g>

                  {/* Roof PA megaphone speaker */}
                  <g transform="translate(182, 184)">
                    <rect x="6" y="10" width="5" height="9" fill="#475569" />
                    <path d="M0 7 L14 2 L14 15 L0 10 Z" fill="#f8fafc" stroke="#1c1917" strokeWidth="2" strokeLinejoin="round" />
                    <line x1="14" y1="2" x2="14" y2="15" stroke="#0d9488" strokeWidth="2.5" />
                  </g>

                  {/* Flashing amber beacon on cab roof */}
                  <g transform="translate(148, 186)">
                    <circle cx="8" cy="8" r="14" fill="#fbbf24" opacity="0.35" className="anim-beacon" />
                    <rect x="3" y="4" width="10" height="10" rx="5" fill="#f97316" stroke="#1c1917" strokeWidth="2" />
                    <rect x="2" y="12" width="12" height="4" rx="1.5" fill="#334155" />
                  </g>

                  {/* Compactor body */}
                  <rect x="198" y="196" width="124" height="110" rx="10" fill="#facc15" stroke="#1c1917" strokeWidth="2.8" />
                  <rect x="206" y="203" width="108" height="9" rx="4.5" fill="#fef08a" opacity="0.75" />
                  {/* Pressed ribs on the compactor body */}
                  <g stroke="#e0a800" strokeWidth="2.2" strokeLinecap="round">
                    <line x1="228" y1="218" x2="228" y2="240" />
                    <line x1="258" y1="218" x2="258" y2="240" />
                    <line x1="288" y1="218" x2="288" y2="240" />
                  </g>
                  <rect x="200" y="246" width="120" height="17" fill="#0d9488" />
                  <rect x="200" y="263" width="120" height="5" fill="#fef08a" />
                  {/* Music-note emblem: the truck that sings */}
                  <circle cx="260" cy="254" r="15" fill="#ffffff" stroke="#1c1917" strokeWidth="2.2" />
                  <ellipse cx="255.5" cy="259" rx="4.6" ry="3.4" transform="rotate(-18 255.5 259)" fill="#0d9488" />
                  <path d="M259.5 258 V245 Q266 247 267 252" fill="none" stroke="#0d9488" strokeWidth="2.6" strokeLinecap="round" />

                  {/* Rear packer tailgate: rounded top, open hopper mouth at the back */}
                  <path
                    d="M316 198 H338 Q372 200 378 238 L382 300 Q382 306 376 306 L316 306 Z"
                    fill="#facc15"
                    stroke="#1c1917"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  {/* Hydraulic ram */}
                  <line x1="326" y1="212" x2="356" y2="238" stroke="#b45309" strokeWidth="3.2" strokeLinecap="round" />
                  <circle cx="326" cy="212" r="3" fill="#1c1917" />
                  <rect x="318" y="246" width="30" height="17" fill="#0d9488" />
                  {/* Hopper mouth with bags already inside */}
                  <path
                    d="M384 240 L358 242 Q348 243 348 252 L348 276 Q348 284 356 284 L384 284 Z"
                    fill="#1e293b"
                    stroke="#1c1917"
                    strokeWidth="2.6"
                    strokeLinejoin="round"
                  />
                  <path d="M352 284 Q352 268 362 270 Q366 262 374 268 Q380 264 384 270 L384 284 Z" fill="#38bdf8" stroke="#1c1917" strokeWidth="1.6" />
                  <path d="M366 284 Q368 274 376 276 Q382 274 384 279 L384 284 Z" fill="#f472b6" stroke="#1c1917" strokeWidth="1.6" />
                  <path d="M356 241 L384 239" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
                  {/* Sill and hanging food-scrap buckets */}
                  <rect x="344" y="284" width="42" height="8" rx="2" fill="#eab308" stroke="#1c1917" strokeWidth="2" />
                  <g stroke="#1c1917" strokeWidth="1.8">
                    <path d="M350 292 H364 L362 308 H352 Z" fill="#0d9488" />
                    <path d="M368 292 H382 L380 308 H370 Z" fill="#14b8a6" />
                  </g>
                  {/* Rear reflectors */}
                  <g fill="#f97316">
                    <rect x="326" y="276" width="10" height="5" rx="1.5" />
                    <rect x="326" y="285" width="10" height="5" rx="1.5" />
                  </g>

                  {/* Cab (left front) */}
                  <path
                    d="M122 252 Q124 206 154 204 L198 204 L198 306 L120 306 Q114 306 114 298 L114 266 Q114 256 122 252 Z"
                    fill="#facc15"
                    stroke="#1c1917"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  {/* Windshield & side window */}
                  <path
                    d="M131 248 Q134 218 156 216 L186 216 L186 250 Z"
                    fill="#bae6fd"
                    stroke="#1c1917"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  {/* Friendly driver silhouette */}
                  <circle cx="164" cy="233" r="8" fill="#1e293b" />
                  <path d="M153 250 Q164 240 175 250" fill="#334155" />
                  {/* Cab stripe & door handle */}
                  <rect x="116" y="264" width="80" height="10" fill="#0d9488" />
                  <rect x="174" y="256" width="12" height="3.5" rx="1.5" fill="#1c1917" />
                  {/* Bright headlight */}
                  <rect x="112" y="278" width="11" height="14" rx="4" fill="#fef08a" stroke="#1c1917" strokeWidth="2" />
                  {/* Front bumper */}
                  <rect x="108" y="298" width="22" height="10" rx="4" fill="#334155" stroke="#1c1917" strokeWidth="2" />
                  {/* Chassis beam */}
                  <rect x="128" y="302" width="222" height="10" rx="4" fill="#1e293b" />
                </g>

                {/* Spinning wheels (outside idle bob so they stay grounded on asphalt!) */}
                <g transform="translate(158, 314)">
                  <g className="anim-wheel-ccw">
                    <circle cx="0" cy="0" r="20" fill="#1e293b" stroke="#0f172a" strokeWidth="3" />
                    <circle cx="0" cy="0" r="10" fill="#facc15" stroke="#1c1917" strokeWidth="2" />
                    <line x1="-8" y1="0" x2="8" y2="0" stroke="#1c1917" strokeWidth="2.2" />
                    <line x1="0" y1="-8" x2="0" y2="8" stroke="#1c1917" strokeWidth="2.2" />
                  </g>
                </g>
                <g transform="translate(292, 314)">
                  <g className="anim-wheel-ccw">
                    <circle cx="0" cy="0" r="20" fill="#1e293b" stroke="#0f172a" strokeWidth="3" />
                    <circle cx="0" cy="0" r="10" fill="#facc15" stroke="#1c1917" strokeWidth="2" />
                    <line x1="-8" y1="0" x2="8" y2="0" stroke="#1c1917" strokeWidth="2.2" />
                    <line x1="0" y1="-8" x2="0" y2="8" stroke="#1c1917" strokeWidth="2.2" />
                  </g>
                </g>
              </g>
            </g>

            {/* ================= 阿伯 QUEUEING WITH HIS BOTTLES ================= */}
            <g transform="translate(488, 312) scale(0.9)">
              <ellipse cx="0" cy="1" rx="16" ry="4" fill="#0f172a" opacity="0.2" />
              <path d="M-5 -22 L-7 -4" fill="none" stroke="#1c1917" strokeWidth="9.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M-5 -22 L-7 -4" fill="none" stroke="#fed7aa" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M5 -22 L7 -4" fill="none" stroke="#1c1917" strokeWidth="9.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5 -22 L7 -4" fill="none" stroke="#fed7aa" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
              <ellipse cx="-8" cy="-2" rx="6.5" ry="3.2" fill="#38bdf8" stroke="#1c1917" strokeWidth="1.5" />
                <path d="M-11 -3.5 h6" stroke="#ffffff" strokeWidth="1.6" />
              <ellipse cx="8" cy="-2" rx="6.5" ry="3.2" fill="#38bdf8" stroke="#1c1917" strokeWidth="1.5" />
                <path d="M5 -3.5 h6" stroke="#ffffff" strokeWidth="1.6" />
              {/* Shorts and white undershirt (汗衫) */}
              <path d="M-12 -30 H12 V-20 H-12 Z" fill="#475569" stroke="#1c1917" strokeWidth="2.2" />
              <path
                d="M-11 -54 Q-6 -50 -5 -54 H5 Q6 -50 11 -54 Q18 -44 16 -32 Q15 -28 10 -28 H-10 Q-15 -28 -16 -32 Q-18 -44 -11 -54 Z"
                fill="#f8fafc"
                stroke="#1c1917"
                strokeWidth="2.2"
              />
              <path d="M-11 -50 Q-17 -40 -20 -34" fill="none" stroke="#1c1917" strokeWidth="8.9" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M-11 -50 Q-17 -40 -20 -34" fill="none" stroke="#fed7aa" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
              {/* Clear bag of bottles for the recycling truck */}
              <g transform="translate(-34, -38)">
                <path d="M2 4 Q2 0 8 0 Q14 0 14 4 L16 18 Q16 22 8 22 Q0 22 0 18 Z" fill="#e0f2fe" fillOpacity="0.9" stroke="#1c1917" strokeWidth="1.8" />
                <rect x="4" y="7" width="3.5" height="11" rx="1.5" fill="#22c55e" />
                <rect x="9" y="5" width="3.5" height="13" rx="1.5" fill="#38bdf8" />
              </g>
              <circle cx="0" cy="-64" r="10" fill="#fed7aa" stroke="#1c1917" strokeWidth="2.2" />
              <path d="M-10 -66 Q-11 -72 -7 -73 M10 -66 Q11 -72 7 -73" fill="none" stroke="#57534e" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="-5" cy="-64" r="1.5" fill="#1c1917" />
              <circle cx="2" cy="-64" r="1.5" fill="#1c1917" />
              <path d="M-6 -59 Q-2 -56 2 -59" fill="none" stroke="#1c1917" strokeWidth="1.4" strokeLinecap="round" />
            </g>

            {/* ================= 阿嬤 TOSSING HER BAG ================= */}
            <g transform="translate(444, 312)">
              <ellipse cx="0" cy="1" rx="16" ry="4" fill="#0f172a" opacity="0.2" />
              <path d="M-5 -24 L-7 -4" fill="none" stroke="#1c1917" strokeWidth="10.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M-5 -24 L-7 -4" fill="none" stroke="#f9a8d4" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M5 -24 L8 -4" fill="none" stroke="#1c1917" strokeWidth="10.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5 -24 L8 -4" fill="none" stroke="#f9a8d4" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
              <ellipse cx="-8" cy="-2" rx="6.5" ry="3.2" fill="#38bdf8" stroke="#1c1917" strokeWidth="1.5" />
                <path d="M-11 -3.5 h6" stroke="#ffffff" strokeWidth="1.6" />
              <ellipse cx="9" cy="-2" rx="6.5" ry="3.2" fill="#38bdf8" stroke="#1c1917" strokeWidth="1.5" />
                <path d="M6 -3.5 h6" stroke="#ffffff" strokeWidth="1.6" />
              {/* Floral blouse */}
              <path
                d="M-13 -48 Q-13 -54 -6 -54 H6 Q13 -54 13 -48 L15 -24 Q15 -20 10 -20 H-10 Q-15 -20 -15 -24 Z"
                fill="url(#w-floral)"
                stroke="#1c1917"
                strokeWidth="2.2"
              />
              {/* Throwing arm holding the bag (swings on each toss) */}
              <g key={`arm-${throwPulse}`} className={throwPulse > 0 ? 'anim-neighbor-arm' : undefined}>
                <path d="M-9 -46 Q-18 -54 -20 -64" fill="none" stroke="#1c1917" strokeWidth="8.9" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M-9 -46 Q-18 -54 -20 -64" fill="none" stroke="#fed7aa" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
                <g transform="translate(-22, -72) scale(0.85)">
                  <path d="M-3 -9 L-7 -17 L0 -12 L4 -18 L6 -9 Z" fill="#db2777" stroke="#1c1917" strokeWidth="1.6" strokeLinejoin="round" />
                  <path d="M-9 -6 Q-9 -11 0 -11 Q9 -11 9 -6 L12 7 Q12 13 0 13 Q-12 13 -12 7 Z" fill="#f472b6" stroke="#1c1917" strokeWidth="2" />
                  <path d="M-5 -4 Q-6 2 -4 6" fill="none" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
                </g>
              </g>
              <circle cx="0" cy="-64" r="10" fill="#fed7aa" stroke="#1c1917" strokeWidth="2.2" />
              {/* Permed curls */}
              <g fill="#78716c" stroke="#1c1917" strokeWidth="1.6">
                <circle cx="-8" cy="-70" r="4.5" />
                <circle cx="-2" cy="-75" r="4.8" />
                <circle cx="5" cy="-74" r="4.6" />
                <circle cx="10" cy="-68" r="4.2" />
                <circle cx="9" cy="-61" r="3.6" />
              </g>
              {/* Reading glasses and a determined smile */}
              <circle cx="-5" cy="-63" r="3" fill="none" stroke="#1c1917" strokeWidth="1.4" />
              <circle cx="2" cy="-63" r="3" fill="none" stroke="#1c1917" strokeWidth="1.4" />
              <path d="M-2 -63 h1" stroke="#1c1917" strokeWidth="1.4" />
              <path d="M-5 -57 Q-2 -55 1 -57" fill="none" stroke="#1c1917" strokeWidth="1.4" strokeLinecap="round" />
            </g>

            {/* ================= RECYCLING TRUCK SIDEKICK ================= */}
            <g className="anim-convoy-in">
              <g className="anim-truck-bob-delayed">
                <ellipse cx="590" cy="332" rx="84" ry="8" fill="#0f172a" opacity="0.3" />

                {/* Cargo stacked on flatbed: cardboard + recycling crates */}
                <g>
                  {/* Tied brown cardboard stack */}
                  <rect x="576" y="232" width="44" height="36" rx="4" fill="#d97706" stroke="#1c1917" strokeWidth="2.2" />
                  <line x1="576" y1="244" x2="620" y2="244" stroke="#92400e" strokeWidth="2" />
                  <line x1="576" y1="256" x2="620" y2="256" stroke="#92400e" strokeWidth="2" />
                  <line x1="598" y1="232" x2="598" y2="268" stroke="#fef3c7" strokeWidth="2" />
                  {/* Blue bottle crate */}
                  <rect x="624" y="238" width="34" height="30" rx="4" fill="#0ea5e9" stroke="#1c1917" strokeWidth="2.2" />
                  <rect x="630" y="226" width="7" height="13" rx="2" fill="#bae6fd" stroke="#1c1917" strokeWidth="1.6" />
                  <rect x="641" y="229" width="7" height="10" rx="2" fill="#86efac" stroke="#1c1917" strokeWidth="1.6" />
                </g>

                {/* Flatbed rail */}
                <rect x="568" y="264" width="100" height="40" rx="6" fill="#ffffff" stroke="#1c1917" strokeWidth="2.5" />
                <rect x="570" y="278" width="96" height="12" fill="#0d9488" />

                {/* White recycling cab */}
                <path
                  d="M510 256 Q513 222 536 220 L568 220 L568 304 L508 304 Q504 304 504 298 L504 268 Q504 259 510 256 Z"
                  fill="#f8fafc"
                  stroke="#1c1917"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                {/* Cab window */}
                <path
                  d="M517 254 Q520 231 536 230 L558 230 L558 256 Z"
                  fill="#bae6fd"
                  stroke="#1c1917"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <circle cx="542" cy="244" r="6" fill="#1e293b" />
                {/* Cab teal stripe & headlight */}
                <rect x="506" y="278" width="60" height="10" fill="#0d9488" />
                <rect x="502" y="284" width="8" height="10" rx="3" fill="#fef08a" stroke="#1c1917" strokeWidth="1.8" />
                {/* Mini roof beacon */}
                <rect x="536" y="210" width="9" height="9" rx="4.5" fill="#14b8a6" stroke="#1c1917" strokeWidth="1.8" className="anim-beacon" />
              </g>

              {/* Recycling truck wheels */}
              <g transform="translate(538, 314)">
                <g className="anim-wheel-ccw">
                  <circle cx="0" cy="0" r="16" fill="#1e293b" stroke="#0f172a" strokeWidth="2.5" />
                  <circle cx="0" cy="0" r="7.5" fill="#e2e8f0" stroke="#1c1917" strokeWidth="1.8" />
                  <line x1="-6" y1="0" x2="6" y2="0" stroke="#1c1917" strokeWidth="2" />
                </g>
              </g>
              <g transform="translate(636, 314)">
                <g className="anim-wheel-ccw">
                  <circle cx="0" cy="0" r="16" fill="#1e293b" stroke="#0f172a" strokeWidth="2.5" />
                  <circle cx="0" cy="0" r="7.5" fill="#e2e8f0" stroke="#1c1917" strokeWidth="1.8" />
                  <line x1="-6" y1="0" x2="6" y2="0" stroke="#1c1917" strokeWidth="2" />
                </g>
              </g>
            </g>

            {/* ================= 10 PM NIGHT SCOOTER CHASER ================= */}
            <g className="anim-scooter-in">
              <g className="anim-truck-bob">
                <ellipse cx="772" cy="332" rx="52" ry="7" fill="#0f172a" opacity="0.3" />
                {/* Glowing scooter headlight beam */}
                <polygon points="732,262 666,246 666,294 732,276" fill="url(#headlight-cone)" />

                {/* Rider in a white half helmet, eyes on the truck ahead */}
                <g transform="translate(761, 230)">
                  <path d="M-4 26 L-20 27" fill="none" stroke="#1c1917" strokeWidth="8.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M-4 26 L-20 27" fill="none" stroke="#38bdf8" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                  <rect x="-10" y="16" width="20" height="26" rx="8" fill="#38bdf8" stroke="#1c1917" strokeWidth="2.2" />
                  <circle cx="0" cy="8" r="10" fill="#fed7aa" stroke="#1c1917" strokeWidth="2.2" />
                  <path d="M-11 6 Q-11 -6 0 -6 Q11 -6 11 6 Z" fill="#f8fafc" stroke="#1c1917" strokeWidth="2.2" strokeLinejoin="round" />
                  <line x1="-12" y1="6" x2="12" y2="6" stroke="#1c1917" strokeWidth="2.2" strokeLinecap="round" />
                  <circle cx="-5" cy="10" r="1.5" fill="#1c1917" />
                  <path d="M-6 14 Q-3 16 0 14" fill="none" stroke="#1c1917" strokeWidth="1.3" strokeLinecap="round" />
                </g>

                {/* Passenger in a pink half helmet, waving the bag they came to deliver */}
                <g transform="translate(789, 226)">
                  <rect x="-10" y="16" width="20" height="26" rx="8" fill="#fbbf24" stroke="#1c1917" strokeWidth="2.2" />
                  <path d="M6 22 Q14 14 18 4" fill="none" stroke="#1c1917" strokeWidth="8.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M6 22 Q14 14 18 4" fill="none" stroke="#fbbf24" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                  <g transform="translate(20, -6) scale(0.8)">
                    <path d="M-3 -9 L-7 -17 L0 -12 L4 -18 L6 -9 Z" fill="#db2777" stroke="#1c1917" strokeWidth="1.6" strokeLinejoin="round" />
                    <path d="M-9 -6 Q-9 -11 0 -11 Q9 -11 9 -6 L12 7 Q12 13 0 13 Q-12 13 -12 7 Z" fill="#f472b6" stroke="#1c1917" strokeWidth="2" />
                  </g>
                  <circle cx="0" cy="8" r="10" fill="#fed7aa" stroke="#1c1917" strokeWidth="2.2" />
                  <path d="M-11 6 Q-11 -6 0 -6 Q11 -6 11 6 Z" fill="#f9a8d4" stroke="#1c1917" strokeWidth="2.2" strokeLinejoin="round" />
                  <line x1="-12" y1="6" x2="12" y2="6" stroke="#1c1917" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M-7 10 Q-5 8 -3 10" fill="none" stroke="#1c1917" strokeWidth="1.3" strokeLinecap="round" />
                  <path d="M-6 13 Q-3.5 17 -1 13 Z" fill="#9f1239" />
                </g>

                {/* Scooter body */}
                <path
                  d="M730 260 L744 256 L752 296 L798 296 Q816 296 820 278 L780 276 L760 288 L748 256 Z"
                  fill="#fb7185"
                  stroke="#1c1917"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                {/* Seat */}
                <rect x="758" y="270" width="52" height="10" rx="5" fill="#1e293b" stroke="#1c1917" strokeWidth="2" />
                {/* Scooter headlight */}
                <circle cx="732" cy="264" r="5.5" fill="#fef08a" stroke="#1c1917" strokeWidth="2" />
                {/* Little wind speed lines */}
                <g stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" opacity="0.65">
                  <line x1="830" y1="274" x2="850" y2="274" />
                  <line x1="836" y1="286" x2="862" y2="286" />
                </g>
              </g>

              {/* Scooter wheels */}
              <g transform="translate(740, 314)">
                <g className="anim-wheel-ccw">
                  <circle cx="0" cy="0" r="14" fill="#1e293b" stroke="#0f172a" strokeWidth="2.5" />
                  <circle cx="0" cy="0" r="6" fill="#f8fafc" stroke="#1c1917" strokeWidth="1.6" />
                  <line x1="-5" y1="0" x2="5" y2="0" stroke="#1c1917" strokeWidth="1.8" />
                </g>
              </g>
              <g transform="translate(806, 314)">
                <g className="anim-wheel-ccw">
                  <circle cx="0" cy="0" r="14" fill="#1e293b" stroke="#0f172a" strokeWidth="2.5" />
                  <circle cx="0" cy="0" r="6" fill="#f8fafc" stroke="#1c1917" strokeWidth="1.6" />
                  <line x1="-5" y1="0" x2="5" y2="0" stroke="#1c1917" strokeWidth="1.8" />
                </g>
              </g>
            </g>

            {/* ================= FLYING PARABOLIC BAGS ================= */}
            {bags.map((bag) => (
              <g key={bag.id} transform="translate(422, 250)">
                <g className="anim-bag-x">
                  <g className="anim-bag-y">
                    {/* Bag ears */}
                    <path d="M-3 -9 L-7 -17 L0 -12 L4 -18 L6 -9 Z" fill={bag.tie} stroke="#1c1917" strokeWidth="1.6" strokeLinejoin="round" />
                    {/* Tied bag body */}
                    <path
                      d="M-9 -6 Q-9 -11 0 -11 Q9 -11 9 -6 L12 7 Q12 13 0 13 Q-12 13 -12 7 Z"
                      fill={bag.fill}
                      stroke="#1c1917"
                      strokeWidth="2.2"
                    />
                    {/* Shine */}
                    <path d="M-5 -4 Q-6 2 -4 6" fill="none" stroke={bag.highlight} strokeWidth="2.2" strokeLinecap="round" />
                  </g>
                </g>
              </g>
            ))}

            {/* ================= SPARKLE & +1 HIT POPUPS ================= */}
            {hits.map((hit) => (
              <g key={hit.id} transform="translate(364, 226)">
                <g className="anim-sparkle">
                  {/* Starburst */}
                  <path
                    d="M0 -18 L3 -7 L14 -10 L6 -1 L15 7 L4 5 L0 16 L-4 5 L-15 7 L-6 -1 L-14 -10 L-3 -7 Z"
                    fill="#facc15"
                    stroke="#1c1917"
                    strokeWidth="1.8"
                  />
                  <rect x="-38" y="-44" width="76" height="24" rx="12" fill="#1c1917" />
                  <text
                    x="0"
                    y="-28"
                    textAnchor="middle"
                    fill="#facc15"
                    fontSize="12"
                    fontWeight="800"
                  >
                    +1 {game.hitFeedback[hit.feedbackIndex]}
                  </text>
                </g>
              </g>
            ))}
          </g>
        </svg>
      </button>

      {/* Interactive micro-game HUD bar */}
      <div className="flex flex-col gap-3 border-t border-[var(--w-border)] bg-[var(--w-surface-soft)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-[var(--w-ink)]">{game.prompt}</p>
          <p className="mt-0.5 text-xs text-[var(--w-ink-muted)] sm:text-sm">
            {reducedMotion && score > 0 && lastFeedback ? `${lastFeedback} · ${rankMessage}` : rankMessage}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
          <div
            className="zine-pill inline-flex items-center gap-1.5 rounded-full bg-[var(--w-surface)] px-3.5 py-2 text-sm font-bold tabular-nums text-[var(--w-ink)]"
          >
            <Sparkles className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <span>{game.scoreLabel(score)}</span>
          </div>

          <button
            type="button"
            onClick={handleToss}
            className="zine-button-primary inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2 text-sm font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
          >
            <span aria-hidden="true">🛍️</span>
            <span>{game.tossButton}</span>
          </button>
        </div>

        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
        </span>
      </div>
    </div>
  );
}
