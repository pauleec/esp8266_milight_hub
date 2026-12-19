import React from "react";
import { Sparkles } from "lucide-react";

export interface MiBoxerHardwareModeSpec {
  id: number; // 1..9
  code: string;
  nameEn: string;
  nameZh: string;
  shortEn: string;
  shortZh: string;
  descEn: string;
  descZh: string;
  keyframe: string;
  baseDurationSec: number; // @ default speed step 5 (range 1..9)
  timingFn: string;
  previewGradient: string;
  accentHex: string;
}

export const MIBOXER_HARDWARE_MODES: MiBoxerHardwareModeSpec[] = [
  {
    id: 1,
    code: "M1",
    nameEn: "7-Color Smooth Fade",
    nameZh: "七彩平滑渐变",
    shortEn: "7-Color Fade",
    shortZh: "七彩渐变",
    descEn: "Continuous rainbow crossfade across all 7 spectrum colors",
    descZh: "红橙黄绿青蓝紫七色柔和循环渐变",
    keyframe: "mbx-mode-1-rainbow-fade",
    baseDurationSec: 6.0,
    timingFn: "linear",
    previewGradient: "linear-gradient(90deg, #ef4444, #f59e0b, #10b981, #06b6d4, #6366f1, #d946ef, #ef4444)",
    accentHex: "#ec4899",
  },
  {
    id: 2,
    code: "M2",
    nameEn: "White Breathe Swell",
    nameZh: "白光柔和呼吸",
    shortEn: "White Breathe",
    shortZh: "白光呼吸",
    descEn: "Warm/pure white sinusoidal breathing fade up and down",
    descZh: "纯净暖白光平滑明暗呼吸起伏",
    keyframe: "mbx-mode-2-white-breathe",
    baseDurationSec: 3.6,
    timingFn: "ease-in-out",
    previewGradient: "linear-gradient(90deg, #475569, #fef3c7, #ffffff, #fde68a, #475569)",
    accentHex: "#f59e0b",
  },
  {
    id: 3,
    code: "M3",
    nameEn: "RGB Breathe Cycle",
    nameZh: "三原色呼吸渐变",
    shortEn: "RGB Breathe",
    shortZh: "RGB 呼吸",
    descEn: "Red, Green, and Blue breathing swells in sequence",
    descZh: "红、绿、蓝三原色依次明暗呼吸切换",
    keyframe: "mbx-mode-3-rgb-breathe",
    baseDurationSec: 4.8,
    timingFn: "ease-in-out",
    previewGradient: "linear-gradient(90deg, #ef4444, #1e293b, #22c55e, #1e293b, #3b82f6)",
    accentHex: "#8b5cf6",
  },
  {
    id: 4,
    code: "M4",
    nameEn: "7-Color Snap Jump",
    nameZh: "七彩跳变律动",
    shortEn: "7-Color Jump",
    shortZh: "七彩跳变",
    descEn: "Crisp rhythmic step-jump across 7 vibrant colors",
    descZh: "七种鲜艳色彩按节拍干脆跳变",
    keyframe: "mbx-mode-4-seven-jump",
    baseDurationSec: 3.5,
    timingFn: "steps(7, end)",
    previewGradient: "repeating-linear-gradient(90deg, #ef4444 0 14%, #f59e0b 14% 28%, #22c55e 28% 42%, #06b6d4 42% 57%, #3b82f6 57% 71%, #a855f7 71% 85%, #ec4899 85% 100%)",
    accentHex: "#06b6d4",
  },
  {
    id: 5,
    code: "M5",
    nameEn: "Disco Party Strobe",
    nameZh: "迪斯科高频频闪",
    shortEn: "Disco Strobe",
    shortZh: "动感频闪",
    descEn: "High-energy multi-color party flash & strobe",
    descZh: "多色高对比派对爆闪律动",
    keyframe: "mbx-mode-5-disco-strobe",
    baseDurationSec: 1.4,
    timingFn: "steps(2, end)",
    previewGradient: "repeating-linear-gradient(90deg, #ffffff 0 16%, #0f172a 16% 32%, #f43f5e 32% 48%, #0f172a 48% 64%, #38bdf8 64% 80%, #0f172a 80% 100%)",
    accentHex: "#f43f5e",
  },
  {
    id: 6,
    code: "M6",
    nameEn: "Crimson Swell & Flash",
    nameZh: "绯红呼吸 + 三闪",
    shortEn: "Red Swell",
    shortZh: "红光呼吸闪",
    descEn: "Red brightness ramp up followed by 3 crisp pulses",
    descZh: "红光渐亮呼吸后伴随三次律动闪烁",
    keyframe: "mbx-mode-6-red-swell",
    baseDurationSec: 3.2,
    timingFn: "ease-in-out",
    previewGradient: "linear-gradient(90deg, #450a0a, #dc2626, #fca5a5, #ef4444, #450a0a)",
    accentHex: "#ef4444",
  },
  {
    id: 7,
    code: "M7",
    nameEn: "Emerald Swell & Flash",
    nameZh: "翡翠绿呼吸 + 三闪",
    shortEn: "Green Swell",
    shortZh: "绿光呼吸闪",
    descEn: "Emerald green brightness ramp followed by 3 crisp pulses",
    descZh: "翠绿光渐亮呼吸后伴随三次律动闪烁",
    keyframe: "mbx-mode-7-green-swell",
    baseDurationSec: 3.2,
    timingFn: "ease-in-out",
    previewGradient: "linear-gradient(90deg, #052e16, #16a34a, #86efac, #22c55e, #052e16)",
    accentHex: "#10b981",
  },
  {
    id: 8,
    code: "M8",
    nameEn: "Sapphire Swell & Flash",
    nameZh: "深海蓝呼吸 + 三闪",
    shortEn: "Blue Swell",
    shortZh: "蓝光呼吸闪",
    descEn: "Deep sapphire blue ramp followed by 3 crisp pulses",
    descZh: "深海蓝渐亮呼吸后伴随三次律动闪烁",
    keyframe: "mbx-mode-8-blue-swell",
    baseDurationSec: 3.2,
    timingFn: "ease-in-out",
    previewGradient: "linear-gradient(90deg, #172554, #2563eb, #93c5fd, #3b82f6, #172554)",
    accentHex: "#3b82f6",
  },
  {
    id: 9,
    code: "M9",
    nameEn: "Grand Hybrid Chase",
    nameZh: "全彩渐变跳变混动",
    shortEn: "Hybrid Chase",
    shortZh: "全彩混动",
    descEn: "Combined crossfade, breathe, and color-flash showcase cycle",
    descZh: "融合渐变、呼吸与律动跳变的综合流光秀",
    keyframe: "mbx-mode-9-hybrid-chase",
    baseDurationSec: 5.2,
    timingFn: "ease-in-out",
    previewGradient: "linear-gradient(90deg, #f43f5e, #f59e0b, #ffffff, #10b981, #3b82f6, #a855f7)",
    accentHex: "#a855f7",
  },
];

export function getHardwareModeSpec(modeNum: number | null | undefined): MiBoxerHardwareModeSpec | null {
  if (typeof modeNum !== "number" || !Number.isFinite(modeNum)) return null;
  // MiBoxer REST/RF uses 1..9 (some legacy protocols report 0..8; normalize 0 -> 1 if bulb_mode === 'scene')
  const normalized = modeNum === 0 ? 1 : modeNum;
  return MIBOXER_HARDWARE_MODES.find((m) => m.id === normalized) || null;
}

export function extractActiveHardwareMode(state: Record<string, any> | undefined | null): number | null {
  if (!state || state.state !== "ON") return null;
  const bm = String(state.bulb_mode || "").toLowerCase();
  if (bm && bm !== "scene") return null;
  if (typeof state.mode === "number" && Number.isFinite(state.mode)) {
    const m = Math.max(1, Math.min(9, state.mode === 0 ? 1 : Math.round(state.mode)));
    if (bm === "scene" || (!state.color_mode || state.color_mode === "brightness")) {
      return m;
    }
  }
  return null;
}

/** Speed step 1 (slowest) .. 5 (default) .. 9 (fastest) -> multiplier */
export function computeModeCycleDurationSec(spec: MiBoxerHardwareModeSpec, speedStep = 5): number {
  const clamped = Math.max(1, Math.min(9, Math.round(speedStep)));
  // Step 1 = 2.1x slower, Step 5 = 1.0x, Step 9 = 0.36x (nearly 3x faster)
  const scale = Math.pow(0.84, clamped - 5);
  return Number(Math.max(0.38, spec.baseDurationSec * scale).toFixed(2));
}

export const HARDWARE_MODE_GLOBAL_CSS = `
@keyframes mbx-mode-1-rainbow-fade {
  0%, 100% { background-color: #ef4444; border-color: rgba(239,68,68,0.8); box-shadow: 0 4px 18px -4px rgba(239,68,68,0.48); }
  16%      { background-color: #f59e0b; border-color: rgba(245,158,11,0.8); box-shadow: 0 4px 18px -4px rgba(245,158,11,0.48); }
  33%      { background-color: #10b981; border-color: rgba(16,185,129,0.8); box-shadow: 0 4px 18px -4px rgba(16,185,129,0.48); }
  50%      { background-color: #06b6d4; border-color: rgba(6,182,212,0.8); box-shadow: 0 4px 18px -4px rgba(6,182,212,0.48); }
  66%      { background-color: #3b82f6; border-color: rgba(59,130,246,0.8); box-shadow: 0 4px 18px -4px rgba(59,130,246,0.48); }
  83%      { background-color: #d946ef; border-color: rgba(217,70,239,0.8); box-shadow: 0 4px 18px -4px rgba(217,70,239,0.48); }
}
@keyframes mbx-mode-2-white-breathe {
  0%, 100% { background-color: #64748b; opacity: 0.48; box-shadow: 0 2px 8px -3px rgba(251,191,36,0.15); }
  50%      { background-color: #fde68a; opacity: 1; box-shadow: 0 6px 22px -3px rgba(251,191,36,0.65); }
}
@keyframes mbx-mode-3-rgb-breathe {
  0%, 100% { background-color: #ef4444; opacity: 0.95; }
  16%      { background-color: #7f1d1d; opacity: 0.42; }
  33%      { background-color: #22c55e; opacity: 0.95; }
  50%      { background-color: #14532d; opacity: 0.42; }
  66%      { background-color: #3b82f6; opacity: 0.95; }
  83%      { background-color: #1e3a8a; opacity: 0.42; }
}
@keyframes mbx-mode-4-seven-jump {
  0%   { background-color: #ef4444; }
  14%  { background-color: #f59e0b; }
  28%  { background-color: #eab308; }
  42%  { background-color: #22c55e; }
  57%  { background-color: #06b6d4; }
  71%  { background-color: #3b82f6; }
  85%  { background-color: #d946ef; }
  100% { background-color: #ef4444; }
}
@keyframes mbx-mode-5-disco-strobe {
  0%   { background-color: #ffffff; opacity: 1; }
  25%  { background-color: #f43f5e; opacity: 0.35; }
  50%  { background-color: #38bdf8; opacity: 1; }
  75%  { background-color: #a855f7; opacity: 0.35; }
  100% { background-color: #ffffff; opacity: 1; }
}
@keyframes mbx-mode-6-red-swell {
  0%, 100% { background-color: #7f1d1d; opacity: 0.45; }
  55%      { background-color: #ef4444; opacity: 1; }
  65%      { background-color: #450a0a; opacity: 0.3; }
  75%      { background-color: #fca5a5; opacity: 1; }
  85%      { background-color: #450a0a; opacity: 0.3; }
  93%      { background-color: #ef4444; opacity: 1; }
}
@keyframes mbx-mode-7-green-swell {
  0%, 100% { background-color: #14532d; opacity: 0.45; }
  55%      { background-color: #22c55e; opacity: 1; }
  65%      { background-color: #052e16; opacity: 0.3; }
  75%      { background-color: #86efac; opacity: 1; }
  85%      { background-color: #052e16; opacity: 0.3; }
  93%      { background-color: #22c55e; opacity: 1; }
}
@keyframes mbx-mode-8-blue-swell {
  0%, 100% { background-color: #1e3a8a; opacity: 0.45; }
  55%      { background-color: #3b82f6; opacity: 1; }
  65%      { background-color: #172554; opacity: 0.3; }
  75%      { background-color: #93c5fd; opacity: 1; }
  85%      { background-color: #172554; opacity: 0.3; }
  93%      { background-color: #3b82f6; opacity: 1; }
}
@keyframes mbx-mode-9-hybrid-chase {
  0%, 100% { background-color: #f43f5e; transform: scale(1); }
  20%      { background-color: #f59e0b; }
  40%      { background-color: #ffffff; }
  55%      { background-color: #10b981; }
  75%      { background-color: #3b82f6; }
  90%      { background-color: #a855f7; }
}
@keyframes mbx-bar-shimmer {
  0%   { background-position: 0% 50%; }
  100% { background-position: 200% 50%; }
}
`;

export function HardwareModeStyleTag() {
  return <style dangerouslySetInnerHTML={{ __html: HARDWARE_MODE_GLOBAL_CSS }} />;
}

/** Named M1..M9 Grid + Speed Step Readout & S-/S+ Buttons for Zone & Group Inspectors */
export function InspectorHardwareEffectsPanel(props: {
  isZh: boolean;
  activeMode: number | null;
  speedStep: number;
  isGroup?: boolean;
  onSelectMode: (modeNum: number) => void;
  onStepSpeed: (delta: -1 | 1) => void;
}) {
  const { isZh, activeMode, speedStep, isGroup, onSelectMode, onStepSpeed } = props;
  const activeSpec = getHardwareModeSpec(activeMode);

  return (
    <div className="space-y-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles size={13} className={activeSpec ? "text-fuchsia-600 animate-spin" : "text-slate-400"} style={{ animationDuration: "4s" }} />
          <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100">
            {isGroup
              ? isZh
                ? "群组动态模式 (M1–M9)"
                : "Group Hardware Modes (M1–M9)"
              : isZh
              ? "硬件动态模式 (M1–M9)"
              : "Hardware Modes (M1–M9)"}
          </span>
        </div>

        <div className="inline-flex items-center gap-1">
          <span
            title={isZh ? "灯具硬件速度档位（1=最慢，9=最快）" : "Hardware effect speed step (1=Slowest, 9=Fastest)"}
            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-extrabold text-slate-600 dark:text-slate-300"
          >
            {isZh ? `速度 ${speedStep}/9` : `Spd ${speedStep}/9`}
          </span>
          <button
            type="button"
            onClick={() => onStepSpeed(-1)}
            title={isZh ? "减慢动态变化速度 (S-)" : "Slow down hardware mode (S-)"}
            className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[10.5px] font-extrabold hover:border-fuchsia-400 active:scale-95 cursor-pointer transition"
          >
            S-
          </button>
          <button
            type="button"
            onClick={() => onStepSpeed(1)}
            title={isZh ? "加快动态变化速度 (S+)" : "Speed up hardware mode (S+)"}
            className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[10.5px] font-extrabold hover:border-fuchsia-400 active:scale-95 cursor-pointer transition"
          >
            S+
          </button>
        </div>
      </div>

      {activeSpec && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-fuchsia-400/45 bg-fuchsia-500/10 px-2.5 py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-4 h-4 rounded-md border border-black/15 shrink-0"
              style={{
                animation: `${activeSpec.keyframe} ${computeModeCycleDurationSec(activeSpec, speedStep)}s ${activeSpec.timingFn} infinite`,
              }}
            />
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                {activeSpec.code} · {isZh ? activeSpec.nameZh : activeSpec.nameEn}
              </div>
              <div className="text-[10px] text-slate-600 dark:text-slate-300 truncate">
                {isZh ? activeSpec.descZh : activeSpec.descEn}
              </div>
            </div>
          </div>
          <span className="text-[10px] font-mono font-bold text-fuchsia-700 dark:text-fuchsia-300 shrink-0">
            {computeModeCycleDurationSec(activeSpec, speedStep)}s
          </span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1.5">
        {MIBOXER_HARDWARE_MODES.map((m) => {
          const isAct = activeMode === m.id;
          const dur = computeModeCycleDurationSec(m, speedStep);
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMode(m.id)}
              title={isZh ? `${m.code}: ${m.descZh}` : `${m.code}: ${m.descEn}`}
              className={`group relative overflow-hidden rounded-lg border px-2 py-1.5 text-left cursor-pointer transition focus-visible:ring-2 focus-visible:ring-fuchsia-500 ${
                isAct
                  ? "border-fuchsia-500 bg-fuchsia-500/15 ring-1 ring-fuchsia-500/45 shadow-xs"
                  : "border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/80 hover:border-fuchsia-400"
              }`}
            >
              <div
                className="h-1 w-full rounded-full mb-1"
                style={{
                  backgroundImage: m.previewGradient,
                  backgroundSize: "200% 100%",
                  animation: isAct ? `mbx-bar-shimmer ${dur}s linear infinite` : undefined,
                }}
              />
              <div className="flex items-center justify-between gap-1">
                <span className={`text-[10.5px] font-extrabold ${isAct ? "text-fuchsia-800 dark:text-fuchsia-200" : "text-slate-800 dark:text-slate-100"}`}>
                  {m.code}
                </span>
                {isAct && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ animation: `${m.keyframe} ${dur}s ${m.timingFn} infinite` }}
                  />
                )}
              </div>
              <div className="text-[9.5px] font-bold text-slate-600 dark:text-slate-300 truncate leading-tight">
                {isZh ? m.shortZh : m.shortEn}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Compact inline Tile `✨ Mode ▾` + `[S-][S+]` pill row for Zone & Group Tiles */
export function TileCompactModeControls(props: {
  isZh: boolean;
  activeMode: number | null;
  speedStep: number;
  onSelectMode: (modeNum: number) => void;
  onStepSpeed: (delta: -1 | 1) => void;
}) {
  const { isZh, activeMode, speedStep, onSelectMode, onStepSpeed } = props;
  const spec = getHardwareModeSpec(activeMode);

  return (
    <div className="inline-flex items-center gap-1" data-no-card-select="1">
      <select
        data-no-card-select="1"
        value={activeMode ? String(activeMode) : ""}
        onChange={(e) => {
          const v = parseInt(e.target.value, 10);
          if (v >= 1 && v <= 9) onSelectMode(v);
        }}
        title={isZh ? "切换硬件内置动态模式 (M1–M9)" : "Activate built-in MiBoxer hardware dynamic mode (M1–M9)"}
        className={`min-h-[34px] h-8 md:h-7 px-2 rounded-lg text-[10.5px] font-extrabold border cursor-pointer leading-tight transition lg-pill ${
          spec
            ? "border-cyan-500 bg-cyan-500/20 dark:bg-cyan-500/25 text-cyan-950 dark:text-cyan-100"
            : "border-cyan-500/35 dark:border-cyan-400/30 bg-white/85 dark:bg-slate-800/90 hover:bg-cyan-500/12 text-cyan-900 dark:text-cyan-100"
        }`}
      >
        <option value="">{isZh ? "✨ 动态 ▾" : "✨ Mode ▾"}</option>
        {MIBOXER_HARDWARE_MODES.map((m) => (
          <option key={m.id} value={String(m.id)} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
            {m.code} · {isZh ? m.shortZh : m.shortEn}
          </option>
        ))}
      </select>

      {spec && (
        <>
          <button
            type="button"
            onClick={() => onStepSpeed(-1)}
            title={isZh ? `减速 S-（当前 ${speedStep}/9）` : `Slow down S- (Speed ${speedStep}/9)`}
            className="h-6 px-1.5 rounded-md text-[9.5px] font-extrabold border border-cyan-500/45 bg-cyan-500/15 dark:bg-slate-800/90 hover:bg-cyan-500/25 text-cyan-900 dark:text-cyan-100 cursor-pointer"
          >
            S-
          </button>
          <button
            type="button"
            onClick={() => onStepSpeed(1)}
            title={isZh ? `加速 S+（当前 ${speedStep}/9）` : `Speed up S+ (Speed ${speedStep}/9)`}
            className="h-6 px-1.5 rounded-md text-[9.5px] font-extrabold border border-cyan-500/45 bg-cyan-500/15 dark:bg-slate-800/90 hover:bg-cyan-500/25 text-cyan-900 dark:text-cyan-100 cursor-pointer"
          >
            S+
          </button>
        </>
      )}
    </div>
  );
}
