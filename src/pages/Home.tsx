import React, { useState, useMemo, useEffect, useRef } from "react";
import { motion, useAnimationFrame, AnimatePresence } from "framer-motion";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, ReferenceLine } from "recharts";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, Play, RefreshCw, AlertTriangle, CheckCircle2, Pause, Calculator } from "lucide-react";

// KaTeX imports
import 'katex/dist/katex.min.css';
import { InlineMath, BlockMath } from 'react-katex';

export default function Home() {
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

    setCurrentTime(prev => {
      const next = prev + delta;
      const max_t = staminaEnabled && !math.caught ? timeLimit : (math.caught ? math.total_time : 60);
      if (next >= max_t) {
        setIsPlaying(false);
        return max_t;
      }
      return next;
    });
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
  }, [s0, v, a, delay, staminaEnabled, timeLimit]);

  const isAtCatch = math.caught && currentTime >= math.total_time;

  const tigerCurrentPos = isAtCatch
    ? math.capture_dist
    : (currentTime < delay ? 0 : 0.5 * a * Math.pow(currentTime - delay, 2));

  const deerCurrentPos = isAtCatch
    ? math.capture_dist
    : (s0 + v * currentTime);

  // Scaling Logic: Map physics distance to screen pixels
  const leftMargin = 80;  // Space for tiger at 0m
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
      <div className="max-w-6xl mx-auto p-4 md:p-8 space-y-6 md:space-y-8">

        {/* Mobile-Friendly Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 md:pb-6 border-b-2 border-ten-red/10">
          <div className="flex items-center gap-3 md:gap-4">
            <div className="p-2.5 md:p-3 bg-ten-red rounded-xl shadow-lg shadow-ten-red/20 shrink-0">
              <Activity className="w-6 h-6 md:w-8 md:h-8 text-white" />
            </div>
            <div>
              <h1 className="text-xl md:text-3xl font-bold tracking-tight bn">গতির ইন্টারসেপশন সিমুলেটর</h1>
              <p className="text-gray-500 text-xs md:text-sm font-medium">Kinematics Simulator · পদার্থবিজ্ঞান</p>
            </div>
          </div>
          <div className="flex items-center gap-2 md:gap-3">
            <Badge variant="outline" className="px-2 md:px-3 py-1 rounded-full border-ten-red/20 text-ten-red bg-white text-[10px] md:text-xs font-semibold">
              বাঘ (Tiger)
            </Badge>
            <Badge variant="outline" className="px-2 md:px-3 py-1 rounded-full border-ten-green/20 text-ten-green bg-white text-[10px] md:text-xs font-semibold">
              হরিণ (Deer)
            </Badge>
          </div>
        </header>

        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-6 md:gap-8">
          <div className="lg:col-span-8 order-2 lg:order-2 space-y-6 md:space-y-8">
            <Card className="border-gray-200 rounded-[20px] md:rounded-[24px] shadow-md overflow-hidden bg-white">
              <div className="p-3 md:p-4 border-b border-gray-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-2 md:gap-3">
                  <div className={`w-2.5 h-2.5 md:w-3 md:h-3 rounded-full ${isPlaying ? 'bg-ten-red animate-pulse' : 'bg-gray-300'}`} />
                  <span className="text-[10px] md:text-xs font-bold text-gray-500 uppercase tracking-widest bn">
                    {isPlaying ? 'সিমুলেশন চলছে...' : 'সিমুলেশন ভিউ'}
                  </span>
                </div>
                <div className="flex gap-1.5 md:gap-2">
                  {isPlaying ? (
                    <Button onClick={handlePause} variant="outline" size="sm" className="h-8 md:h-10 rounded-full border-gray-300 hover:bg-gray-50 text-xs md:text-sm">
                      <Pause className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" /> থামাও
                    </Button>
                  ) : (
                    <Button onClick={handlePlay} className="h-8 md:h-10 rounded-full bg-ten-green hover:bg-ten-green/90 text-white shadow-lg shadow-ten-green/20 text-xs md:text-sm">
                      <Play className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" /> শুরু করো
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
                <svg className="absolute left-0 right-0 w-full" style={{ bottom: containerWidth < 768 ? "48px" : "76px" }} height="80" viewBox="0 0 800 80" preserveAspectRatio="none">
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

                <div className="absolute bottom-0 left-0 right-0 h-12 md:h-17" style={{ background: "linear-gradient(to bottom, #5c3d10 0%, #6b4812 40%, #7a5218 80%, #5a3d0e 100%)" }} />

                <div className="absolute bottom-0 left-0 right-0 h-6 flex items-end px-0 pointer-events-none opacity-40">
                  {markers.map((d) => (
                    <div key={d} className="absolute flex flex-col items-center" style={{ left: getX(d) }}>
                      <div className="w-px h-2 bg-white/40" />
                      <span className="text-[8px] font-mono text-white/60 mb-1">{d}m</span>
                    </div>
                  ))}
                </div>

                {/* Catch Point Indicator */}
                {math.caught && (currentTime >= math.total_time || (currentTime >= 10 && !isPlaying)) && (
                  <motion.div
                    initial={{ opacity: 0, scaleY: 0 }}
                    animate={{ opacity: 1, scaleY: 1 }}
                    className="absolute bottom-12 md:bottom-20 w-px h-16 md:h-24 bg-ten-red/30 border-l border-dashed border-ten-red/50 pointer-events-none origin-bottom"
                    style={{ left: getX(math.capture_dist) }}
                  >
                    <div className="absolute top-0 -translate-x-1/2 bg-ten-red text-[8px] text-white px-1 rounded bn font-bold">ধরা পড়ার স্থান</div>
                  </motion.div>
                )}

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
                  style={{ left: getX(tigerCurrentPos), bottom: containerWidth < 768 ? 46 : 80 }}
                >
                  <img src="/ezgif.com-animated-gif-maker (1).gif" alt="Tiger" className="h-16 md:h-28 w-auto object-contain -translate-x-full" />
                </motion.div>

                <motion.div
                  className="absolute left-0 flex items-end"
                  style={{ left: getX(deerCurrentPos), bottom: containerWidth < 768 ? 35 : 80 }}
                >
                  <img src="/ezgif.com-animated-gif-maker.gif" alt="Deer" className="h-14 md:h-27 w-auto object-contain -translate-x-[80%]" />
                </motion.div>

                {/* Timer Overlay */}
                <div className="absolute top-4 md:top-6 left-4 md:left-6">
                  <div className="bg-black/60 backdrop-blur-xl border border-white/10 rounded-xl md:rounded-2xl px-3 md:px-5 py-2 md:py-3 shadow-2xl">
                    <div className="text-[8px] md:text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5 md:mb-1 bn">অতিবাহিত সময়</div>
                    <div className="font-mono text-xl md:text-3xl font-bold text-white tabular-nums">
                      {currentTime.toFixed(2)}<span className="text-ten-red">s</span>
                    </div>
                  </div>
                </div>

                {/* Status Notifications */}
                {math.caught && currentTime >= math.total_time && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-ten-red text-white px-6 md:px-8 py-3 md:py-4 rounded-2xl md:rounded-3xl font-black text-lg md:text-2xl tracking-tighter shadow-2xl bn flex items-center gap-2 md:gap-3 z-10"
                  >
                    <CheckCircle2 className="w-5 h-5 md:w-8 md:h-8" /> ধরা পড়েছে!
                  </motion.div>
                )}

                {!math.caught && currentTime >= timeLimit && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-ten-green text-white px-6 md:px-8 py-3 md:py-4 rounded-2xl md:rounded-3xl font-black text-lg md:text-2xl tracking-tighter shadow-2xl bn flex items-center gap-2 md:gap-3 z-10"
                  >
                    <AlertTriangle className="w-5 h-5 md:w-8 md:h-8" /> বেঁচে গেল!
                  </motion.div>
                )}
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
              <Card className="border-gray-200 rounded-[20px] md:rounded-[24px] shadow-sm bg-white overflow-hidden">
                <CardHeader className="p-4 md:p-6 pb-2">
                  <CardTitle className="text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-widest bn">সিমুলেশন রিপোর্ট</CardTitle>
                </CardHeader>
                <CardContent className="p-4 md:p-6 pt-0">
                  <div className="space-y-0.5 md:space-y-1">
                    <div className="grid grid-cols-2 md:grid-cols-1 gap-x-6">
                      <ResultRow label="শুরুতে গ্যাপ" value={`${s0} m`} />
                      <ResultRow label="হরিণের বেগ" value={`${v} m/s`} color="text-ten-green" />
                      <ResultRow label="বাঘের ত্বরণ" value={`${a} m/s²`} color="text-ten-red" />

                      {(currentTime >= math.total_time || (currentTime >= 10 && !isPlaying) || (!isPlaying && currentTime === 0)) ? (
                        <>
                          <ResultRow label="ধরার সময়" value={math.caught ? `${math.total_time.toFixed(2)} s` : '> Max Time'} isBold />
                          <ResultRow label="অতিক্রান্ত দূরত্ব" value={math.caught ? `${math.capture_dist.toFixed(2)} m` : 'N/A'} isBold />
                        </>
                      ) : null}
                    </div>

                    {(currentTime >= math.total_time || (currentTime >= 10 && !isPlaying) || (!isPlaying && currentTime === 0)) ? (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pt-4 md:pt-6 mt-3 md:mt-4 border-t border-gray-100 flex items-center justify-between">
                        <span className="text-base md:text-lg font-bold bn">ফলাফল</span>
                        <Badge className={math.caught && currentTime >= math.total_time ? "bg-ten-red text-white bn px-3 py-1 text-lg" : "bg-ten-green text-white bn px-3 py-1 text-lg"}>
                          {math.caught && currentTime >= math.total_time ? "ধরা পড়েছে" : "বেঁচে গেল"}
                        </Badge>
                      </motion.div>
                    ) : (
                      <div className="py-8 flex flex-col items-center justify-center text-gray-400 gap-3 border-t border-gray-50 mt-4 animate-pulse">
                        <Activity className="w-5 h-5 animate-spin text-ten-red/40" />
                        <span className="text-[10px] bn font-medium tracking-wide">ডেটা বিশ্লেষণ চলছে...</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="border-gray-200 rounded-[20px] md:rounded-[24px] shadow-sm bg-white overflow-hidden">
                <CardHeader className="p-4 md:p-6 pb-0">
                  <CardTitle className="text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-widest bn">অবস্থান বনাম সময় গ্রাফ</CardTitle>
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
                      <Line type="monotone" dataKey="Tiger" stroke="#E8001D" strokeWidth={3} dot={false} isAnimationActive={false} />
                      <Line type="monotone" dataKey="Deer" stroke="#1CAB55" strokeWidth={3} dot={false} isAnimationActive={false} />
                      {math.caught && (
                        <ReferenceLine
                          x={math.total_time.toFixed(1)}
                          stroke="#E8001D"
                          strokeDasharray="4 4"
                          label={{ position: 'top', value: 'Intercept', fill: '#E8001D', fontSize: 10, fontWeight: 700 }}
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Controls (Above simulation for mobile) */}
          <div className="lg:col-span-4 order-1 lg:order-1 space-y-6 md:space-y-8">
            <Card className="border-gray-200 rounded-[20px] md:rounded-[24px] shadow-sm bg-white overflow-hidden">
              <CardHeader className="p-4 md:p-6 bg-gray-50/50 border-b border-gray-100">
                <CardTitle className="text-base md:text-lg bn">প্যারামিটার ঠিক করো</CardTitle>
                <CardDescription className="text-xs md:text-sm bn">তোমার পছন্দমতো সিমুলেশন সেটআপ করো</CardDescription>
              </CardHeader>
              <CardContent className="p-4 md:p-6">
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-x-4 gap-y-6 md:gap-y-8">
                  <ControlSlider label="শুরুতে দূরত্ব (s₀)" value={s0} unit="m" min={0} max={500} step={1} onChange={setS0} color="bg-ten-red" />
                  <ControlSlider label="হরিণের বেগ (v)" value={v} unit="m/s" min={5} max={100} step={1} onChange={setV} color="bg-ten-green" />
                  <ControlSlider label="বাঘের ত্বরণ (a)" value={a} unit="m/s²" min={0.5} max={10} step={0.1} onChange={setA} color="bg-ten-red" isFloat />
                  <ControlSlider label="রিঅ্যাকশন ডিলে (τ)" value={delay} unit="s" min={0} max={5} step={0.1} onChange={setDelay} color="bg-gray-400" isFloat />
                </div>

                <div className="pt-4 md:pt-6 mt-6 md:mt-8 border-t border-gray-100 space-y-4 md:space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <label className="text-sm font-bold bn">স্ট্যামিনা লিমিট</label>
                      <p className="text-[10px] md:text-xs text-gray-500 bn">বাঘ কতক্ষণ দৌড়াবে?</p>
                    </div>
                    <Switch checked={staminaEnabled} onCheckedChange={setStaminaEnabled} className="data-[state=checked]:bg-ten-green" />
                  </div>
                  {staminaEnabled && (
                    <div className="animate-in fade-in slide-in-from-top-2">
                      <ControlSlider label="সর্বোচ্চ সময়" value={timeLimit} unit="s" min={5} max={60} step={1} onChange={setTimeLimit} color="bg-gray-500" />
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
                  className="mt-6 md:mt-8"
                >
                  <Card className="border-ten-ink/20 bg-gradient-to-br from-ten-ink to-gray-900 shadow-2xl shadow-ten-ink/30 overflow-hidden cursor-pointer group transition-all hover:scale-[1.02] active:scale-[0.98]" onClick={() => setShowSolution(true)}>
                    <CardContent className="p-8 flex flex-col items-center text-center gap-5">
                      <div className="w-20 h-20 bg-white/10 rounded-3xl flex items-center justify-center group-hover:bg-white/20 transition-all duration-500 shadow-inner">
                        <Calculator className="w-10 h-10 text-white group-hover:rotate-12 transition-transform duration-500" />
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-white font-black text-xl md:text-2xl bn tracking-tight">ধাপে ধাপে সমাধান</h3>
                        <p className="text-white/70 text-sm bn font-medium max-w-[200px] mx-auto leading-relaxed">গাণিতিক বিশ্লেষণ ও ফলাফল দেখতে এখানে ক্লিক করো</p>
                      </div>
                      <div className="mt-2 px-4 py-1.5 bg-white/10 rounded-full text-[10px] font-bold text-white/50 uppercase tracking-widest bn group-hover:bg-white/20 transition-colors">
                        Click to Reveal
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Step-by-Step Solution Card */}
        <AnimatePresence>
          {showSolution && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              transition={{ type: 'spring', damping: 20, stiffness: 100 }}
              className="mt-8 overflow-hidden"
            >
              <Card className="border-gray-200 rounded-[20px] md:rounded-[24px] shadow-sm bg-white overflow-hidden">
                <CardHeader className="bg-gray-50/50 border-b border-gray-100 p-4 md:p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Calculator className="w-5 h-5 text-ten-red" />
                      <CardTitle className="text-lg bn">ধাপে ধাপে সমাধান</CardTitle>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-4 md:p-6 space-y-8 text-sm md:text-base">
                  {/* Problem statement and steps remain here */}

                  {/* Dynamic Problem Statement */}
                  <div className="space-y-3 bn p-5 bg-ten-red/5 border border-ten-red/10 rounded-2xl">
                    <div className="text-[10px] font-bold text-ten-red uppercase tracking-widest">গাণিতিক সমস্যা (উদ্দীপক)</div>
                    <p className="text-lg md:text-xl font-bold leading-relaxed">
                      একটি বাঘ তার সামনের <span className="text-ten-red underline decoration-2 underline-offset-4">{s0}</span> মিটার দূরে অবস্থিত একটি হরিণকে ধরার জন্য স্থির অবস্থান থেকে <span className="text-ten-red underline decoration-2 underline-offset-4">{a}</span> m/s² সুষম ত্বরণে দৌঁড়াতে থাকলো। হরিণটি <span className="text-ten-green underline decoration-2 underline-offset-4">{v}</span> m/s সমবেগে একই দিকে চলছে। <span className="text-ten-ink font-black underline decoration-ten-ink/30 decoration-dashed underline-offset-4">বাঘটি কি হরিণটিকে ধরতে পারবে?</span> গাণিতিকভাবে ব্যাখ্যা করো।
                    </p>
                  </div>

                  <div className="space-y-4 bn">
                    <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">গাণিতিক বিশ্লেষণ ও সমাধান</div>

                    {isPlaying && (
                      <div className="p-3 bg-gray-900 rounded-xl text-white font-mono text-xs flex justify-between items-center mb-4">
                        <span>সময়: {currentTime.toFixed(2)}s</span>
                        <span className="text-ten-red">বাঘ: {tigerCurrentPos.toFixed(1)}m</span>
                        <span className="text-ten-green">হরিণ: {deerCurrentPos.toFixed(1)}m</span>
                      </div>
                    )}

                    <p>ধরি, <InlineMath math="t" /> সেকেন্ড পরে বাঘটি হরিণটিকে ধরে ফেলবে।</p>

                    <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                      <p className="font-bold mb-2">হরিণের অতিক্রান্ত দূরত্ব:</p>
                      <BlockMath math={`s_{deer} = vt = ${v}t`} />
                    </div>

                    <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                      <p className="font-bold mb-2">বাঘের অতিক্রান্ত দূরত্ব:</p>
                      <BlockMath math={`s_{tiger} = ut + \\frac{1}{2}at^2 = 0 + \\frac{1}{2} \\cdot ${a} \\cdot t^2 = ${a / 2}t^2`} />
                    </div>

                    <p>শর্তমতে, বাঘটি হরিণটিকে ধরলে তাদের দূরত্বের পার্থক্য হবে <InlineMath math={`${s0}`} /> মিটার। অর্থাৎ:</p>

                    <div className="p-4 bg-ten-red/5 border border-ten-red/10 rounded-xl overflow-x-auto">
                      <BlockMath math={`s_{tiger} = s_0 + s_{deer}`} />
                      <BlockMath math={`${a / 2}t^2 = ${s0} + ${v}t`} />
                      <BlockMath math={`${a / 2}t^2 - ${v}t - ${s0} = 0`} />
                    </div>

                    <p>এটি একটি দ্বিঘাত সমীকরণ <InlineMath math="Ax^2 + Bx + C = 0" /> এর রূপান্তর। যেখানে,</p>
                    <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50 rounded-lg text-center font-mono text-sm mb-4">
                      <div>A = {a / 2}</div>
                      <div>B = -{v}</div>
                      <div>C = -{s0}</div>
                    </div>

                    <p>নিশ্চায়ক (Discriminant), <InlineMath math={`D = B^2 - 4AC = (-${v})^2 - 4 \\cdot (${a / 2}) \\cdot (-${s0}) = ${math.discriminant.toFixed(2)}`} /></p>

                    <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 overflow-x-auto">
                      {math.caught ? (
                        <>
                          <p className="mb-2">যেহেতু <InlineMath math="D > 0" />, তাই সমীকরণটির বাস্তব সমাধান আছে।</p>
                          <BlockMath math={`t = \\frac{-B \\pm \\sqrt{D}}{2A} = \\frac{${v} \\pm \\sqrt{${math.discriminant.toFixed(2)}}}{2 \\cdot ${a / 2}}`} />
                          <BlockMath math={`t = ${math.total_time.toFixed(2)} \\text{ sec}`} />
                          <p className="text-gray-500 text-xs italic mt-2">(শুধুমাত্র ধনাত্মক মান গ্রহণযোগ্য)</p>
                        </>
                      ) : (
                        <div className="p-4 bg-ten-red/10 border border-ten-red/20 rounded-xl text-ten-red font-bold flex items-center gap-3">
                          <AlertTriangle className="w-5 h-5" />
                          <span>নিশ্চায়ক ঋণাত্মক হওয়ায় বাঘটি হরিণটিকে কক্ষনো ধরতে পারবে না।</span>
                        </div>
                      )}
                    </div>

                    {math.caught && (
                      <div className="space-y-4">
                        <div className={`p-5 border rounded-2xl transition-all duration-500 ${currentTime >= math.total_time ? 'bg-ten-green text-white shadow-xl scale-105' : 'bg-gray-50 border-gray-100'}`}>
                          <p className="font-bold mb-2">ফলাফল বিশ্লেষণ:</p>
                          {staminaEnabled && math.total_time > timeLimit ? (
                            <div className="space-y-2">
                              <p className="text-ten-red font-bold flex items-center gap-2">
                                <AlertTriangle className="w-5 h-5" /> হরিণটি বেঁচে যাবে!
                              </p>
                              <p>বাঘের হরিণকে ধরার জন্য মোট সময় প্রয়োজন <InlineMath math={`${math.total_time.toFixed(2)}`} /> সেকেন্ড। কিন্তু বাঘের সর্বোচ্চ দৌড়ানোর ক্ষমতা (স্ট্যামিনা লিমিট) মাত্র <InlineMath math={`${timeLimit}`} /> সেকেন্ড। তাই বাঘটি ক্লান্ত হয়ে থেমে যাবে এবং হরিণটি বেঁচে যাবে।</p>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <p className={currentTime >= math.total_time ? "text-white font-bold underline" : "text-ten-green font-bold"}>
                                বাঘটি হরিণটিকে ধরতে পারবে।
                              </p>
                              <p>বাঘটি <InlineMath math={`${math.total_time.toFixed(2)}`} /> সেকেন্ড দৌড়ে <InlineMath math={`${math.capture_dist.toFixed(2)}`} /> মিটার পথ অতিক্রম করে হরিণটাকে ধরে ফেলবে।</p>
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

      </div>
    </div>
  );
}

function ControlSlider({ label, value, unit, min, max, step, onChange, color, isFloat = false }) {
  return (
    <div className="space-y-3 md:space-y-4">
      <div className="flex justify-between items-end">
        <label className="text-sm font-semibold bn">{label}</label>
        <span className={`text-sm font-bold ${color.replace('bg-', 'text-')}`}>{isFloat ? value.toFixed(1) : value} {unit}</span>
      </div>
      <Slider value={[value]} min={min} max={max} step={step} onValueChange={(v) => onChange(v[0])} className={`[&_[role=slider]]:${color}`} />
    </div>
  );
}

function ResultRow({ label, value, color = "text-ten-ink", isBold = false }) {
  return (
    <div className="flex justify-between py-2 md:py-3 border-b border-gray-50 last:border-0">
      <span className="text-xs md:text-sm font-medium text-gray-500 bn">{label}</span>
      <span className={`text-xs md:text-sm font-mono ${color} ${isBold ? "font-bold" : "font-medium"}`}>{value}</span>
    </div>
  );
}
