import { useState } from 'react';
import type { ProgressionPhase, RiskDimension } from '../types/emergency';

interface RiskChartsPanelProps {
  riskDimensions: RiskDimension[];
  scenarioProgression: ProgressionPhase[];
}

function getTierColor(tier: number): string {
  if (tier >= 4) return '#FF3B4A';
  if (tier === 3) return '#FF8A32';
  if (tier === 2) return '#FFC247';
  return '#00C878';
}

export function RiskChartsPanel({
  riskDimensions,
  scenarioProgression,
}: RiskChartsPanelProps) {
  const [activePhaseIndex, setActivePhaseIndex] = useState(0);

  const safeDimensions = Array.isArray(riskDimensions) ? riskDimensions : [];
  const safePhases = Array.isArray(scenarioProgression) ? scenarioProgression : [];
  const selectedPhase = safePhases[activePhaseIndex] ?? safePhases[0] ?? null;

  const chartHeight = Math.max(160, safeDimensions.length * 42 + 24);

  // Progression line coordinates
  const progWidth = 480;
  const progHeight = 165;
  const padX = 56;
  const padY = 24;
  const usableW = progWidth - padX * 2;
  const usableH = progHeight - padY * 2;

  const phasePoints = safePhases.map((phase, idx) => {
    const x =
      safePhases.length <= 1 ? progWidth / 2 : padX + (idx / (safePhases.length - 1)) * usableW;
    const clamped = Math.min(4, Math.max(1, Number(phase.relativeImpactIndex) || 2));
    const y = padY + ((4 - clamped) / 3) * usableH;
    return { x, y, phase, clamped };
  });

  const polylinePoints = phasePoints.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Risk Dimension Qualitative Severity Chart */}
      <div className="lg:col-span-6 p-4 sm:p-5 bg-[#0D1B2A] border border-[#1E3554] rounded-lg">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-bold text-[#F5F8FF]">
              Qualitative Risk Dimension Profile
            </h3>
            <p className="text-[11px] text-[#A8B5C7]">
              Qualitative tiers (1 Low · 2 Medium · 3 High · 4 Critical) — not physical telemetry
            </p>
          </div>
        </div>

        {safeDimensions.length === 0 ? (
          <p className="text-xs text-[#A8B5C7]">No risk dimensions generated.</p>
        ) : (
          <svg
            viewBox={`0 0 500 ${chartHeight}`}
            className="w-full h-auto"
            role="img"
            aria-label="Qualitative risk severity tiers across risk categories"
          >
            {[1, 2, 3, 4].map((tier) => {
              const x = 190 + (tier / 4) * 260;
              return (
                <g key={tier}>
                  <line
                    x1={x}
                    y1={8}
                    x2={x}
                    y2={chartHeight - 18}
                    stroke="#1E3554"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={x}
                    y={chartHeight - 4}
                    textAnchor="middle"
                    fill="#6F829C"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    T{tier}
                  </text>
                </g>
              );
            })}

            {safeDimensions.map((dim, idx) => {
              const tier = Math.min(4, Math.max(1, Number(dim.severityLevelNumeric) || 2));
              const y = 16 + idx * 42;
              const barW = (tier / 4) * 260;
              const color = getTierColor(tier);
              const label =
                dim.category.length > 25 ? `${dim.category.slice(0, 24)}…` : dim.category;

              return (
                <g key={dim.category}>
                  <text
                    x={0}
                    y={y + 15}
                    fill="#F5F8FF"
                    fontSize="11.5"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {label}
                  </text>
                  <rect
                    x={190}
                    y={y + 2}
                    width={260}
                    height={18}
                    rx={4}
                    fill="#13243A"
                  />
                  <rect
                    x={190}
                    y={y + 2}
                    width={barW}
                    height={18}
                    rx={4}
                    fill={color}
                  />
                  <text
                    x={460}
                    y={y + 15}
                    fill={color}
                    fontSize="10.5"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {dim.severity}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Right: Interactive Scenario Progression Timeline & Trajectory */}
      <div className="lg:col-span-6 p-4 sm:p-5 bg-[#0D1B2A] border border-[#1E3554] rounded-lg flex flex-col justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-[#F5F8FF]">
            Interactive Scenario Progression (Simulation Lab)
          </h3>
          <p className="text-[11px] text-[#A8B5C7]">
            Click a phase below to inspect projected operational shifts and escalation triggers
          </p>
        </div>

        {safePhases.length > 0 && (
          <>
            <svg
              viewBox={`0 0 ${progWidth} ${progHeight}`}
              className="w-full h-auto"
              role="img"
              aria-label="Hypothetical scenario progression across phases"
            >
              {[1, 2, 3, 4].map((lvl) => {
                const y = padY + ((4 - lvl) / 3) * usableH;
                return (
                  <g key={lvl}>
                    <line x1={padX} y1={y} x2={progWidth - padX} y2={y} stroke="#1E3554" />
                    <text
                      x={12}
                      y={y + 4}
                      fill="#6F829C"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {lvl === 4 ? 'CRIT' : lvl === 3 ? 'HIGH' : lvl === 2 ? 'MED' : 'LOW'}
                    </text>
                  </g>
                );
              })}

              {phasePoints.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#00D4FF"
                  strokeWidth="2.5"
                  points={polylinePoints}
                />
              )}

              {phasePoints.map((pt, idx) => {
                const isActive = idx === activePhaseIndex;
                const dotColor = getTierColor(pt.clamped);
                return (
                  <g
                    key={pt.phase.phaseNumber}
                    className="cursor-pointer"
                    onClick={() => setActivePhaseIndex(idx)}
                  >
                    {isActive && (
                      <circle cx={pt.x} cy={pt.y} r={11} fill="#00D4FF" fillOpacity={0.2} />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 6.5 : 5}
                      fill={dotColor}
                      stroke="#07111F"
                      strokeWidth="2"
                    />
                    <text
                      x={pt.x}
                      y={progHeight - 4}
                      textAnchor="middle"
                      fill={isActive ? '#00D4FF' : '#A8B5C7'}
                      fontSize="10.5"
                      fontWeight={isActive ? '700' : '500'}
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      P{pt.phase.phaseNumber} · {pt.phase.timeframe.slice(0, 14)}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="flex flex-wrap gap-2">
              {safePhases.map((phase, idx) => (
                <button
                  key={phase.phaseNumber}
                  type="button"
                  onClick={() => setActivePhaseIndex(idx)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer transition-colors ${
                    idx === activePhaseIndex
                      ? 'bg-[#168BFF]/20 border-[#00D4FF] text-[#F5F8FF]'
                      : 'bg-[#13243A] border-[#1E3554] text-[#A8B5C7] hover:text-[#F5F8FF]'
                  }`}
                >
                  Phase {phase.phaseNumber}: {phase.timeframe}
                </button>
              ))}
            </div>

            {selectedPhase && (
              <div className="p-3.5 bg-[#13243A] border border-[#1E3554] rounded-lg space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#F5F8FF]">{selectedPhase.title}</span>
                  <span className="font-mono-tabular text-[#00D4FF]">{selectedPhase.timeframe}</span>
                </div>
                <p className="text-[#A8B5C7] leading-relaxed">{selectedPhase.projectedConditions}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-[#1E3554]">
                  <div>
                    <span className="font-semibold text-[#FFC247]">Critical Trigger: </span>
                    <span className="text-[#A8B5C7]">{selectedPhase.criticalTrigger}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#00C878]">Priority Focus: </span>
                    <span className="text-[#A8B5C7]">{selectedPhase.priorityFocus}</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
