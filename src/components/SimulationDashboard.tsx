import { lazy, Suspense, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  CheckSquare,
  Download,
  FileText,
  HelpCircle,
  Info,
  Layers,
  Loader2,
  MapPin,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Square,
} from 'lucide-react';
import type {
  NormalizedApiError,
  RiskLevel,
  SimulationAnalysis,
  SimulationRetryState,
} from '../types/emergency';

const SaferPlaceMap = lazy(() =>
  import('./SaferPlaceMap').then((m) => ({ default: m.SaferPlaceMap }))
);
const RiskChartsPanel = lazy(() =>
  import('./RiskChartsPanel').then((m) => ({ default: m.RiskChartsPanel }))
);

interface SimulationDashboardProps {
  analysis: SimulationAnalysis | null;
  isAnalyzing: boolean;
  analysisStage: string;
  retryState: SimulationRetryState | null;
  error: NormalizedApiError | null;
  onRetryAnalysis: () => void;
  onSavePlan: (analysis: SimulationAnalysis) => void;
  onDownloadPlan: (analysis: SimulationAnalysis) => void;
  onDownloadPdfReport: (analysis: SimulationAnalysis) => void;
  justSaved: boolean;
}

function getRiskVisuals(riskLevel: RiskLevel): {
  containerClass: string;
  labelClass: string;
  icon: typeof ShieldCheck;
} {
  switch (riskLevel) {
    case 'LOW RISK':
      return {
        containerClass: 'bg-[#00C878]/10 border-[#00C878]/40 text-[#F5F8FF]',
        labelClass: 'text-[#00C878]',
        icon: ShieldCheck,
      };
    case 'MEDIUM RISK':
      return {
        containerClass: 'bg-[#FFC247]/10 border-[#FFC247]/40 text-[#F5F8FF]',
        labelClass: 'text-[#FFC247]',
        icon: AlertTriangle,
      };
    case 'HIGH RISK':
      return {
        containerClass: 'bg-[#FF8A32]/15 border-[#FF8A32]/45 text-[#F5F8FF]',
        labelClass: 'text-[#FF8A32]',
        icon: ShieldAlert,
      };
    case 'CRITICAL':
      return {
        containerClass: 'bg-[#FF3B4A]/15 border-[#FF3B4A]/45 text-[#F5F8FF]',
        labelClass: 'text-[#FF3B4A]',
        icon: AlertOctagon,
      };
  }
}

function getSeverityTextClass(severity: string): string {
  switch (severity.toUpperCase()) {
    case 'CRITICAL':
      return 'text-[#FF3B4A]';
    case 'HIGH':
      return 'text-[#FF8A32]';
    case 'MEDIUM':
      return 'text-[#FFC247]';
    default:
      return 'text-[#00C878]';
  }
}

function getClassificationColor(classification: string): string {
  switch (classification) {
    case 'Stated Fact':
      return 'text-[#00C878]';
    case 'Assumption':
      return 'text-[#FFC247]';
    case 'Unsupported Claim':
      return 'text-[#FF3B4A]';
    default:
      return 'text-[#00D4FF]';
  }
}

export function SimulationDashboard({
  analysis,
  isAnalyzing,
  analysisStage,
  retryState,
  error,
  onRetryAnalysis,
  onSavePlan,
  onDownloadPlan,
  onDownloadPdfReport,
  justSaved,
}: SimulationDashboardProps) {
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});

  if (isAnalyzing) {
    return (
      <div
        className="bg-[#13243A] border border-[#1E3554] rounded-xl p-6 sm:p-8 space-y-6"
        aria-busy="true"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#1E3554] pb-5">
          <div className="flex items-start gap-3">
            <Loader2
              className="w-5 h-5 text-[#00D4FF] animate-spin shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <h2 className="font-display text-lg font-bold text-[#F5F8FF]">
                {retryState?.isRetrying
                  ? `AI Provider Temporarily Busy — Retrying (${retryState.attempt} of ${retryState.maxRetries})`
                  : 'Executing 5-Layer AI Intelligence Pipeline'}
              </h2>
              <p className="mt-1 text-sm text-[#A8B5C7]">
                {retryState?.isRetrying ? retryState.statusMessage : analysisStage}
              </p>
            </div>
          </div>
          {retryState?.isRetrying && (
            <span className="font-mono-tabular text-xs font-semibold text-[#FFC247] bg-[#0D1B2A] border border-[#FFC247]/40 px-3 py-1.5 rounded-md shrink-0">
              Backoff Wait: {retryState.waitSeconds}s
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-24 bg-[#0D1B2A] border border-[#1E3554] rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="h-44 bg-[#0D1B2A] border border-[#1E3554] rounded-lg animate-pulse" />
      </div>
    );
  }

  if (error) {
    const isTransient = error.httpStatus === 503 || error.httpStatus === 429;
    return (
      <div
        role="alert"
        className={`border rounded-xl p-6 sm:p-7 ${
          isTransient
            ? 'bg-[#FFC247]/10 border-[#FFC247]/45 text-[#F5F8FF]'
            : 'bg-[#FF3B4A]/10 border-[#FF3B4A]/45 text-[#F5F8FF]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5">
          <div className="flex items-start gap-3.5 max-w-2xl">
            {isTransient ? (
              <AlertTriangle className="w-5 h-5 text-[#FFC247] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertOctagon className="w-5 h-5 text-[#FF3B4A] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#A8B5C7] mb-1">
                <span>HTTP {error.httpStatus}</span>
                <span aria-hidden="true">·</span>
                <span>{error.code}</span>
              </div>
              <h2 className="font-display text-lg font-bold text-[#F5F8FF]">
                {isTransient
                  ? 'AI Analysis Service Temporarily Unavailable'
                  : 'Unable to Complete Scenario Analysis'}
              </h2>
              <p className="mt-1.5 text-sm text-[#F5F8FF]/90 leading-relaxed">{error.message}</p>
              <p className="mt-2 text-xs font-medium text-[#A8B5C7]">
                Your scenario inputs remain preserved above—no fabricated AI analysis is displayed when the provider cannot respond.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRetryAnalysis}
            disabled={isAnalyzing}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#07111F] bg-[#00D4FF] hover:bg-[#38DFFF] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Retry Analysis</span>
          </button>
        </div>
      </div>
    );
  }

  if (
    !analysis ||
    !analysis.dangerAssessment ||
    !analysis.dangerAssessment.riskLevel ||
    !analysis.sixQuestions ||
    !analysis.resolvedLocation
  ) {
    return (
      <div className="bg-[#13243A] border border-[#1E3554] rounded-xl p-8 text-center">
        <h2 className="font-display text-xl font-bold text-[#F5F8FF]">
          Ready to Analyse an Emergency Scenario
        </h2>
        <p className="mt-2 text-sm text-[#A8B5C7] max-w-xl mx-auto leading-relaxed">
          Enter a hypothetical emergency above and click <strong className="text-[#F5F8FF]">ANALYSE EMERGENCY</strong>, or select one of the Exhibition Demonstration Scenarios and click <strong className="text-[#F5F8FF]">RUN DEMONSTRATION</strong>.
        </p>
      </div>
    );
  }

  const riskVisuals = getRiskVisuals(analysis.dangerAssessment.riskLevel);
  const RiskIcon = riskVisuals.icon;

  const nearbyList = Array.isArray(analysis.nearbyCandidates) ? analysis.nearbyCandidates : [];
  const selectedPlace =
    nearbyList.find((p) => p.id === selectedCandidateId) ?? nearbyList[0] ?? null;

  const toggleStep = (stepNumber: number) => {
    setCompletedSteps((prev) => ({
      ...prev,
      [stepNumber]: !prev[stepNumber],
    }));
  };

  const layer1 = analysis.layer1InputIntelligence;
  const safetyVerification = analysis.safetyVerification;
  const decisionIntel = analysis.decisionIntelligence;
  const riskDimensions = Array.isArray(analysis.riskDimensions) ? analysis.riskDimensions : [];
  const evidence = analysis.evidenceEngine;
  const progression = Array.isArray(analysis.scenarioProgression) ? analysis.scenarioProgression : [];
  const executive = analysis.executiveReport;

  return (
    <div className="space-y-8">
      {/* Persistent Simulation Warning Strip & Routing Metadata */}
      <div className="bg-[#0D1B2A] border border-[#168BFF]/50 rounded-xl px-5 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
        <div className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-[#00D4FF]">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{analysis.bannerLabel}</span>
        </div>
        <div className="text-xs text-[#A8B5C7] font-mono-tabular flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>Model: {analysis.modelUsed}</span>
          {analysis.cached && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#00C878]">Cached Result</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>Generated {new Date(analysis.generatedAt).toLocaleString()}</span>
        </div>
      </div>

      {/* SECTION 1 (#overview): 5-Layer Overview, Layer 1 Input Intelligence & Layer 2 Situation Analysis */}
      <section id="overview" className="bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 pb-5 border-b border-[#1E3554]">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A8B5C7] mb-1.5">
              <span>5-Layer Intelligence Report</span>
              <span aria-hidden="true">·</span>
              <span>Type: {analysis.emergencyType}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {analysis.resolvedLocation.lat.toFixed(4)}°, {analysis.resolvedLocation.lng.toFixed(4)}°
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F8FF] text-balance">
              {executive?.scenarioTitle || `${analysis.emergencyType} in ${analysis.scenarioInput.location}`}
            </h2>
            <p className="mt-1 text-xs text-[#A8B5C7]">
              Resolved Area: {analysis.resolvedLocation.displayName} ({analysis.resolvedLocation.geocodeSource})
            </p>
            <p className="mt-1 text-xs text-[#00D4FF]/90">{analysis.modelRoutingReason}</p>
          </div>

          <div
            className={`px-4 py-3 rounded-lg border shrink-0 flex items-center gap-3 ${riskVisuals.containerClass}`}
          >
            <RiskIcon className={`w-6 h-6 shrink-0 ${riskVisuals.labelClass}`} aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-[#A8B5C7]">Overall Danger Rating</p>
              <p className={`text-base font-bold tracking-tight ${riskVisuals.labelClass}`}>
                {analysis.dangerAssessment.riskLevel}
              </p>
            </div>
          </div>
        </div>

        {/* Six Core Reasoning Questions */}
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-[#F5F8FF] mb-3">
            Situational Reasoning Summary (Core Intelligence Matrix)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { q: 'What is happening?', a: analysis.sixQuestions.whatIsHappening },
              { q: 'How serious could it be?', a: analysis.sixQuestions.howSeriousCouldItBe },
              { q: 'What should people do?', a: analysis.sixQuestions.whatShouldPeopleDo },
              { q: 'What should people not do?', a: analysis.sixQuestions.whatShouldPeopleNotDo },
              {
                q: 'Where can people find a safer location?',
                a: analysis.sixQuestions.whereCanPeopleFindSaferLocation,
              },
              { q: 'What should happen next?', a: analysis.sixQuestions.whatShouldHappenNext },
            ].map((item) => (
              <div
                key={item.q}
                className="p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg"
              >
                <p className="text-xs font-semibold text-[#00D4FF] mb-1.5">{item.q}</p>
                <p className="text-sm text-[#F5F8FF]/90 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Layer 1 Input Intelligence Strip */}
        {layer1 && (
          <div className="mt-6 pt-6 border-t border-[#1E3554]">
            <div className="flex items-center gap-2 mb-3">
              <Layers className="w-4 h-4 text-[#00D4FF]" aria-hidden="true" />
              <h3 className="text-base font-bold text-[#F5F8FF]">
                Layer 1 — Input Intelligence: Facts, Assumptions &amp; Missing Information
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg">
                <h4 className="text-xs font-bold text-[#00C878] uppercase tracking-wide mb-2">
                  Important Facts Supplied
                </h4>
                <ul className="space-y-1.5 text-xs text-[#F5F8FF]/90 leading-relaxed">
                  {layer1.importantFacts.map((item, i) => (
                    <li key={i}>• {item}</li>
                  ))}
                </ul>
              </div>
              <div className="p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg">
                <h4 className="text-xs font-bold text-[#FFC247] uppercase tracking-wide mb-2">
                  Assumptions Detected
                </h4>
                <ul className="space-y-1.5 text-xs text-[#F5F8FF]/90 leading-relaxed">
                  {layer1.assumptionsDetected.map((item, i) => (
                    <li key={i}>• {item}</li>
                  ))}
                </ul>
              </div>
              <div className="p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg">
                <h4 className="text-xs font-bold text-[#00D4FF] uppercase tracking-wide mb-2">
                  Missing Information &amp; Clarification Prompts
                </h4>
                <ul className="space-y-1.5 text-xs text-[#A8B5C7] leading-relaxed">
                  {layer1.missingInformation.map((item, i) => (
                    <li key={i}>• {item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Layer 2 Detailed Situation Overview, Reasoning, Hazards, Impact & Consequences */}
        <div className="mt-6 pt-6 border-t border-[#1E3554] grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#F5F8FF] mb-2">
                Layer 2 — Situation Overview
              </h3>
              <p className="text-sm text-[#A8B5C7] leading-relaxed">{analysis.situationOverview}</p>
            </div>
            {analysis.reasoningBehindConclusions && (
              <div className="p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg">
                <h4 className="text-xs font-bold text-[#00D4FF] uppercase tracking-wide mb-1.5">
                  Reasoning Behind Conclusions
                </h4>
                <p className="text-xs text-[#F5F8FF]/90 leading-relaxed">
                  {analysis.reasoningBehindConclusions}
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 lg:border-l lg:border-[#1E3554] lg:pl-6">
            <h3 className="text-base font-bold text-[#F5F8FF] mb-2">Potential Hazards</h3>
            <ul className="space-y-2 text-sm text-[#A8B5C7]">
              {analysis.potentialHazards.map((hazard, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="font-mono-tabular text-xs font-semibold text-[#00D4FF] mt-1">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="leading-relaxed">{hazard}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 lg:border-l lg:border-[#1E3554] lg:pl-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#F5F8FF] mb-2">Possible Impact</h3>
              <ul className="space-y-2 text-sm text-[#A8B5C7]">
                {analysis.possibleImpact.map((impact, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-mono-tabular text-xs font-semibold text-[#FFC247] mt-1">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="leading-relaxed">{impact}</span>
                  </li>
                ))}
              </ul>
            </div>
            {Array.isArray(analysis.possibleConsequences) && analysis.possibleConsequences.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-[#F5F8FF] uppercase tracking-wide mb-1.5">
                  Cascading Consequences
                </h4>
                <ul className="space-y-1.5 text-xs text-[#A8B5C7]">
                  {analysis.possibleConsequences.map((c, idx) => (
                    <li key={idx}>• {c}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2 (#immediate-actions): WHAT SHOULD YOU DO RIGHT NOW? + WHAT NOT TO DO + Layer 3 Safety Intelligence */}
      <section id="immediate-actions" className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8 bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-7 flex flex-col">
            <div className="pb-4 border-b border-[#1E3554]">
              <p className="text-xs font-medium text-[#00D4FF] mb-1">
                Layer 3 — Immediate Safety Recommendations
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F5F8FF]">
                WHAT SHOULD YOU DO RIGHT NOW?
              </h2>
            </div>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-5 flex-1">
              {analysis.immediateActionGroups.map((group) => (
                <div
                  key={group.contextTitle}
                  className="p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg flex flex-col"
                >
                  <h3 className="text-xs font-bold tracking-wide text-[#00D4FF] uppercase pb-2.5 mb-3 border-b border-[#1E3554]">
                    {group.contextTitle}
                  </h3>
                  <ul className="space-y-2.5 text-sm text-[#F5F8FF]/90">
                    {group.instructions.map((step, i) => (
                      <li key={i} className="flex items-start gap-2 leading-snug">
                        <CheckCircle2
                          className="w-4 h-4 text-[#00C878] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#FF3B4A]/10 border border-[#FF3B4A]/40 rounded-xl p-5 sm:p-7 flex flex-col">
            <div className="pb-4 border-b border-[#FF3B4A]/30 flex items-center gap-2.5">
              <AlertOctagon className="w-5 h-5 text-[#FF3B4A] shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-[#FF8A94]">Critical Warning Panel</p>
                <h2 className="font-display text-xl font-bold tracking-tight text-[#F5F8FF]">
                  WHAT NOT TO DO
                </h2>
              </div>
            </div>

            <ul className="mt-5 space-y-3 text-sm text-[#F5F8FF] flex-1">
              {analysis.whatNotToDo.map((warning, i) => (
                <li key={i} className="flex items-start gap-2.5 leading-snug">
                  <span
                    aria-hidden="true"
                    className="font-mono-tabular text-xs font-bold text-[#FF3B4A] mt-0.5 shrink-0"
                  >
                    ✕
                  </span>
                  <span>{warning}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Layer 3 Safety Intelligence Audit Strip */}
        {safetyVerification && (
          <div className="bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <h3 className="text-xs font-bold text-[#00C878] uppercase tracking-wide mb-1.5">
                Official Guidance Priority
              </h3>
              <p className="text-xs text-[#A8B5C7] leading-relaxed">
                {safetyVerification.officialGuidancePriority}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-bold text-[#FF8A32] uppercase tracking-wide mb-1.5">
                Potentially Unsafe Assumptions Flagged
              </h3>
              <ul className="space-y-1 text-xs text-[#A8B5C7] leading-relaxed">
                {safetyVerification.unsafeSuggestionsFlagged.map((flag, i) => (
                  <li key={i}>• {flag}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-bold text-[#FFC247] uppercase tracking-wide mb-1.5">
                Uncertainty Communication
              </h3>
              <p className="text-xs text-[#A8B5C7] leading-relaxed">
                {safetyVerification.uncertaintyCommunication}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 3 (#risk-decisions): Risk Intelligence, Charts & Layer 4 Decision Intelligence */}
      <section id="risk-decisions" className="space-y-6">
        <div className="bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-7 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b border-[#1E3554]">
            <div>
              <p className="text-xs font-medium text-[#00D4FF]">
                Risk Intelligence &amp; Epistemic Honesty
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F5F8FF]">
                AI Danger Assessment: {analysis.dangerAssessment.riskLevel}
              </h2>
            </div>
            <span className="text-xs font-medium text-[#A8B5C7]">
              Unknown metrics are explicitly flagged and never fabricated
            </span>
          </div>

          <p className="text-sm text-[#A8B5C7] leading-relaxed max-w-4xl">
            {analysis.dangerAssessment.reasoning}
          </p>

          {/* Lazy-Loaded Charts & Interactive Simulation Lab Progression */}
          {(riskDimensions.length > 0 || progression.length > 0) && (
            <Suspense
              fallback={
                <div className="h-48 bg-[#0D1B2A] border border-[#1E3554] rounded-lg animate-pulse" />
              }
            >
              <RiskChartsPanel
                riskDimensions={riskDimensions}
                scenarioProgression={progression}
              />
            </Suspense>
          )}

          {/* Risk Dimensions Breakdown Table */}
          {riskDimensions.length > 0 && (
            <div className="overflow-x-auto border border-[#1E3554] rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#0D1B2A] border-b border-[#1E3554] text-xs font-semibold text-[#A8B5C7]">
                    <th className="py-3 px-4">Risk Category</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Likelihood / Evidence</th>
                    <th className="py-3 px-4">Potential Consequences</th>
                    <th className="py-3 px-4">Reliability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3554]">
                  {riskDimensions.map((dim) => (
                    <tr key={dim.category} className="hover:bg-[#0D1B2A]/70">
                      <td className="py-3 px-4 font-semibold text-[#F5F8FF]">{dim.category}</td>
                      <td className={`py-3 px-4 font-mono-tabular text-xs font-bold ${getSeverityTextClass(dim.severity)}`}>
                        {dim.severity}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#A8B5C7]">{dim.likelihood}</td>
                      <td className="py-3 px-4 text-xs text-[#F5F8FF]/90 leading-relaxed">
                        {dim.potentialConsequences}
                        <p className="mt-1 text-[#00D4FF]/90">Precaution: {dim.recommendedPrecautions}</p>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono-tabular text-[#A8B5C7] whitespace-nowrap">
                        {dim.informationReliability}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Variable Availability Table */}
          <div className="overflow-x-auto border border-[#1E3554] rounded-lg">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#0D1B2A] border-b border-[#1E3554] text-xs font-semibold text-[#A8B5C7]">
                  <th className="py-3 px-4">Evaluated Variable</th>
                  <th className="py-3 px-4">Reported Value / Status</th>
                  <th className="py-3 px-4">Availability</th>
                  <th className="py-3 px-4">Assessment Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3554]">
                {analysis.dangerAssessment.factors.map((f, idx) => (
                  <tr key={idx} className="hover:bg-[#0D1B2A]/60">
                    <td className="py-3 px-4 font-semibold text-[#F5F8FF]">{f.factor}</td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-[#A8B5C7]">{f.status}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {f.known ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00C878]">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reported</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFC247]">
                          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Unknown</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#A8B5C7] leading-relaxed">{f.assessment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {analysis.dangerAssessment.unknownDetails.length > 0 && (
            <div className="p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg flex items-start gap-3">
              <Info className="w-4 h-4 text-[#FFC247] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs text-[#A8B5C7] leading-relaxed">
                <strong className="font-semibold text-[#F5F8FF]">
                  Missing / Unknown Scenario Variables:
                </strong>{' '}
                {analysis.dangerAssessment.unknownDetails.join(' · ')}
              </div>
            </div>
          )}
        </div>

        {/* Layer 4 Decision Intelligence */}
        {decisionIntel && decisionIntel.options.length > 0 && (
          <div className="bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-7 space-y-5">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 pb-4 border-b border-[#1E3554]">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-[#00D4FF] mb-1">
                  <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Layer 4 — Decision Intelligence</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#F5F8FF]">
                  Strategic Option Comparison &amp; Tradeoffs
                </h2>
              </div>
              <p className="text-xs text-[#A8B5C7] max-w-md">{decisionIntel.humanDecisionReminder}</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {decisionIntel.options.map((opt) => (
                <div
                  key={opt.id}
                  className="p-4 sm:p-5 bg-[#0D1B2A] border border-[#1E3554] rounded-lg flex flex-col gap-3"
                >
                  <div className="pb-3 border-b border-[#1E3554]">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular mb-1">
                      <span className="text-[#00D4FF] font-semibold">{opt.riskProfile}</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#F5F8FF]">{opt.title}</h3>
                    <p className="mt-1 text-xs text-[#A8B5C7]">{opt.recommendedFor}</p>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-[#00C878]">Advantages:</span>
                      <ul className="mt-1 space-y-1 text-[#A8B5C7]">
                        {opt.advantages.map((a, i) => (
                          <li key={i}>• {a}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className="font-semibold text-[#FF8A32]">Disadvantages:</span>
                      <ul className="mt-1 space-y-1 text-[#A8B5C7]">
                        {opt.disadvantages.map((d, i) => (
                          <li key={i}>• {d}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className="font-semibold text-[#F5F8FF]">Safety &amp; Consequences:</span>
                      <ul className="mt-1 space-y-1 text-[#A8B5C7]">
                        {opt.possibleConsequences.map((c, i) => (
                          <li key={i}>• {c}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className="font-semibold text-[#FFC247]">Remaining Uncertainties:</span>
                      <ul className="mt-1 space-y-1 text-[#A8B5C7]">
                        {opt.remainingUncertainties.map((u, i) => (
                          <li key={i}>• {u}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* SECTION 4 (#evidence-map): Knowledge & Evidence Engine + FIND A SAFER PLACE */}
      <section id="evidence-map" className="space-y-6">
        {evidence && (
          <div className="bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-7 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b border-[#1E3554]">
              <div>
                <p className="text-xs font-medium text-[#00D4FF] mb-1">
                  Knowledge &amp; Evidence Engine
                </p>
                <h2 className="font-display text-2xl font-bold text-[#F5F8FF]">
                  Claim Verification &amp; Authoritative References
                </h2>
              </div>
              <div className="text-xs font-mono-tabular text-[#F5F8FF] bg-[#0D1B2A] border border-[#1E3554] px-3.5 py-2 rounded-lg">
                Confidence Level: <span className="text-[#00D4FF] font-bold">{evidence.confidenceLevel}</span>
              </div>
            </div>

            <p className="text-sm text-[#A8B5C7] leading-relaxed">{evidence.confidenceExplanation}</p>

            {/* Claims Audit Table */}
            <div className="overflow-x-auto border border-[#1E3554] rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#0D1B2A] border-b border-[#1E3554] text-xs font-semibold text-[#A8B5C7]">
                    <th className="py-3 px-4">Statement / Factor</th>
                    <th className="py-3 px-4">Classification</th>
                    <th className="py-3 px-4">Audit Explanation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3554]">
                  {evidence.claimsAudit.map((claim, idx) => (
                    <tr key={idx} className="hover:bg-[#0D1B2A]/60">
                      <td className="py-3 px-4 text-xs font-semibold text-[#F5F8FF]">
                        {claim.statement}
                      </td>
                      <td
                        className={`py-3 px-4 text-xs font-mono-tabular font-bold whitespace-nowrap ${getClassificationColor(
                          claim.classification
                        )}`}
                      >
                        {claim.classification}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#A8B5C7] leading-relaxed">
                        {claim.explanation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Trusted Institutional Agencies */}
            {evidence.trustedSources.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {evidence.trustedSources.map((src, idx) => (
                  <div
                    key={idx}
                    className="p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg space-y-1.5"
                  >
                    <p className="text-xs font-bold text-[#00D4FF]">{src.organization}</p>
                    <p className="text-xs font-semibold text-[#F5F8FF]">
                      {src.publicationOrGuidance}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-[#FFC247]">
                      {src.publicationDateOrStatus}
                    </p>
                    <p className="text-xs text-[#A8B5C7] leading-relaxed">{src.relevance}</p>
                  </div>
                ))}
              </div>
            )}

            <p className="text-xs text-[#A8B5C7] italic">{evidence.unavailableEvidenceNote}</p>
          </div>
        )}

        {/* FIND A SAFER PLACE (Interactive Map + Suitability Evaluation) */}
        <div className="bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-7">
          <div className="pb-4 border-b border-[#1E3554] flex flex-col md:flex-row md:items-end md:justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#00D4FF] mb-1">
                Geographic Reference &amp; Suitability Check
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F5F8FF]">
                FIND A SAFER PLACE
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#A8B5C7]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#00C878] inline-block" aria-hidden="true" />
                Open Space / Park
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#168BFF] inline-block" aria-hidden="true" />
                Community / Civic Facility
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FF3B4A] inline-block" aria-hidden="true" />
                Hospital / Medical
              </span>
            </div>
          </div>

          <div className="mt-4 p-4 bg-[#FFC247]/10 border border-[#FFC247]/40 rounded-lg text-xs text-[#F5F8FF] leading-relaxed flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-[#FFC247] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <strong className="font-semibold text-[#FFC247]">Important Shelter Suitability Notice:</strong>{' '}
              {analysis.saferLocationGuidance.disclaimer} Nearby parks, buildings, and hospitals shown from OpenStreetMap are <strong>not automatically classified as safe shelters</strong>; inspect each entry&rsquo;s suitability explanation below.
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-4">
              <Suspense
                fallback={
                  <div className="h-[380px] sm:h-[420px] rounded-lg border border-[#1E3554] bg-[#0D1B2A] animate-pulse" />
                }
              >
                <SaferPlaceMap
                  centerLat={analysis.resolvedLocation.lat}
                  centerLng={analysis.resolvedLocation.lng}
                  locationLabel={analysis.resolvedLocation.displayName}
                  candidates={nearbyList}
                  selectedCandidateId={selectedPlace?.id ?? null}
                  onSelectCandidate={(id) => setSelectedCandidateId(id)}
                />
              </Suspense>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg">
                  <h3 className="text-xs font-bold text-[#00C878] uppercase tracking-wide mb-2">
                    What Makes a Place Safer
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#A8B5C7] leading-relaxed">
                    {analysis.saferLocationGuidance.criteria.map((c, idx) => (
                      <li key={idx}>• {c}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg">
                  <h3 className="text-xs font-bold text-[#FF3B4A] uppercase tracking-wide mb-2">
                    Locations to Avoid
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#A8B5C7] leading-relaxed">
                    {analysis.saferLocationGuidance.avoidZones.map((z, idx) => (
                      <li key={idx}>• {z}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <h3 className="text-sm font-bold text-[#F5F8FF] mb-1">
                Nearby Mapped Locations (OpenStreetMap)
              </h3>
              <p className="text-xs text-[#A8B5C7] mb-3">
                Select a location to inspect its suitability assessment for {analysis.emergencyType}.
              </p>

              {nearbyList.length === 0 ? (
                <div className="p-5 border border-dashed border-[#1E3554] rounded-lg text-xs text-[#A8B5C7] leading-relaxed">
                  No verified OpenStreetMap facility points were returned in this 3.5 km radius right now. Do not rely on guessed locations—follow the safety criteria beside this panel and official local disaster management announcements.
                </div>
              ) : (
                <div className="border border-[#1E3554] rounded-lg divide-y divide-[#1E3554] max-h-[540px] overflow-y-auto">
                  {nearbyList.map((place) => {
                    const isSelected = selectedPlace?.id === place.id;
                    return (
                      <button
                        key={place.id}
                        type="button"
                        onClick={() => setSelectedCandidateId(place.id)}
                        className={`w-full text-left p-4 transition-colors cursor-pointer ${
                          isSelected ? 'bg-[#168BFF]/15' : 'bg-[#0D1B2A] hover:bg-[#172A44]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-semibold text-[#F5F8FF]">
                              <MapPin className="w-3.5 h-3.5 text-[#00D4FF] shrink-0" aria-hidden="true" />
                              <span className="truncate">{place.name}</span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#A8B5C7] font-mono-tabular">
                              {place.category} · {place.distanceKm.toFixed(2)} km away
                              {place.address ? ` · ${place.address}` : ''}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#00D4FF] shrink-0">
                            {place.suitabilityStatus}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-[#A8B5C7] leading-relaxed">
                          {place.suitabilityExplanation}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5 (#rescue-plan): Layer 5 Report Intelligence & INTELLIGENT RESCUE ACTION PLAN */}
      <section id="rescue-plan" className="bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-7 space-y-6">
        <div className="pb-4 border-b border-[#1E3554] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#00D4FF] mb-1">
              Layer 5 — Report Intelligence &amp; Step-by-Step Checklist
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F5F8FF]">
              INTELLIGENT RESCUE ACTION PLAN
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onSavePlan(analysis)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#F5F8FF] bg-[#0D1B2A] hover:bg-[#192D47] border border-[#1E3554] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookmarkCheck className="w-4 h-4 text-[#00C878]" aria-hidden="true" />
              <span>{justSaved ? 'Report Saved' : 'Save Report'}</span>
            </button>
            <button
              type="button"
              onClick={() => onDownloadPdfReport(analysis)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#07111F] bg-[#00D4FF] hover:bg-[#38DFFF] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Download PDF Report</span>
            </button>
            <button
              type="button"
              onClick={() => onDownloadPlan(analysis)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#F5F8FF] bg-[#168BFF] hover:bg-[#2F99FF] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download TXT</span>
            </button>
          </div>
        </div>

        {/* Checklist */}
        <div className="divide-y divide-[#1E3554] border border-[#1E3554] rounded-lg overflow-hidden">
          {analysis.rescueActionPlan.map((step) => {
            const checked = Boolean(completedSteps[step.stepNumber]);
            return (
              <div
                key={step.stepNumber}
                className={`p-4 sm:p-5 flex items-start gap-4 transition-colors ${
                  checked ? 'bg-[#07111F]/80' : 'bg-[#0D1B2A]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleStep(step.stepNumber)}
                  aria-label={`Mark step ${step.stepNumber} complete`}
                  className="mt-0.5 text-[#A8B5C7] hover:text-[#F5F8FF] shrink-0 cursor-pointer"
                >
                  {checked ? (
                    <CheckSquare className="w-5 h-5 text-[#00C878]" />
                  ) : (
                    <Square className="w-5 h-5 text-[#6F829C]" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#A8B5C7] mb-1">
                    <span className="font-mono-tabular font-semibold text-[#00D4FF]">
                      STEP {step.stepNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Priority: {step.priority}</span>
                  </div>
                  <h3
                    className={`text-base font-bold ${
                      checked ? 'line-through text-[#6F829C]' : 'text-[#F5F8FF]'
                    }`}
                  >
                    {step.title}
                  </h3>
                  <p className="mt-1 text-sm text-[#A8B5C7] leading-relaxed">{step.action}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Executive Report Synthesis */}
        {executive && (
          <div className="p-5 bg-[#0D1B2A] border border-[#1E3554] rounded-lg space-y-4">
            <h3 className="font-display text-lg font-bold text-[#F5F8FF]">
              Executive Report Summary &amp; Limitations
            </h3>
            <p className="text-sm text-[#A8B5C7] leading-relaxed">{executive.executiveSummary}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#1E3554] text-xs">
              <div>
                <p className="font-semibold text-[#FFC247] mb-1.5">Report Limitations</p>
                <ul className="space-y-1 text-[#A8B5C7] leading-relaxed">
                  {executive.limitations.map((l, i) => (
                    <li key={i}>• {l}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-[#00C878] mb-1.5">Conclusion</p>
                <p className="text-[#A8B5C7] leading-relaxed">{executive.conclusion}</p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
