import React, { useState, useMemo, useEffect, useLayoutEffect, useRef } from "react";
import { motion, useAnimationFrame, AnimatePresence } from "framer-motion";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Play, RefreshCw, AlertTriangle, CheckCircle2, Pause, Calculator, X, Zap, GraduationCap, Sparkles, ChevronRight, ChevronDown, HelpCircle, Menu } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useTranslation, Trans } from "react-i18next";
import LanguageToggle from "@/components/LanguageToggle";
import { formatNumber, toLocaleDigits } from "@/lib/format";

// KaTeX imports
import 'katex/dist/katex.min.css';
import { InlineMath, BlockMath } from 'react-katex';

// Realistic tiger limits: top sprint speed and max chase distance
const V_TIGER_MAX = 25;   // m/s (~90 km/h)
const S_TIGER_MAX = 500;  // m (max distance a tiger can sustain a sprint)

// Quick presets for the guide modal (s0 = initial gap, v = deer velocity, a = tiger acceleration)
const PRESETS = [
  { key: "p1", s0: 100, v: 10, a: 5 },
  { key: "p2", s0: 150, v: 27, a: 4 },
  { key: "p3", s0: 40, v: 20, a: 8 },
  { key: "p4", s0: 300, v: 23, a: 2 },
] as const;

const PRESET_SLUGS: Record<string, (typeof PRESETS)[number]["key"]> = {
  "easy-catch": "p1",
  "speedy-escape": "p2",
  "thriller-chase": "p3",
  "endurance-test": "p4",
};

const initialQuery: { s0: number; v: number; a: number; openSolution: boolean } = (() => {
  const params = new URLSearchParams(window.location.search);
  const clamp = (keys: string[], def: number, min: number, max: number) => {
    for (const key of keys) {
      const raw = parseFloat(params.get(key) ?? "");
      if (Number.isFinite(raw)) return Math.min(max, Math.max(min, raw));
    }
    return def;
  };
  const presetSlug = params.get("preset");
  const presetKey = presetSlug ? (PRESET_SLUGS[presetSlug] ?? presetSlug) : null;
  const preset = PRESETS.find((p) => p.key === presetKey);
  return {
    s0: preset?.s0 ?? clamp(["gap", "s0"], 150, 0, 300),
    v: preset?.v ?? clamp(["deer", "v"], 15, 5, 40),
    a: preset?.a ?? clamp(["tiger", "a"], 4, 0.5, 10),
    openSolution: params.get("section") === "solution",
  };
})();

export default function Home() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const bn = lang.startsWith("bn") ? "bn" : "";
  const fmt = (n: number, decimals = 0) => formatNumber(n, lang, decimals);
  const [s0, setS0] = useState(initialQuery.s0);
  const [v, setV] = useState(initialQuery.v);
  const [a, setA] = useState(initialQuery.a);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showSolution, setShowSolution] = useState(initialQuery.openSolution);
  const lastUpdate = useRef<number | null>(null);

  // Measure container width for responsive scaling
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  // Measure synchronously before first paint so the sim never renders/plays
  // with a degenerate 0px scale (which caused a sudden "zoom out" jump).
  useLayoutEffect(() => {
    if (containerRef.current) {
      setContainerWidth(containerRef.current.clientWidth);
    }
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Guide Modal State
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem('kis-tour-seen')) {
      const id = setTimeout(() => setShowGuide(true), 800);
      return () => clearTimeout(id);
    }
  }, []);

  useEffect(() => {
    document.body.style.overflow = showGuide ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [showGuide]);

  const closeGuide = () => {
    setShowGuide(false);
    localStorage.setItem('kis-tour-seen', 'true');
  };

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setS0(preset.s0);
    setV(preset.v);
    setA(preset.a);
    closeGuide();
  };

  useEffect(() => {
    if (!showGuide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeGuide();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showGuide]);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);
  const math = useMemo(() => {
    const G = s0;
    const discriminant = (v * v) + (2 * a * G);

    // Time & distance for the tiger to reach its max speed
    const t_acc = V_TIGER_MAX / a;
    const s_acc = 0.5 * a * t_acc * t_acc;

    // Time when the tiger hits its endurance limit and gives up (escape cases)
    const giveUpTime = s_acc >= S_TIGER_MAX
      ? Math.sqrt((2 * S_TIGER_MAX) / a)
      : t_acc + (S_TIGER_MAX - s_acc) / V_TIGER_MAX;

    let caught = false;
    let total_time = -1;
    let capture_dist = -1;
    let catchPhase: 'accel' | 'const' = 'accel';
    let escapeReason: 'tooFast' | 'tooFar' | null = null;
    let t_uniform = -1;

    if (v >= V_TIGER_MAX) {
      escapeReason = 'tooFast';
    } else {
      // Uniform-acceleration catch time (idealized, ignoring the speed cap)
      t_uniform = (v + Math.sqrt(discriminant)) / a;

      if (t_uniform <= t_acc) {
        // Tiger catches while still accelerating
        caught = true;
        total_time = t_uniform;
        capture_dist = 0.5 * a * t_uniform * t_uniform;
      } else {
        // Tiger reaches V_TIGER_MAX, then continues at constant speed
        // s_acc + V_TIGER_MAX*(t - t_acc) = s0 + v*t  =>  t = (s0 + V^2/2a)/(V - v)
        const t_const = (s0 + (V_TIGER_MAX * V_TIGER_MAX) / (2 * a)) / (V_TIGER_MAX - v);
        total_time = t_const;
        capture_dist = s0 + v * t_const;
        caught = total_time <= 60 && capture_dist <= S_TIGER_MAX;
        catchPhase = 'const';
        if (!caught) escapeReason = 'tooFar';
      }
    }

    return { G, discriminant, t_acc, s_acc, t_uniform, total_time, capture_dist, caught, catchPhase, escapeReason, giveUpTime };
  }, [s0, v, a]);

  const simMaxTime = math.caught ? math.total_time : math.giveUpTime;
  const playbackSeconds = 10;
  const timeScale = Math.max(simMaxTime / playbackSeconds, 1);

  useAnimationFrame((time) => {
    if (!isPlaying) return;
    if (!lastUpdate.current) lastUpdate.current = time;

    const delta = (time - lastUpdate.current) / 1000;
    lastUpdate.current = time;

    let finished = false;
    setCurrentTime(prev => {
      const next = prev + delta * timeScale;
      if (next >= simMaxTime) {
        finished = true;
        return simMaxTime;
      }
      return next;
    });

    if (finished) {
      setIsPlaying(false);
      setShowSolution(true);
    }
  });

  const handlePlay = () => {
    if (!containerWidth) return;
    setIsPlaying(true);
    setCurrentTime(0);
    setShowSolution(false);
    lastUpdate.current = null;
  };

  const handlePause = () => {
    setIsPlaying(false);
  };

  const resetSim = () => {
    setIsPlaying(false);
    setCurrentTime(0);
    setShowSolution(false);
    lastUpdate.current = null;
  };

  useEffect(() => {
    setCurrentTime(0);
    lastUpdate.current = null;
    setShowSolution(false);
    if (containerWidth > 0) {
      setIsPlaying(true);
    }
  }, [s0, v, a, containerWidth]);

  const simFinished = !isPlaying && currentTime >= simMaxTime;

  useEffect(() => {
    const next = new URLSearchParams();
    next.set("gap", String(s0));
    next.set("deer", String(v));
    next.set("tiger", String(a));
    if (simFinished) next.set("result", math.caught ? "caught" : "escaped");
    if (showSolution) next.set("section", "solution");
    window.history.replaceState(null, "", `${window.location.pathname}?${next.toString()}`);
  }, [s0, v, a, showSolution, math.caught, simFinished]);

  const isAtCatch = math.caught && currentTime >= math.total_time;

  // Camera shake keyframes fired once at the moment of the catch
  const shake = useMemo(
    () => ({ x: isAtCatch ? [0, -9, 8, -6, 4, -2, 0] : 0 }),
    [isAtCatch]
  );

  const tigerPos = (t: number) => t <= math.t_acc
    ? 0.5 * a * t * t
    : math.s_acc + V_TIGER_MAX * (t - math.t_acc);

  const tigerCurrentPos = isAtCatch
    ? math.capture_dist
    : Math.min(tigerPos(currentTime), S_TIGER_MAX);

  const deerCurrentPos = isAtCatch
    ? math.capture_dist
    : (s0 + v * currentTime);

  // Scaling Logic: Map physics distance to screen pixels
  const leftMargin = containerWidth < 768 ? 60 : 240;  // Space for sprites near the left edge
  const rightMargin = 20;
  const usableWidth = Math.max(containerWidth - leftMargin - rightMargin, 100);

  // Full chase range (used to bound the camera window). Extra margin beyond the
  // actual chase lets the camera center the catch instead of pinning it to the
  // right edge (which looked like a "zoom out").
  const simDuration = (math.caught ? math.total_time : math.giveUpTime) * 1.35;
  const maxDeerDist = s0 + v * simDuration;
  const maxTigerDist = Math.min(tigerPos(simDuration), S_TIGER_MAX);
  const maxPhysicsDist = Math.max(maxDeerDist, maxTigerDist, 100);

  // Chase camera: zoom scales with the current gap so the animals keep a
  // consistent on-screen size and the catch converges smoothly (no "zoom
  // out/in"). The background pans with the camera for visible motion.
  const gap = Math.max(deerCurrentPos - tigerCurrentPos, 30);
  const viewMeters = Math.min(Math.max(gap * 1.5, 220), maxPhysicsDist);
  const mid = (tigerCurrentPos + deerCurrentPos) / 2;
  const viewStart = Math.max(0, Math.min(mid - viewMeters / 2, maxPhysicsDist - viewMeters));
  const scale = usableWidth / viewMeters;

  // World pan (px): how far the background scrolls to follow the camera
  const worldPx = leftMargin - viewStart * scale;

  // Background world is padded so it always covers the canvas while panning
  const minViewMeters = 220;
  const maxScrollPx = (maxPhysicsDist - minViewMeters) * (usableWidth / minViewMeters);
  const worldPad = leftMargin + maxScrollPx;
  const worldWidth = containerWidth + 2 * worldPad;
  const treeCount = Math.max(1, Math.ceil(worldWidth / 700));
  const grassCount = Math.max(1, Math.ceil(worldWidth / 800));

  // Coordinate helper
  const getX = (pos: number) => leftMargin + (pos - viewStart) * scale;

  const guideFeatures = [
    { icon: Zap, titleKey: "guide.f1_title", descKey: "guide.f1_desc" },
    { icon: GraduationCap, titleKey: "guide.f2_title", descKey: "guide.f2_desc" },
    { icon: Sparkles, titleKey: "guide.f3_title", descKey: "guide.f3_desc" },
    { icon: Play, titleKey: "guide.f4_title", descKey: "guide.f4_desc" },
  ];

  return (
    <div className="min-h-screen bg-gray-50 text-ten-ink font-sans selection:bg-ten-red/10">
      {/* Guide Modal */}
      <AnimatePresence>
        {showGuide && (
          <motion.div
            className="fixed inset-0 z-[999] flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeGuide} />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', damping: 24, stiffness: 300 }}
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
            >
              {/* Red header */}
              <div
                className="relative px-6 pt-8 pb-7 text-center text-white shrink-0"
                style={{ background: "linear-gradient(135deg, #9f0712 0%, #c40018 40%, #E8001D 75%, #fb2c3f 100%)" }}
              >
                <button
                  onClick={closeGuide}
                  aria-label="Close"
                  className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
                <h2 className={`text-2xl font-black tracking-tight ${bn}`}>{t("guide.title")}</h2>
                <p className={`mt-2 text-sm text-white/85 ${bn}`}>{t("guide.subtitle")}</p>
              </div>

              {/* Body */}
              <div className={`flex-1 overflow-y-auto p-5 md:p-6 space-y-5 ${bn}`}>
                <h3 className="text-base font-extrabold">{t("guide.whatTitle")}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {guideFeatures.map(({ icon: Icon, titleKey, descKey }) => (
                    <div key={titleKey} className="flex items-start gap-3 p-4 rounded-2xl bg-gray-50 border border-gray-100">
                      <div className="w-10 h-10 shrink-0 rounded-xl bg-white border border-gray-100 shadow-sm flex items-center justify-center">
                        <Icon className="w-5 h-5 text-ten-red" />
                      </div>
                      <div>
                        <p className="text-sm font-bold leading-snug">{t(titleKey)}</p>
                        <p className="text-xs text-gray-500 leading-relaxed mt-0.5">{t(descKey)}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <h3 className="text-base font-extrabold">{t("guide.presetsTitle")}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.key}
                      onClick={() => applyPreset(preset)}
                      className="text-left p-4 rounded-2xl bg-white border border-gray-200 hover:border-ten-red/50 hover:bg-ten-red/[0.03] active:scale-[0.98] transition-all"
                    >
                      <p className="text-sm font-bold leading-snug">{t(`guide.${preset.key}_title`)}</p>
                      <p className="text-xs text-gray-500 leading-relaxed mt-1">{t(`guide.${preset.key}_desc`)}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* CTA */}
              <div className="p-5 pt-0 md:p-6 md:pt-0 shrink-0">
                <button
                  onClick={closeGuide}
                  className={`w-full h-12 rounded-2xl bg-ten-red hover:bg-[#b80016] active:scale-[0.99] transition-all text-white font-extrabold text-base flex items-center justify-center gap-1.5 shadow-lg shadow-ten-red/25 ${bn}`}
                >
                  {t("guide.cta")}
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="max-w-6xl mx-auto p-4 md:p-8 space-y-4 md:space-y-6">

        {/* Compact Sticky Header */}
        <header className="sticky top-0 z-40 flex items-center justify-between gap-3 py-2.5 px-4 md:px-8 -mx-4 md:-mx-8 border-b border-ten-red/10 bg-white/85 backdrop-blur-xl">
          <div className="flex items-center gap-2 md:gap-3 min-w-0">
            <img 
              src="https://cdn.10minuteschool.com/images/svg/Origin%20Labs%20Black.svg" 
              alt="Origin Labs Logo" 
              className="h-5 w-auto object-contain shrink-0" 
            />
            <h1 className={`text-base md:text-xl font-bold tracking-tight ${bn}`}>{t("header.title")}</h1>
            <div className="h-5 w-px bg-gray-200 hidden sm:block shrink-0" />
          </div>
          <nav aria-label={t("header.title")} className="flex items-center gap-2 shrink-0">
            <Button
              onClick={() => setShowGuide(true)}
              variant="outline"
              size="sm"
              aria-label={t("guide.open")}
              className={`hidden sm:inline-flex h-8 rounded-full border-gray-300 hover:border-ten-red hover:text-ten-red text-xs ${bn}`}
            >
              <HelpCircle className="w-4 h-4 mr-1.5" /> {t("guide.open")}
            </Button>
            <div className="hidden sm:block">
              <LanguageToggle />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Menu"
                  className="sm:hidden h-8 w-8 rounded-full border-gray-300 hover:border-ten-red hover:text-ten-red"
                >
                  <Menu className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-xl border-gray-200 shadow-lg min-w-[140px]">
                <DropdownMenuItem
                  onClick={() => setShowGuide(true)}
                  className={`gap-2 text-sm cursor-pointer py-2.5 ${bn}`}
                >
                  <HelpCircle className="w-4 h-4 text-gray-500" /> {t("guide.open")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <div className="px-2 py-2">
                  <LanguageToggle />
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>
        </header>

        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-4 md:gap-6">
          <div className="contents lg:block lg:col-span-8 order-1 lg:order-2 lg:space-y-4">
            <Card id="tour-simulation" className="order-1 lg:order-none ten-card overflow-hidden">
              <div className="p-3 md:p-4 border-b border-gray-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-2 md:gap-3">
                  <div className={`w-2.5 h-2.5 md:w-3 md:h-3 rounded-full ${isPlaying ? 'bg-ten-red animate-pulse' : 'bg-gray-300'}`} />
                  <span className={`text-[10px] md:text-xs font-bold text-gray-500 uppercase tracking-widest ${bn}`}>
                    {isPlaying ? t("simulation.running") : t("simulation.view")}
                  </span>
                </div>
                <div className="flex gap-1.5 md:gap-2">
                  {isPlaying ? (
                    <Button onClick={handlePause} variant="outline" size="sm" className="h-8 md:h-10 rounded-full border-gray-300 hover:bg-gray-50 text-xs md:text-sm">
                      <Pause className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" /> {t("simulation.pause")}
                    </Button>
                  ) : (
                    <Button onClick={handlePlay} className="btn-primary-10ms rounded-full text-xs md:text-sm">
                      <Play className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" /> {t("simulation.play")}
                    </Button>
                  )}
                  <Button onClick={resetSim} variant="ghost" size="sm" className="h-8 md:h-10 w-8 md:w-10 p-0 rounded-full text-gray-400 hover:text-ten-red">
                    <RefreshCw className="w-3 h-3 md:w-4 md:h-4" />
                  </Button>
                </div>
              </div>

              <div ref={containerRef} className="h-56 md:h-80 w-full relative overflow-hidden rounded-b-[20px] md:rounded-b-[24px]">
                <motion.div className="absolute inset-0" animate={shake} transition={{ duration: 0.5 }}>
                {/* Scrolling world (background pans with the camera) */}
                <div className="absolute inset-y-0" style={{ left: -worldPad, width: worldWidth, transform: `translateX(${worldPx}px)` }}>
                  <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, #0d0a05 0%, #1a1005 30%, #2a1a06 55%, #3a2808 75%, #4a3510 100%)" }} />

                  {/* Distant acacia tree silhouettes (tiled across the world) */}
                  {Array.from({ length: treeCount }).map((_, i) => (
                    <svg key={i} className="absolute" style={{ left: i * 700, bottom: containerWidth < 768 ? "48px" : "80px", width: 700 }} height="80" viewBox="0 0 800 80" preserveAspectRatio="none">
                      <rect x="57" y="38" width="5" height="42" fill="#150e03" />
                      <ellipse cx="59" cy="36" rx="30" ry="9" fill="#150e03" />
                      <rect x="147" y="50" width="3" height="30" fill="#120c02" opacity="0.7" />
                      <ellipse cx="149" cy="48" rx="20" ry="6" fill="#120c02" opacity="0.7" />
                      <rect x="258" y="34" width="6" height="46" fill="#150e03" />
                      <ellipse cx="261" cy="32" rx="36" ry="10" fill="#150e03" />
                      <rect x="388" y="52" width="3" height="28" fill="#130d02" opacity="0.65" />
                      <ellipse cx="390" cy="50" rx="18" ry="6" fill="#130d02" opacity="0.65" />
                      <rect x="497" y="40" width="5" height="40" fill="#150e03" />
                      <ellipse cx="499" cy="38" rx="28" ry="8" fill="#150e03" />
                      <rect x="628" y="30" width="7" height="50" fill="#140d03" />
                      <ellipse cx="631" cy="28" rx="40" ry="11" fill="#140d03" />
                      <rect x="742" y="48" width="4" height="32" fill="#120c02" opacity="0.7" />
                      <ellipse cx="744" cy="46" rx="22" ry="7" fill="#120c02" opacity="0.7" />
                    </svg>
                  ))}

                  <div className="absolute bottom-0 left-0 right-0 h-12 md:h-20" style={{ background: "linear-gradient(to bottom, #5c3d10 0%, #6b4812 40%, #7a5218 80%, #5a3d0e 100%)" }} />

                  {/* Sparse dry grass tufts (tiled across the world) */}
                  {Array.from({ length: grassCount }).map((_, i) => (
                    <svg key={i} className="absolute" style={{ left: i * 800, bottom: containerWidth < 768 ? "48px" : "80px", width: 800 }} height="20" viewBox="0 0 800 20" preserveAspectRatio="none">
                      {[30, 160, 310, 500, 660, 730].map((x, j) => (
                        <g key={j} transform={`translate(${x}, 18)`}>
                          <line x1="0" y1="0" x2="-3" y2="-12" stroke="#8a6820" strokeWidth="1.5" opacity="0.6" />
                          <line x1="0" y1="0" x2="0" y2="-14" stroke="#9a7520" strokeWidth="1.5" opacity="0.7" />
                        </g>
                      ))}
                    </svg>
                  ))}
                </div>

                {/* Dust cloud under tiger when running */}
                {isPlaying && (
                  <motion.div
                    className="absolute left-0"
                    style={{ left: getX(tigerCurrentPos), bottom: containerWidth < 768 ? 48 : 80 }}
                    animate={{ opacity: [0.5, 0.25, 0.5], scaleX: [1, 1.4, 1] }}
                    transition={{ duration: 0.3, repeat: Infinity }}
                  >
                    <div className="w-10 h-4 bg-[#a07828]/30 blur-md rounded-full -translate-x-[250%]" />
                  </motion.div>
                )}

                {/* Dust cloud under deer when running */}
                {isPlaying && (
                  <motion.div
                    className="absolute left-0"
                    style={{ left: getX(deerCurrentPos), bottom: containerWidth < 768 ? 48 : 80 }}
                    animate={{ opacity: [0.4, 0.2, 0.4], scaleX: [1, 1.3, 1] }}
                    transition={{ duration: 0.22, repeat: Infinity }}
                  >
                    <div className="w-8 h-3 bg-[#a07828]/25 blur-md rounded-full translate-x-[50%]" />
                  </motion.div>
                )}

                {/* Animals */}
                <motion.div
                  className="absolute left-0 flex items-end"
                  style={{ left: getX(tigerCurrentPos), bottom: containerWidth < 768 ? 44 : 76 }}
                  animate={{ x: isAtCatch ? "45%" : "0%" }}
                  transition={isAtCatch
                    ? { duration: 0.5, ease: "backOut" }
                    : { duration: 0.2 }}
                >
                  <FreezableGif
                    src="/ezgif.com-animated-gif-maker (1).gif"
                    alt={t("simulation.tigerAlt")}
                    className="h-14 md:h-28 w-auto object-contain -translate-x-full"
                    frozen={!isPlaying || isAtCatch}
                  />
                </motion.div>

                <motion.div
                  className="absolute left-0 flex items-end"
                  style={{ left: getX(deerCurrentPos), bottom: containerWidth < 768 ? 42 : 72, transformOrigin: "50% 50%" }}
                  animate={{
                    rotate: isAtCatch ? 180 : 0,
                    x: isAtCatch ? "-8%" : "-80%",
                    y: isAtCatch ? 2 : 0,
                  }}
                  transition={isAtCatch
                    ? { duration: 0.5, ease: "backOut" }
                    : { duration: 0.2 }}
                >
                  <FreezableGif
                    src="/ezgif.com-animated-gif-maker.gif"
                    alt={t("simulation.deerAlt")}
                    className="h-12 md:h-27 w-auto object-contain"
                    frozen={!isPlaying || isAtCatch}
                  />
                </motion.div>
                </motion.div>

                {/* Catch impact effects (flash, shock rings, dust burst, blood) */}
                {math.caught && isAtCatch && (
                  <div className="absolute inset-0 pointer-events-none z-[6] overflow-hidden">
                    {/* White impact flash */}
                    <motion.div
                      className="absolute inset-0 bg-white"
                      initial={{ opacity: 0.75 }}
                      animate={{ opacity: 0 }}
                      transition={{ duration: 0.35, ease: "easeOut" }}
                    />

                    {/* Expanding shock rings */}
                    {[0, 1].map((i) => (
                      <motion.div
                        key={`ring-${i}`}
                        className="absolute rounded-full border-4 border-[#ffd27a]/80"
                        style={{ left: getX(math.capture_dist) - 45, bottom: (containerWidth < 768 ? 46 : 78) - 45, width: 90, height: 90 }}
                        initial={{ scale: 0.25, opacity: 0.9 }}
                        animate={{ scale: [0.25, 2.4 + i * 1.1], opacity: [0.9, 0] }}
                        transition={{ duration: 0.65, delay: i * 0.13, ease: "easeOut" }}
                      />
                    ))}

                    {/* Dust burst at the pounce point */}
                    <motion.div
                      className="absolute w-24 h-8 bg-[#a07828]/50 blur-md rounded-full"
                      style={{ left: getX(math.capture_dist) - 48, bottom: containerWidth < 768 ? 42 : 74 }}
                      initial={{ scaleX: 0.4, scaleY: 0.6, opacity: 0.8 }}
                      animate={{ scaleX: 2.8, scaleY: 1.3, opacity: 0 }}
                      transition={{ duration: 0.55, ease: "easeOut" }}
                    />

                    {/* Blood spray particles */}
                    {Array.from({ length: 10 }).map((_, i) => {
                      const ang = (Math.PI * 2 * i) / 10 + 0.35;
                      const dist = 55 + ((i * 29) % 55);
                      return (
                        <motion.div
                          key={`blood-${i}`}
                          className={`absolute w-2 h-2 rounded-full ${i % 3 === 0 ? "bg-[#9f0712]" : "bg-ten-red"}`}
                          style={{ left: getX(math.capture_dist) - 4, bottom: (containerWidth < 768 ? 46 : 78) + 14 }}
                          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                          animate={{
                            x: Math.cos(ang) * dist,
                            y: -(Math.abs(Math.sin(ang)) * dist * 0.8 + 10),
                            opacity: 0,
                            scale: 0.5,
                          }}
                          transition={{ duration: 0.55, delay: 0.05 + (i % 4) * 0.04, ease: "easeOut" }}
                        />
                      );
                    })}

                    {/* Blood pool on the ground under the deer */}
                    <motion.div
                      className="absolute h-3 rounded-full bg-[#7f0f14] blur-[1px]"
                      style={{ left: getX(math.capture_dist) - 30, bottom: containerWidth < 768 ? 44 : 76 }}
                      initial={{ width: 0, opacity: 0 }}
                      animate={{ width: 60, opacity: 0.85 }}
                      transition={{ duration: 0.5, delay: 0.3 }}
                    />
                  </div>
                )}

                {/* Timer Overlay */}
                <div className="absolute top-4 md:top-6 left-4 md:left-6">
                  <div className="bg-black/60 backdrop-blur-xl border border-white/10 rounded-xl md:rounded-2xl px-3 md:px-5 py-2 md:py-3 shadow-2xl">
                    <div className={`text-[8px] md:text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5 md:mb-1 ${bn}`}>{t("simulation.elapsedTime")}</div>
                    <div className="font-mono text-xl md:text-3xl font-bold text-white tabular-nums">
                      {toLocaleDigits(currentTime.toFixed(2), lang)}<span className="text-ten-red">s</span>
                    </div>
                  </div>
                </div>

                {/* Status Notifications */}
                {math.caught && currentTime >= math.total_time && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ delay: 0.75, type: "spring", damping: 18, stiffness: 220 }}
                    onClick={() => {
                      setShowSolution(true);
                      setTimeout(() => document.getElementById('solution-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
                    }}
                    className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-ten-red text-white px-6 md:px-8 py-3 md:py-4 rounded-2xl md:rounded-3xl font-black text-lg md:text-2xl tracking-tighter shadow-2xl ${bn} flex flex-col items-center gap-1 z-10 cursor-pointer hover:scale-105 active:scale-95 transition-transform select-none`}
                  >
                    <span className="flex items-center gap-2 md:gap-3">
                      <CheckCircle2 className="w-5 h-5 md:w-8 md:h-8" /> {t("simulation.caught")}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] md:text-xs font-bold opacity-90 tracking-normal">
                      {t("solution.button")} <ChevronDown className="w-3 h-3 md:w-4 md:h-4 animate-bounce" />
                    </span>
                  </motion.div>
                )}

                {!math.caught && currentTime >= simMaxTime && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    onClick={() => {
                      setShowSolution(true);
                      setTimeout(() => document.getElementById('solution-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
                    }}
                    className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-ten-green text-white px-6 md:px-8 py-3 md:py-4 rounded-2xl md:rounded-3xl font-black text-lg md:text-2xl tracking-tighter shadow-2xl ${bn} flex flex-col items-center gap-1 z-10 cursor-pointer hover:scale-105 active:scale-95 transition-transform select-none`}
                  >
                    <span className="flex items-center gap-2 md:gap-3">
                      <AlertTriangle className="w-5 h-5 md:w-8 md:h-8" /> {t("simulation.escaped")}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] md:text-xs font-bold opacity-90 tracking-normal">
                      {t("solution.button")} <ChevronDown className="w-3 h-3 md:w-4 md:h-4 animate-bounce" />
                    </span>
                  </motion.div>
                )}

              </div>
            </Card>
          </div>

          {/* Controls (Below simulation for mobile) */}
          <div className="contents lg:block lg:col-span-4 order-2 lg:order-1 lg:space-y-4">
            <Card id="tour-controls" className="order-3 lg:order-none ten-card overflow-hidden">
              <CardHeader className="p-4 md:p-6 bg-gray-50/50 border-b border-gray-100">
                <CardTitle className={`text-base md:text-lg ${bn}`}>{t("params.title")}</CardTitle>
                <CardDescription className={`text-xs md:text-sm ${bn}`}>{t("params.description")}</CardDescription>
              </CardHeader>
              <CardContent className="p-4 md:p-6">
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-x-4 gap-y-6 md:gap-y-8">
                  <ControlSlider label={t("params.initialDistance")} value={s0} unit="m" min={0} max={300} step={1} onChange={setS0} color="bg-ten-red" lang={lang} bn={bn} />
                  <ControlSlider label={t("params.deerVelocity")} value={v} unit="m/s" min={5} max={40} step={1} onChange={setV} color="bg-ten-green" lang={lang} bn={bn} />
                  <ControlSlider label={t("params.tigerAcceleration")} value={a} unit="m/s²" min={0.5} max={10} step={0.1} onChange={setA} color="bg-ten-red" isFloat lang={lang} bn={bn} />
                </div>
              </CardContent>
            </Card>

            <AnimatePresence>
              {!isPlaying && currentTime > 0 && !showSolution && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="order-5 lg:order-none mt-4"
                >
                  <Button 
                    onClick={() => {
                      setShowSolution(true);
                      setTimeout(() => document.getElementById('solution-section')?.scrollIntoView({ behavior: 'smooth' }), 150);
                    }} 
                    className="btn-primary-10ms rounded-full text-xs md:text-sm px-4 py-2 shadow-sm"
                  >
                    <Calculator className="w-4 h-4 mr-1.5" /> {t("solution.button")}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

      </div>

      {/* Step-by-Step Solution Card - full width */}
      <AnimatePresence>
        {showSolution && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            transition={{ type: 'spring', damping: 20, stiffness: 100 }}
            className="mt-4 md:mt-6 overflow-hidden"
          >
            <Card id="solution-section" className="ten-card overflow-hidden">
              <CardHeader className="bg-gray-50/50 border-b border-gray-100 p-4 md:p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Calculator className="w-5 h-5 text-ten-red" />
                    <CardTitle className={`text-lg ${bn}`}>{t("solution.title")}</CardTitle>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4 md:p-6 space-y-8 text-sm md:text-base">
                {/* Dynamic Problem Statement */}
                <div className={`space-y-3 ${bn} p-5 bg-ten-red/5 border border-ten-red/10 rounded-2xl`}>
                  <div className="text-[10px] font-bold text-ten-red uppercase tracking-widest">{t("solution.problemLabel")}</div>
                  <p className="text-lg md:text-xl font-bold leading-relaxed">
                    <Trans
                      i18nKey="solution.problem"
                      values={{ s0: fmt(s0), a: fmt(a, 1), v: fmt(v), max: V_TIGER_MAX }}
                      components={{
                        red: <span className="text-ten-red underline decoration-2 underline-offset-4" />,
                        green: <span className="text-ten-green underline decoration-2 underline-offset-4" />,
                        question: <span className="text-ten-ink font-black underline decoration-ten-ink/30 decoration-dashed underline-offset-4" />,
                      }}
                    />
                  </p>
                </div>

                <div className={`space-y-4 ${bn}`}>
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">{t("solution.analysisLabel")}</div>

                  {isPlaying && (
                    <div className="p-3 bg-gray-900 rounded-xl text-white font-mono text-xs flex flex-wrap gap-x-4 gap-y-1 justify-between items-center mb-4">
                      <span>{t("solution.debugTime", { time: toLocaleDigits(currentTime.toFixed(2), lang) })}</span>
                      <span className="text-ten-red">{t("solution.debugTiger", { pos: toLocaleDigits(tigerCurrentPos.toFixed(1), lang) })}</span>
                      <span className="text-ten-green">{t("solution.debugDeer", { pos: toLocaleDigits(deerCurrentPos.toFixed(1), lang) })}</span>
                    </div>
                  )}

                  <p>
                    <Trans
                      i18nKey="solution.assumeTime"
                      components={[<InlineMath key="t" math="t" />]}
                    />
                  </p>

                  <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 overflow-x-auto">
                    <p className="font-bold mb-2">{t("solution.deerDistance")}</p>
                    <BlockMath math={`s_{deer} = vt = ${v}t`} />
                  </div>

                  <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 overflow-x-auto">
                    <p className="font-bold mb-2">{t("solution.tigerDistance")}</p>
                    <BlockMath math={`s_{tiger} = ut + \\frac{1}{2}at^2`} />
                    <BlockMath math={`s_{tiger} = 0 + \\frac{1}{2} \\cdot ${a} \\cdot t^2 = ${a / 2}t^2`} />
                  </div>

                  <p>
                    <Trans
                      i18nKey="solution.conditionIntro"
                      components={[<InlineMath key="s0" math={`${s0}`} />]}
                    />
                  </p>

                  <div className="p-4 bg-ten-red/5 border border-ten-red/10 rounded-xl overflow-x-auto">
                    <BlockMath math={`s_{tiger} = s_0 + s_{deer}`} />
                    <BlockMath math={`${a / 2}t^2 = ${s0} + ${v}t`} />
                    <BlockMath math={`${a / 2}t^2 - ${v}t - ${s0} = 0`} />
                  </div>

                  <p>
                    <Trans
                      i18nKey="solution.quadraticIntro"
                      components={[<InlineMath key="quad" math="Ax^2 + Bx + C = 0" />]}
                    />
                  </p>
                  <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50 rounded-lg text-center font-mono text-sm mb-4">
                    <div>A = {a / 2}</div>
                    <div>B = -{v}</div>
                    <div>C = -{s0}</div>
                  </div>

                  <p>
                    <Trans
                      i18nKey="solution.discriminant"
                      components={[<InlineMath key="d" math={`D = B^2 - 4AC`} />]}
                    />
                  </p>
                  <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 overflow-x-auto">
                    <BlockMath math={`D = (-${v})^2 - 4 \\cdot (${a / 2}) \\cdot (-${s0})`} />
                    <BlockMath math={`D = ${math.discriminant.toFixed(2)}`} />
                  </div>

                  <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 overflow-x-auto">
                    {math.escapeReason === 'tooFast' ? (
                      <div className="p-4 bg-ten-red/10 border border-ten-red/20 rounded-xl text-ten-red font-bold flex items-center gap-3">
                        <AlertTriangle className="w-5 h-5 shrink-0" />
                        <span>{t("solution.noCatchTooFast", { max: V_TIGER_MAX })}</span>
                      </div>
                    ) : (
                      <>
                        <p className="mb-2">
                          <Trans
                            i18nKey="solution.realSolution"
                            components={[<InlineMath key="dgt0" math="D > 0" />]}
                          />
                        </p>
                        <BlockMath math={`t_{ideal} = \\frac{-B + \\sqrt{D}}{2A}`} />
                        <BlockMath math={`t_{ideal} = \\frac{${v} + \\sqrt{${math.discriminant.toFixed(2)}}}{2 \\cdot ${a / 2}}`} />
                        <BlockMath math={`t_{ideal} = ${math.t_uniform.toFixed(2)} \\text{${t("solution.timeUnit")}}`} />
                        <p className="text-gray-500 text-xs italic mt-2">{t("solution.positiveOnly")}</p>

                        <div className="mt-4 p-4 bg-ten-red/5 border border-ten-red/10 rounded-xl overflow-x-auto">
                          <p className="font-bold mb-2">{t("solution.maxSpeedTitle", { max: V_TIGER_MAX })}</p>
                          <BlockMath math={`t_a = \\frac{v_{max}}{a} = \\frac{${V_TIGER_MAX}}{${a}} = ${math.t_acc.toFixed(2)} \\text{${t("solution.timeUnit")}}`} />
                          <BlockMath math={`s_a = \\frac{1}{2} a t_a^2 = ${math.s_acc.toFixed(2)} \\text{ m}`} />

                          {math.catchPhase === 'accel' ? (
                            <p className="mt-3 text-sm text-gray-600">
                              <Trans
                                i18nKey="solution.catchInAccel"
                                components={[
                                  <InlineMath key="ti" math={`${math.t_uniform.toFixed(2)}`} />,
                                  <InlineMath key="ta" math={`${math.t_acc.toFixed(2)}`} />,
                                ]}
                              />
                            </p>
                          ) : (
                            <p className="mt-3 text-sm text-gray-600">
                              <Trans
                                i18nKey="solution.catchInConst"
                                components={[
                                  <InlineMath key="ti" math={`${math.t_uniform.toFixed(2)}`} />,
                                  <InlineMath key="ta" math={`${math.t_acc.toFixed(2)}`} />,
                                  <InlineMath key="vm" math={`${V_TIGER_MAX}`} />,
                                  <InlineMath key="v" math={`${v}`} />,
                                ]}
                              />
                            </p>
                          )}
                        </div>

                        {math.caught ? (
                          <>
                            <BlockMath math={`t_{catch} = ${math.total_time.toFixed(2)} \\text{${t("solution.timeUnit")}}`} />
                            <p className="text-gray-500 text-xs italic mt-2">{t("solution.positiveOnly")}</p>
                          </>
                        ) : (
                          <div className="p-4 bg-ten-red/10 border border-ten-red/20 rounded-xl text-ten-red font-bold flex items-center gap-3 mt-4">
                            <AlertTriangle className="w-5 h-5 shrink-0" />
                            <span>{t("solution.noCatchTooFar")}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {math.caught && (
                    <div className="space-y-4">
                      <div className={`p-5 border rounded-2xl transition-all duration-500 ${currentTime >= math.total_time ? 'bg-ten-green text-white shadow-xl scale-105' : 'bg-gray-50 border-gray-100'}`}>
                        <p className="font-bold mb-2">{t("solution.resultAnalysis")}</p>
                        <div className="space-y-2">
                          <p className={currentTime >= math.total_time ? "text-white font-bold underline" : "text-ten-green font-bold"}>
                            {t("solution.willCatch")}
                          </p>
                          <p>
                            <Trans
                              i18nKey="solution.catchExplain"
                              components={[
                                <InlineMath key="t" math={`${math.total_time.toFixed(2)}`} />,
                                <InlineMath key="d" math={`${math.capture_dist.toFixed(2)}`} />,
                              ]}
                            />
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  </div>
  );
}

interface FreezableGifProps {
  src: string;
  alt: string;
  className: string;
  frozen: boolean;
}

// Component to freeze animated GIFs by capturing the current frame to canvas
function FreezableGif({ src, alt, className, frozen }: FreezableGifProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showFrozenFrame, setShowFrozenFrame] = useState(false);

  const captureFrame = () => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (img && canvas && img.complete && img.naturalWidth > 0) {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        setShowFrozenFrame(true);
      }
    }
  };

  useEffect(() => {
    if (frozen) {
      captureFrame();
    } else {
      setShowFrozenFrame(false);
    }
  }, [frozen]);

  return (
    <>
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        className={className}
        onLoad={() => frozen && captureFrame()}
        style={{ display: showFrozenFrame ? "none" : undefined }}
      />
      <canvas
        ref={canvasRef}
        className={className}
        style={{ display: showFrozenFrame ? undefined : "none" }}
      />
    </>
  );
}

interface ControlSliderProps {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
  color: string;
  isFloat?: boolean;
  lang: string;
  bn: string;
}

function ControlSlider({ label, value, unit, min, max, step, onChange, color, isFloat = false, lang, bn }: ControlSliderProps) {
  const display = isFloat ? formatNumber(value, lang, 1) : formatNumber(value, lang);
  return (
    <div className="space-y-3 md:space-y-4">
      <div className="flex justify-between items-end">
        <label className={`text-sm font-semibold ${bn}`}>{label}</label>
        <span className={`text-sm font-bold ${color.replace('bg-', 'text-')}`}>{display} {unit}</span>
      </div>
      <Slider value={[value]} min={min} max={max} step={step} onValueChange={(v) => onChange(v[0])} className={`[&_[role=slider]]:${color}`} />
    </div>
  );
}
