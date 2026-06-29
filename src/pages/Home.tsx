import React, { useState, useMemo, useEffect, useRef } from "react";
import { motion, useAnimationFrame, AnimatePresence } from "framer-motion";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, ReferenceLine } from "recharts";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, Play, RefreshCw, AlertTriangle, CheckCircle2, Pause, Calculator, Clock } from "lucide-react";
import { useTranslation, Trans } from "react-i18next";
import LanguageToggle from "@/components/LanguageToggle";
import { formatNumber, toLocaleDigits } from "@/lib/format";

// KaTeX imports
import 'katex/dist/katex.min.css';
import { InlineMath, BlockMath } from 'react-katex';

import { Joyride, Step, CallBackProps } from 'react-joyride';

export default function Home() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const bn = lang.startsWith("bn") ? "bn" : "";
  const fmt = (n: number, decimals = 0) => formatNumber(n, lang, decimals);
  const [s0, setS0] = useState(350);
  const [v, setV] = useState(28);
  const [a, setA] = useState(4);
  const [delay, setDelay] = useState(0);
  const [staminaEnabled, setStaminaEnabled] = useState(true);
  const [timeLimit, setTimeLimit] = useState(30);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const lastUpdate = useRef<number | null>(null);

  // Measure container width for responsive scaling
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  // Joyride Tour State
  const [runTour, setRunTour] = useState(false);

  useEffect(() => {
    const hasSeenTour = localStorage.getItem('kis-tour-seen');
    if (!hasSeenTour) {
      // Delay tour slightly for smoother entrance
      setTimeout(() => setRunTour(true), 1000);
    }
  }, []);

  const handleJoyrideCallback = (data: CallBackProps) => {
    const { status, action } = data;
    const finishedStatuses = ['finished', 'skipped'];
    if (finishedStatuses.includes(status) || action === 'close') {
      setRunTour(false);
      localStorage.setItem('kis-tour-seen', 'true');
    }
  };

  const tourSteps: Step[] = useMemo(() => [
    {
      target: 'body',
      content: (
        <div className={`text-left ${bn}`}>
          <h3 className="font-bold text-lg mb-2 text-ten-red">{t("tour.step1_title")}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">{t("tour.step1_content")}</p>
        </div>
      ),
      placement: 'center',
      disableBeacon: true,
    },
    {
      target: '#tour-controls',
      content: (
        <div className={`text-left ${bn}`}>
          <h3 className="font-bold text-base mb-2">{t("tour.step3_title")}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">{t("tour.step3_content")}</p>
        </div>
      ),
    },
    {
      target: '#tour-simulation',
      content: (
        <div className={`text-left ${bn}`}>
          <h3 className="font-bold text-base mb-2">{t("tour.step2_title")}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">{t("tour.step2_content")}</p>
        </div>
      ),
    },
    {
      target: '#tour-report',
      content: (
        <div className={`text-left ${bn}`}>
          <h3 className="font-bold text-base mb-2">{t("tour.step4_title")}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">{t("tour.step4_content")}</p>
        </div>
      ),
    },
    {
      target: '#tour-chart',
      content: (
        <div className={`text-left ${bn}`}>
          <h3 className="font-bold text-base mb-2">{t("tour.step5_title")}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">{t("tour.step5_content")}</p>
        </div>
      ),
    }
  ], [t, bn]);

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

  // Physics calculations
  const math = useMemo(() => {
    const G = s0 + v * delay;
    const discriminant = (v * v) + (2 * a * G);

    let t_chase = -1;
    let total_time = -1;
    let capture_dist = -1;
    let caught = false;

    if (discriminant >= 0) {
      t_chase = (v + Math.sqrt(discriminant)) / a;
      total_time = delay + t_chase;
      capture_dist = 0.5 * a * (t_chase * t_chase);
      caught = true;
    }

    if (staminaEnabled && total_time > timeLimit) {
      caught = false;
    }

    const max_t = Math.min(Math.max(total_time * 1.2, 5), staminaEnabled ? timeLimit * 1.2 : 60);
    const data = [];
    for (let t = 0; t <= max_t; t += max_t / 50) {
      const deer_pos = s0 + v * t;
      const tiger_pos = t < delay ? 0 : 0.5 * a * Math.pow(t - delay, 2);
      data.push({
        time: t.toFixed(1),
        t_raw: t,
        Deer: Math.round(deer_pos),
        Tiger: Math.round(tiger_pos),
      });
    }

    // Step-by-step logic calculations (Correct Interception Quadratic)
    // 0.5 * a * T^2 = s0 + v * T  =>  0.5 * a * T^2 - v * T - s0 = 0
    // Using T = total_time calculated above in the simulation block
    const t_total_math = total_time;
    const s_total = capture_dist;

    return { G, discriminant, t_chase, total_time, capture_dist, caught, data, t_total_math, s_total };
  }, [s0, v, a, delay, staminaEnabled, timeLimit]);

  useAnimationFrame((time) => {
    if (!isPlaying) return;
    if (!lastUpdate.current) lastUpdate.current = time;

    const delta = (time - lastUpdate.current) / 1000;
    lastUpdate.current = time;

    let finished = false;
    setCurrentTime(prev => {
      const next = prev + delta;
      const max_t = staminaEnabled && !math.caught ? timeLimit : (math.caught ? math.total_time : 60);
      if (next >= max_t) {
        finished = true;
        return max_t;
      }
      return next;
    });

    if (finished) {
      setIsPlaying(false);
      setShowSolution(true);
    }
  });

  const handlePlay = () => {
    setIsPlaying(true);
    setCurrentTime(0);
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
    setIsPlaying(true);
    setShowSolution(false);
  }, [s0, v, a, delay, staminaEnabled, timeLimit]);

  const isAtCatch = math.caught && currentTime >= math.total_time;

  const tigerCurrentPos = isAtCatch
    ? math.capture_dist
    : (currentTime < delay ? 0 : 0.5 * a * Math.pow(currentTime - delay, 2));

  const deerCurrentPos = isAtCatch
    ? math.capture_dist
    : (s0 + v * currentTime);

  // Scaling Logic: Map physics distance to screen pixels
  const leftMargin = containerWidth < 768 ? 60 : 240;  // Space for tiger at 0m (places right edge at 60px on mobile so half is off-screen)
  const rightMargin = 20; // Safety at the end
  const usableWidth = Math.max(containerWidth - leftMargin - rightMargin, 100);

  // Duration and Distance range for the viewport
  const simDuration = staminaEnabled ? timeLimit : (math.caught ? math.total_time * 1.1 : 60);
  const maxDeerDist = s0 + v * simDuration;
  const maxTigerDist = 0.5 * a * Math.pow(Math.max(0, simDuration - delay), 2);
  const maxPhysicsDist = Math.max(maxDeerDist, maxTigerDist, 100);

  const scale = usableWidth / maxPhysicsDist;

  // Coordinate helper
  const getX = (pos: number) => leftMargin + (pos * scale);

  // Generate distance markers (Adaptive steps)
  const markers = useMemo(() => {
    const m = [];
    const step = maxPhysicsDist > 2000 ? 500 : (maxPhysicsDist > 800 ? 200 : 100);
    for (let d = 0; d <= maxPhysicsDist; d += step) {
      m.push(d);
    }
    return m;
  }, [maxPhysicsDist]);

  return (
    <div className="min-h-screen bg-gray-50 text-ten-ink font-sans selection:bg-ten-red/10">
      <Joyride
        steps={tourSteps}
        run={runTour}
        continuous={true}
        showSkipButton={true}
        showProgress={true}
        callback={handleJoyrideCallback}
        disableOverlayClose={true}
        spotlightPadding={4}
        styles={{
          options: {
            primaryColor: '#1CAB55',
            textColor: '#0d0a05',
            zIndex: 1000,
          },
          tooltipContainer: {
            textAlign: 'left'
          },
          buttonNext: {
            backgroundColor: '#1CAB55',
            fontFamily: 'inherit',
            fontWeight: 600,
            borderRadius: '9999px',
            padding: '8px 16px',
          },
          buttonBack: {
            marginRight: 10,
            color: '#6b7280'
          },
          buttonSkip: {
            color: '#9ca3af'
          }
        }}
        locale={{
          last: t("tour.last"),
          skip: t("tour.skip"),
          next: t("tour.next"),
          back: t("tour.back")
        }}
      />
      <div className="max-w-6xl mx-auto p-4 md:p-8 space-y-6 md:space-y-8">

        {/* Mobile-Friendly Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 md:pb-6 border-b-2 border-ten-red/10">
          <div className="flex items-center gap-3 md:gap-4">
            <img 
              src="https://cdn.10minuteschool.com/images/svg/Origin%20Labs%20Black.svg" 
              alt="Origin Labs Logo" 
              className="h-5 md:h-6 w-auto object-contain shrink-0" 
            />
            <div className="h-6 w-px bg-gray-200 hidden sm:block" />
            <div>
              <h1 className={`text-xl md:text-3xl font-bold tracking-tight ${bn}`}>{t("header.title")}</h1>
              <p className={`text-gray-500 text-xs md:text-sm font-medium ${bn}`}>{t("header.subtitle")}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 md:gap-3">
            <LanguageToggle />
            <Badge variant="outline" className="px-2 md:px-3 py-1 rounded-full border-ten-red/20 text-ten-red bg-white text-[10px] md:text-xs font-semibold">
              {t("badges.tiger")}
            </Badge>
            <Badge variant="outline" className="px-2 md:px-3 py-1 rounded-full border-ten-green/20 text-ten-green bg-white text-[10px] md:text-xs font-semibold">
              {t("badges.deer")}
            </Badge>
            <Badge variant="secondary" className="px-2 md:px-3 py-1 rounded-full bg-gray-100 text-gray-600 text-[10px] md:text-xs font-medium flex items-center gap-1">
              <Clock className="w-3 h-3 text-gray-500" />
              {t("header.estTime")}
            </Badge>
          </div>
        </header>

        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-6 md:gap-8">
          <div className="contents lg:block lg:col-span-8 order-1 lg:order-2 lg:space-y-8">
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
                <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, #0d0a05 0%, #1a1005 30%, #2a1a06 55%, #3a2808 75%, #4a3510 100%)" }} />
                {/* Distant acacia tree silhouettes */}
                <svg className="absolute left-0 right-0 w-full" style={{ bottom: containerWidth < 768 ? "48px" : "80px" }} height="80" viewBox="0 0 800 80" preserveAspectRatio="none">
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

                <div className="absolute bottom-0 left-0 right-0 h-12 md:h-20" style={{ background: "linear-gradient(to bottom, #5c3d10 0%, #6b4812 40%, #7a5218 80%, #5a3d0e 100%)" }} />


                {/* Sparse dry grass tufts */}
                <svg className="absolute bottom-12 md:bottom-20 left-0 right-0 w-full" height="20" viewBox="0 0 800 20" preserveAspectRatio="none">
                  {[30, 160, 310, 500, 660, 730].map((x, i) => (
                    <g key={i} transform={`translate(${x}, 18)`}>
                      <line x1="0" y1="0" x2="-3" y2="-12" stroke="#8a6820" strokeWidth="1.5" opacity="0.6" />
                      <line x1="0" y1="0" x2="0" y2="-14" stroke="#9a7520" strokeWidth="1.5" opacity="0.7" />
                    </g>
                  ))}
                </svg>

                {/* Dust cloud under tiger when running */}
                {isPlaying && currentTime > delay && (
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
                >
                  <img src="/ezgif.com-animated-gif-maker (1).gif" alt={t("simulation.tigerAlt")} className="h-14 md:h-28 w-auto object-contain -translate-x-full" />
                </motion.div>

                <motion.div
                  className="absolute left-0 flex items-end"
                  style={{ left: getX(deerCurrentPos), bottom: containerWidth < 768 ? 42 : 72 }}
                >
                  <img src="/ezgif.com-animated-gif-maker.gif" alt={t("simulation.deerAlt")} className="h-12 md:h-27 w-auto object-contain -translate-x-[80%]" />
                </motion.div>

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
                    className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-ten-red text-white px-6 md:px-8 py-3 md:py-4 rounded-2xl md:rounded-3xl font-black text-lg md:text-2xl tracking-tighter shadow-2xl ${bn} flex items-center gap-2 md:gap-3 z-10`}
                  >
                    <CheckCircle2 className="w-5 h-5 md:w-8 md:h-8" /> {t("simulation.caught")}
                  </motion.div>
                )}

                {!math.caught && currentTime >= timeLimit && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-ten-green text-white px-6 md:px-8 py-3 md:py-4 rounded-2xl md:rounded-3xl font-black text-lg md:text-2xl tracking-tighter shadow-2xl ${bn} flex items-center gap-2 md:gap-3 z-10`}
                  >
                    <AlertTriangle className="w-5 h-5 md:w-8 md:h-8" /> {t("simulation.escaped")}
                  </motion.div>
                )}

              </div>
            </Card>

            {/* Step-by-Step Solution Card */}
            <AnimatePresence>
              {showSolution && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  transition={{ type: 'spring', damping: 20, stiffness: 100 }}
                  className="order-2 lg:order-none mt-6 md:mt-8 overflow-hidden"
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
                            values={{ s0: fmt(s0), a: fmt(a, 1), v: fmt(v) }}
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
                          <div className="p-3 bg-gray-900 rounded-xl text-white font-mono text-xs flex justify-between items-center mb-4">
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

                        <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                          <p className="font-bold mb-2">{t("solution.deerDistance")}</p>
                          <BlockMath math={`s_{deer} = vt = ${v}t`} />
                        </div>

                        <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                          <p className="font-bold mb-2">{t("solution.tigerDistance")}</p>
                          <BlockMath math={`s_{tiger} = ut + \\frac{1}{2}at^2 = 0 + \\frac{1}{2} \\cdot ${a} \\cdot t^2 = ${a / 2}t^2`} />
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
                            components={[
                              <InlineMath
                                key="d"
                                math={`D = B^2 - 4AC = (-${v})^2 - 4 \\cdot (${a / 2}) \\cdot (-${s0}) = ${math.discriminant.toFixed(2)}`}
                              />,
                            ]}
                          />
                        </p>

                        <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 overflow-x-auto">
                          {math.caught ? (
                            <>
                              <p className="mb-2">
                                <Trans
                                  i18nKey="solution.realSolution"
                                  components={[<InlineMath key="dgt0" math="D > 0" />]}
                                />
                              </p>
                              <BlockMath math={`t = \\frac{-B \\pm \\sqrt{D}}{2A} = \\frac{${v} \\pm \\sqrt{${math.discriminant.toFixed(2)}}}{2 \\cdot ${a / 2}}`} />
                              <BlockMath math={`t = ${math.total_time.toFixed(2)} \\text{${t("solution.timeUnit")}}`} />
                              <p className="text-gray-500 text-xs italic mt-2">{t("solution.positiveOnly")}</p>
                            </>
                          ) : (
                            <div className="p-4 bg-ten-red/10 border border-ten-red/20 rounded-xl text-ten-red font-bold flex items-center gap-3">
                              <AlertTriangle className="w-5 h-5" />
                              <span>{t("solution.noCatch")}</span>
                            </div>
                          )}
                        </div>

                        {math.caught && (
                          <div className="space-y-4">
                            <div className={`p-5 border rounded-2xl transition-all duration-500 ${currentTime >= math.total_time ? 'bg-ten-green text-white shadow-xl scale-105' : 'bg-gray-50 border-gray-100'}`}>
                              <p className="font-bold mb-2">{t("solution.resultAnalysis")}</p>
                              {staminaEnabled && math.total_time > timeLimit ? (
                                <div className="space-y-2">
                                  <p className="text-ten-red font-bold flex items-center gap-2">
                                    <AlertTriangle className="w-5 h-5" /> {t("solution.staminaEscape")}
                                  </p>
                                  <p>
                                    <Trans
                                      i18nKey="solution.staminaExplain"
                                      components={[
                                        <InlineMath key="t1" math={`${math.total_time.toFixed(2)}`} />,
                                        <InlineMath key="t2" math={`${timeLimit}`} />,
                                      ]}
                                    />
                                  </p>
                                </div>
                              ) : (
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
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="order-4 lg:order-none grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
              <Card id="tour-report" className="ten-card overflow-hidden">
                <CardHeader className="p-4 md:p-6 pb-2">
                  <CardTitle className={`text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-widest ${bn}`}>{t("report.title")}</CardTitle>
                </CardHeader>
                <CardContent className="p-4 md:p-6 pt-0">
                  <div className="space-y-0.5 md:space-y-1">
                    <div className="grid grid-cols-2 md:grid-cols-1 gap-x-6">
                      <ResultRow label={t("report.initialGap")} value={`${fmt(s0)} m`} bn={bn} />
                      <ResultRow label={t("report.deerSpeed")} value={`${fmt(v)} m/s`} color="text-ten-green" bn={bn} />
                      <ResultRow label={t("report.tigerAccel")} value={`${fmt(a, 1)} m/s²`} color="text-ten-red" bn={bn} />

                      {(currentTime >= math.total_time || (currentTime >= 10 && !isPlaying) || (!isPlaying && currentTime === 0)) ? (
                        <>
                          <ResultRow label={t("report.catchTime")} value={math.caught ? `${fmt(math.total_time, 2)} s` : t("report.maxTime")} isBold bn={bn} />
                          <ResultRow label={t("report.distanceTraveled")} value={math.caught ? `${fmt(math.capture_dist, 2)} m` : t("report.na")} isBold bn={bn} />
                        </>
                      ) : null}
                    </div>

                    {(currentTime >= math.total_time || (currentTime >= 10 && !isPlaying) || (!isPlaying && currentTime === 0)) ? (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pt-4 md:pt-6 mt-3 md:mt-4 border-t border-gray-100 flex items-center justify-between">
                        <span className={`text-base md:text-lg font-bold ${bn}`}>{t("report.result")}</span>
                        <Badge className={math.caught && currentTime >= math.total_time ? `bg-ten-red text-white ${bn} px-3 py-1 text-lg` : `bg-ten-green text-white ${bn} px-3 py-1 text-lg`}>
                          {math.caught && currentTime >= math.total_time ? t("report.caught") : t("report.escaped")}
                        </Badge>
                      </motion.div>
                    ) : (
                      <div className="py-8 flex flex-col items-center justify-center text-gray-400 gap-3 border-t border-gray-50 mt-4 animate-pulse">
                        <Activity className="w-5 h-5 animate-spin text-ten-red/40" />
                        <span className={`text-[10px] ${bn} font-medium tracking-wide`}>{t("report.analyzing")}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card id="tour-chart" className="ten-card overflow-hidden">
                <CardHeader className="p-4 md:p-6 pb-0">
                  <CardTitle className={`text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-widest ${bn}`}>{t("chart.title")}</CardTitle>
                </CardHeader>
                <CardContent className="h-48 md:h-64 p-4 md:p-6 pt-4 md:pt-6">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={math.data} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" vertical={false} />
                      <XAxis dataKey="time" stroke="#9ca3af" fontSize={10} tickMargin={10} />
                      <YAxis stroke="#9ca3af" fontSize={10} tickFormatter={(v) => `${v}m`} />
                      <RechartsTooltip
                        contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e5e7eb' }}
                        itemStyle={{ fontFamily: 'Inter', fontSize: '10px' }}
                      />
                      <Legend iconType="circle" />
                      <Line type="monotone" dataKey="Tiger" name={t("chart.tiger")} stroke="#E8001D" strokeWidth={3} dot={false} isAnimationActive={false} />
                      <Line type="monotone" dataKey="Deer" name={t("chart.deer")} stroke="#1CAB55" strokeWidth={3} dot={false} isAnimationActive={false} />
                      {math.caught && (
                        <ReferenceLine
                          x={math.total_time.toFixed(1)}
                          stroke="#E8001D"
                          strokeDasharray="4 4"
                          label={{ position: 'top', value: t("chart.intercept"), fill: '#E8001D', fontSize: 10, fontWeight: 700 }}
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Controls (Below simulation for mobile) */}
          <div className="contents lg:block lg:col-span-4 order-2 lg:order-1 lg:space-y-8">
            <Card id="tour-controls" className="order-3 lg:order-none ten-card overflow-hidden">
              <CardHeader className="p-4 md:p-6 bg-gray-50/50 border-b border-gray-100">
                <CardTitle className={`text-base md:text-lg ${bn}`}>{t("params.title")}</CardTitle>
                <CardDescription className={`text-xs md:text-sm ${bn}`}>{t("params.description")}</CardDescription>
              </CardHeader>
              <CardContent className="p-4 md:p-6">
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-x-4 gap-y-6 md:gap-y-8">
                  <ControlSlider label={t("params.initialDistance")} value={s0} unit="m" min={0} max={500} step={1} onChange={setS0} color="bg-ten-red" lang={lang} bn={bn} />
                  <ControlSlider label={t("params.deerVelocity")} value={v} unit="m/s" min={5} max={100} step={1} onChange={setV} color="bg-ten-green" lang={lang} bn={bn} />
                  <ControlSlider label={t("params.tigerAcceleration")} value={a} unit="m/s²" min={0.5} max={10} step={0.1} onChange={setA} color="bg-ten-red" isFloat lang={lang} bn={bn} />
                  <ControlSlider label={t("params.reactionDelay")} value={delay} unit="s" min={0} max={5} step={0.1} onChange={setDelay} color="bg-gray-400" isFloat lang={lang} bn={bn} />
                </div>

                <div className="pt-4 md:pt-6 mt-6 md:mt-8 border-t border-gray-100 space-y-4 md:space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <label className={`text-sm font-bold ${bn}`}>{t("params.staminaLimit")}</label>
                      <p className={`text-[10px] md:text-xs text-gray-500 ${bn}`}>{t("params.staminaHint")}</p>
                    </div>
                    <Switch checked={staminaEnabled} onCheckedChange={setStaminaEnabled} className="data-[state=checked]:bg-ten-green" />
                  </div>
                  {staminaEnabled && (
                    <div className="animate-in fade-in slide-in-from-top-2">
                      <ControlSlider label={t("params.maxTime")} value={timeLimit} unit="s" min={5} max={60} step={1} onChange={setTimeLimit} color="bg-gray-500" lang={lang} bn={bn} />
                    </div>
                  )}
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
                    className="btn-primary-10ms w-full text-base py-6 shadow-lg shadow-success/20"
                  >
                    <Calculator className="w-5 h-5 mr-2" /> {t("solution.button")}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

      </div>

      {/* Origin Labs Footer */}
      <footer className="mt-12 py-8 bg-gray-900 text-gray-400 border-t border-gray-800">
        <div className="max-w-6xl mx-auto px-4 md:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img 
              src="https://cdn.10minuteschool.com/images/svg/Origin%20Labs%20Black.svg" 
              alt="Origin Labs Logo" 
              className="h-7 w-auto object-contain brightness-200" 
            />
            <span className="text-xs text-gray-500 font-medium">| 10 Minute School Innovation Division</span>
          </div>
          <p className="text-xs text-gray-500 text-center sm:text-right">
            NCTB Kinematics Physics Interception Simulator
          </p>
        </div>
      </footer>
    </div>
  </div>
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

interface ResultRowProps {
  label: string;
  value: string;
  color?: string;
  isBold?: boolean;
  bn: string;
}

function ResultRow({ label, value, color = "text-ten-ink", isBold = false, bn }: ResultRowProps) {
  return (
    <div className="flex justify-between py-2 md:py-3 border-b border-gray-50 last:border-0">
      <span className={`text-xs md:text-sm font-medium text-gray-500 ${bn}`}>{label}</span>
      <span className={`text-xs md:text-sm font-mono ${color} ${isBold ? "font-bold" : "font-medium"}`}>{value}</span>
    </div>
  );
}
