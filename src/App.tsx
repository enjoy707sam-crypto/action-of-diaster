import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_SIMULATION_PARAMETERS, EXHIBITION_DEMO_SCENARIOS } from './data/demoScenarios';
import { ModeAndDisclaimerBar } from './components/ModeAndDisclaimerBar';
import { RealWorldPanel } from './components/RealWorldPanel';
import { ScenarioControlDeck } from './components/ScenarioControlDeck';
import { SimulationDashboard } from './components/SimulationDashboard';
import { TopBar } from './components/TopBar';
import { useFirebaseAuth } from './contexts/FirebaseContext';
import {
  deletePlanFromFirestore,
  savePlanToFirestore,
  subscribeToSavedPlans,
} from './services/savedPlansService';
import { exportSavedPlanPdfReport, exportSimulationPdfReport } from './utils/pdfReport';
import type {
  InputClarificationResult,
  ModelPreference,
  NormalizedApiError,
  OperatingMode,
  RealWorldData,
  SavedActionPlan,
  ScenarioInput,
  SimulationAnalysis,
  SimulationRetryState,
} from './types/emergency';

const SavedPlansDrawer = lazy(() =>
  import('./components/SavedPlansDrawer').then((m) => ({ default: m.SavedPlansDrawer }))
);
const ReportComparisonModal = lazy(() =>
  import('./components/ReportComparisonModal').then((m) => ({ default: m.ReportComparisonModal }))
);

const SAVED_PLANS_STORAGE_KEY = 'situation_ai_saved_plans_v1';
const REPORTS_ARCHIVE_STORAGE_KEY = 'situation_ai_reports_archive_v1';
const SCENARIO_DRAFT_STORAGE_KEY = 'situation_ai_scenario_draft_v1';
const LAST_ANALYSIS_STORAGE_KEY = 'situation_ai_last_analysis_v1';

// Exponential backoff: 2s -> 4s -> 8s (max 3 retry attempts)
const RETRY_BACKOFF_DELAYS_MS = [2000, 4000, 8000] as const;

function getArchiveKey(emergencyType: string, location: string, summary: string): string {
  return `${emergencyType.trim().toLowerCase()}|${location.trim().toLowerCase()}|${summary.trim().slice(0, 120)}`;
}

function sanitizeUserErrorMessage(rawMessage: unknown, httpStatus: number): string {
  const str = typeof rawMessage === 'string' ? rawMessage.trim() : '';
  const looksLikeJsonOrTechnical =
    str.startsWith('{') ||
    str.includes('{"error"') ||
    str.includes('"status":') ||
    str.includes('UNAVAILABLE') ||
    str.includes('RESOURCE_EXHAUSTED') ||
    str.length === 0;

  if (
    httpStatus === 503 ||
    str.toLowerCase().includes('high demand') ||
    str.toLowerCase().includes('unavailable')
  ) {
    return 'The AI intelligence provider is temporarily unavailable due to high demand (HTTP 503). Automatic retries were exhausted—please click Retry Analysis in a moment.';
  }
  if (httpStatus === 429) {
    if (!looksLikeJsonOrTechnical) return str;
    return 'The AI request rate limit or quota was exceeded (HTTP 429). Try switching AI Engine to Gemini 3.1 Flash Lite (Fast) or wait before retrying.';
  }
  if (httpStatus === 401) {
    return 'AI provider authentication failed (HTTP 401). Please verify GEMINI_API_KEY in Settings > Secrets.';
  }
  if (httpStatus === 403) {
    return 'Permission error while calling the AI provider (HTTP 403). Verify API key permissions for the selected model.';
  }
  if (httpStatus === 404) {
    return 'The selected AI model is currently unavailable or misconfigured.';
  }
  if (looksLikeJsonOrTechnical) {
    return 'The AI analysis service encountered an unexpected error. Your scenario inputs are preserved—please click Retry Analysis.';
  }
  return str;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isValidSimulationAnalysis(data: unknown): data is SimulationAnalysis {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as Partial<SimulationAnalysis>;
  return (
    candidate.isSimulation === true &&
    Boolean(candidate.dangerAssessment && typeof candidate.dangerAssessment.riskLevel === 'string') &&
    Boolean(candidate.sixQuestions && candidate.resolvedLocation) &&
    Array.isArray(candidate.immediateActionGroups) &&
    Array.isArray(candidate.rescueActionPlan)
  );
}

function formatPlanText(plan: {
  mode: OperatingMode;
  bannerLabel: string;
  emergencyType: string;
  location: string;
  riskLevel: string;
  generatedAt: string;
  overview: string;
  immediateActions: Array<{ contextTitle: string; instructions: string[] }>;
  whatNotToDo: string[];
  steps: Array<{ stepNumber: number; title: string; action: string; priority: string }>;
}): string {
  const lines: string[] = [
    '====================================================================',
    'THINKLAB X · SITUATION AI — INTELLIGENT EMERGENCY REPORT',
    '====================================================================',
    `NOTICE: ${plan.bannerLabel}`,
    `Emergency Type: ${plan.emergencyType}`,
    `Location: ${plan.location}`,
    `Danger Assessment: ${plan.riskLevel}`,
    `Generated: ${new Date(plan.generatedAt).toLocaleString()}`,
    '',
    'SITUATION OVERVIEW',
    '------------------',
    plan.overview,
    '',
  ];

  if (plan.immediateActions.length > 0) {
    lines.push('WHAT SHOULD YOU DO RIGHT NOW?', '-----------------------------');
    for (const grp of plan.immediateActions) {
      lines.push(grp.contextTitle);
      for (const item of grp.instructions) {
        lines.push(`  - ${item}`);
      }
      lines.push('');
    }
  }

  if (plan.whatNotToDo.length > 0) {
    lines.push('WHAT NOT TO DO', '--------------');
    for (const w of plan.whatNotToDo) {
      lines.push(`  ✕ ${w}`);
    }
    lines.push('');
  }

  lines.push('RESCUE ACTION PLAN', '------------------');
  for (const s of plan.steps) {
    lines.push(`STEP ${s.stepNumber} [${s.priority}]: ${s.title}`);
    lines.push(`  ${s.action}`);
    lines.push('');
  }

  return lines.join('\n');
}

function triggerDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [mode, setMode] = useState<OperatingMode>('simulation');
  const [modelPreference, setModelPreference] = useState<ModelPreference>('auto');
  const [selectedDemoId, setSelectedDemoId] = useState<string>(EXHIBITION_DEMO_SCENARIOS[0].id);

  // Preserve user scenario across retries, errors, and page reloads
  const [scenarioInput, setScenarioInput] = useState<ScenarioInput>(() => {
    try {
      const raw = localStorage.getItem(SCENARIO_DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ScenarioInput>;
        if (parsed.emergencyType && parsed.location) {
          return {
            emergencyType: parsed.emergencyType,
            location: parsed.location,
            description: parsed.description ?? '',
            additionalInfo: parsed.additionalInfo ?? '',
            parameters: parsed.parameters ?? { ...DEFAULT_SIMULATION_PARAMETERS },
          };
        }
      }
    } catch {
      // fallback to default scenario
    }
    return EXHIBITION_DEMO_SCENARIOS[0].input;
  });

  useEffect(() => {
    try {
      localStorage.setItem(SCENARIO_DRAFT_STORAGE_KEY, JSON.stringify(scenarioInput));
    } catch {
      // ignore storage quota errors
    }
  }, [scenarioInput]);

  // Synchronous locks to prevent duplicate concurrent requests
  const isSimRequestActiveRef = useRef(false);
  const isClarifyActiveRef = useRef(false);
  const isRealWorldRequestActiveRef = useRef(false);
  const lastAttemptedScenarioRef = useRef<ScenarioInput>(scenarioInput);
  const analysisSessionCacheRef = useRef<Map<string, SimulationAnalysis>>(new Map());

  // Layer 1 Input Intelligence Clarification state
  const [isClarifying, setIsClarifying] = useState(false);
  const [clarificationResult, setClarificationResult] = useState<InputClarificationResult | null>(null);
  const [clarificationError, setClarificationError] = useState<string | null>(null);

  // Simulation state (strictly isolated from Real-World state)
  const [simulationAnalysis, setSimulationAnalysis] = useState<SimulationAnalysis | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [analysisStage, setAnalysisStage] = useState('Preparing 5-layer intelligence pipeline...');
  const [retryState, setRetryState] = useState<SimulationRetryState | null>(null);
  const [simulationError, setSimulationError] = useState<NormalizedApiError | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  // Real-World state (strictly isolated from Simulation state)
  const [realWorldLocation, setRealWorldLocation] = useState('Chennai, Tamil Nadu');
  const [realWorldData, setRealWorldData] = useState<RealWorldData | null>(null);
  const [isLoadingRealWorld, setIsLoadingRealWorld] = useState(false);
  const [realWorldError, setRealWorldError] = useState<string | null>(null);

  const { user, authReady } = useFirebaseAuth();

  // Saved reports + comparison modal
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [comparisonPair, setComparisonPair] = useState<[SavedActionPlan, SavedActionPlan] | null>(null);
  const [plansSyncError, setPlansSyncError] = useState<string | null>(null);
  const [localSavedPlans, setLocalSavedPlans] = useState<SavedActionPlan[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_PLANS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedActionPlan[]) : [];
    } catch {
      return [];
    }
  });
  const [cloudSavedPlans, setCloudSavedPlans] = useState<SavedActionPlan[]>([]);
  const [reportsArchive, setReportsArchive] = useState<Record<string, SimulationAnalysis>>(() => {
    try {
      const raw = localStorage.getItem(REPORTS_ARCHIVE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, SimulationAnalysis>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_PLANS_STORAGE_KEY, JSON.stringify(localSavedPlans));
    } catch {
      // ignore storage quota errors
    }
  }, [localSavedPlans]);

  useEffect(() => {
    try {
      localStorage.setItem(REPORTS_ARCHIVE_STORAGE_KEY, JSON.stringify(reportsArchive));
    } catch {
      // ignore storage quota errors
    }
  }, [reportsArchive]);

  useEffect(() => {
    if (!authReady || !user) {
      setCloudSavedPlans([]);
      setPlansSyncError(null);
      return;
    }

    setPlansSyncError(null);
    const unsubscribe = subscribeToSavedPlans(
      user.uid,
      (plans) => {
        setCloudSavedPlans(plans);
        setPlansSyncError(null);
      },
      (err) => {
        const msg = err.message;
        if (msg.toLowerCase().includes('quota exceeded')) {
          setPlansSyncError(
            'Cloud database daily quota exceeded. Plans remain accessible locally until quota resets.'
          );
        } else {
          setPlansSyncError('Unable to sync saved plans with Firebase right now.');
        }
      }
    );

    return () => unsubscribe();
  }, [authReady, user]);

  // Enrich Firestore plans with local fullAnalysis snapshots when available
  const savedPlans = useMemo(() => {
    const rawList = user ? cloudSavedPlans : localSavedPlans;
    return rawList.map((plan) => {
      if (plan.fullAnalysis) return plan;
      const key = getArchiveKey(plan.emergencyType, plan.location, plan.summary);
      const archived = reportsArchive[key];
      return archived ? { ...plan, fullAnalysis: archived } : plan;
    });
  }, [user, cloudSavedPlans, localSavedPlans, reportsArchive]);

  const handleClarifyInput = useCallback(async () => {
    if (isClarifyActiveRef.current || isSimRequestActiveRef.current) return;
    if (!scenarioInput.emergencyType.trim() || !scenarioInput.location.trim() || !scenarioInput.description.trim()) {
      setClarificationError('Enter Emergency Type, Location, and Situation Description first.');
      return;
    }

    isClarifyActiveRef.current = true;
    setIsClarifying(true);
    setClarificationError(null);

    try {
      const res = await fetch('/api/ai/clarify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...scenarioInput,
          modelPreference,
        }),
      });
      const textBody = await res.text();
      let payload: Record<string, unknown> = {};
      try {
        payload = textBody ? (JSON.parse(textBody) as Record<string, unknown>) : {};
      } catch {
        payload = {};
      }

      if (!res.ok) {
        setClarificationError(sanitizeUserErrorMessage(payload.error, res.status));
        return;
      }

      setClarificationResult(payload as unknown as InputClarificationResult);
    } catch {
      setClarificationError('Unable to reach Input Intelligence service right now.');
    } finally {
      isClarifyActiveRef.current = false;
      setIsClarifying(false);
    }
  }, [scenarioInput, modelPreference]);

  const runSimulationAnalysis = useCallback(
    async (inputToRun: ScenarioInput, selectedModelPref: ModelPreference) => {
      if (isSimRequestActiveRef.current) {
        return;
      }

      const cacheKey = JSON.stringify({
        emergencyType: inputToRun.emergencyType.trim().toLowerCase(),
        location: inputToRun.location.trim().toLowerCase(),
        description: inputToRun.description.trim().toLowerCase(),
        additionalInfo: inputToRun.additionalInfo.trim().toLowerCase(),
        parameters: inputToRun.parameters ?? DEFAULT_SIMULATION_PARAMETERS,
        selectedModelPref,
      });

      const cachedResult = analysisSessionCacheRef.current.get(cacheKey);
      if (cachedResult) {
        setSimulationError(null);
        setJustSaved(false);
        setSimulationAnalysis({ ...cachedResult, cached: true });
        return;
      }

      isSimRequestActiveRef.current = true;
      lastAttemptedScenarioRef.current = inputToRun;
      setIsSimulating(true);
      setAnalysisStage('Layer 1 & 2: Resolving coordinates & evaluating situational facts...');
      setSimulationError(null);
      setRetryState(null);
      setJustSaved(false);
      setSimulationAnalysis(null);

      const stageTimers = [
        setTimeout(
          () => setAnalysisStage('Layer 3 & 4: Auditing safety guidance & strategic decision options...'),
          2500
        ),
        setTimeout(
          () => setAnalysisStage('Layer 5: Querying OpenStreetMap reference sites & assembling report...'),
          5500
        ),
      ];

      const maxRetries = RETRY_BACKOFF_DELAYS_MS.length;

      try {
        for (let attemptIndex = 0; attemptIndex <= maxRetries; attemptIndex++) {
          let httpStatus = 500;
          let payload: Record<string, unknown> = {};

          try {
            const res = await fetch('/api/simulate/analyze', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...inputToRun,
                modelPreference: selectedModelPref,
              }),
            });
            httpStatus = res.status;

            const textBody = await res.text();
            try {
              payload = textBody ? (JSON.parse(textBody) as Record<string, unknown>) : {};
            } catch {
              payload = {};
            }

            if (res.ok && isValidSimulationAnalysis(payload)) {
              analysisSessionCacheRef.current.set(cacheKey, payload);
              try {
                localStorage.setItem(LAST_ANALYSIS_STORAGE_KEY, JSON.stringify(payload));
              } catch {
                // ignore storage quota errors
              }
              setSimulationAnalysis(payload);
              setRetryState(null);
              setSimulationError(null);
              return;
            }

            if (res.ok) {
              httpStatus = 503;
              payload = {
                code: 'INVALID_RESPONSE',
                retryable: true,
                error: 'The AI analysis response was incomplete. Retrying...',
              };
            }
          } catch {
            httpStatus = 503;
            payload = {
              code: 'NETWORK_TRANSIENT',
              retryable: true,
              error: 'Network connection interrupted while reaching the AI service.',
            };
          }

          const isTransient =
            payload.retryable === false
              ? false
              : httpStatus === 503 ||
                httpStatus === 429 ||
                httpStatus === 502 ||
                httpStatus === 504 ||
                payload.retryable === true;

          if (isTransient && attemptIndex < maxRetries) {
            const delayMs = RETRY_BACKOFF_DELAYS_MS[attemptIndex];
            const waitSeconds = Math.round(delayMs / 1000);
            const nextAttemptNum = attemptIndex + 1;

            setRetryState({
              isRetrying: true,
              attempt: nextAttemptNum,
              maxRetries,
              waitSeconds,
              statusMessage: `AI provider returned HTTP ${httpStatus}. Waiting ${waitSeconds}s before automatic retry ${nextAttemptNum} of ${maxRetries}...`,
            });

            await sleep(delayMs);
            continue;
          }

          setRetryState(null);
          setSimulationAnalysis(null);
          setSimulationError({
            httpStatus,
            code: typeof payload.code === 'string' ? payload.code : 'AI_UNAVAILABLE',
            message: sanitizeUserErrorMessage(payload.error, httpStatus),
            retryable: isTransient,
          });
          return;
        }
      } finally {
        stageTimers.forEach((t) => clearTimeout(t));
        isSimRequestActiveRef.current = false;
        setIsSimulating(false);
        setRetryState(null);
      }
    },
    []
  );

  const fetchRealWorldByLocation = useCallback(async (query: string) => {
    if (isRealWorldRequestActiveRef.current) return;
    isRealWorldRequestActiveRef.current = true;
    setIsLoadingRealWorld(true);
    setRealWorldError(null);
    try {
      const res = await fetch(`/api/realworld/status?location=${encodeURIComponent(query)}`);
      const textBody = await res.text();
      let json: Record<string, unknown> = {};
      try {
        json = textBody ? (JSON.parse(textBody) as Record<string, unknown>) : {};
      } catch {
        json = {};
      }
      if (!res.ok) {
        throw new Error(sanitizeUserErrorMessage(json.error, res.status));
      }
      setRealWorldData(json as unknown as RealWorldData);
    } catch (err) {
      setRealWorldError(
        err instanceof Error
          ? sanitizeUserErrorMessage(err.message, 500)
          : 'Unable to fetch live status right now.'
      );
    } finally {
      isRealWorldRequestActiveRef.current = false;
      setIsLoadingRealWorld(false);
    }
  }, []);

  const fetchRealWorldByCoords = useCallback(async (lat: number, lng: number) => {
    if (isRealWorldRequestActiveRef.current) return;
    isRealWorldRequestActiveRef.current = true;
    setIsLoadingRealWorld(true);
    setRealWorldError(null);
    try {
      const res = await fetch(`/api/realworld/status?lat=${lat}&lng=${lng}`);
      const textBody = await res.text();
      let json: Record<string, unknown> = {};
      try {
        json = textBody ? (JSON.parse(textBody) as Record<string, unknown>) : {};
      } catch {
        json = {};
      }
      if (!res.ok) {
        throw new Error(sanitizeUserErrorMessage(json.error, res.status));
      }
      const data = json as unknown as RealWorldData;
      setRealWorldData(data);
      setRealWorldLocation(data.resolvedLocation.displayName);
    } catch (err) {
      setRealWorldError(
        err instanceof Error
          ? sanitizeUserErrorMessage(err.message, 500)
          : 'Unable to fetch live status right now.'
      );
    } finally {
      isRealWorldRequestActiveRef.current = false;
      setIsLoadingRealWorld(false);
    }
  }, []);

  // Restore matching previous analysis on mount if available, otherwise run initial demo once
  useEffect(() => {
    const initialInput = lastAttemptedScenarioRef.current;
    try {
      const savedRaw = localStorage.getItem(LAST_ANALYSIS_STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw) as unknown;
        if (
          isValidSimulationAnalysis(parsed) &&
          parsed.scenarioInput.emergencyType.trim().toLowerCase() ===
            initialInput.emergencyType.trim().toLowerCase() &&
          parsed.scenarioInput.location.trim().toLowerCase() ===
            initialInput.location.trim().toLowerCase() &&
          parsed.scenarioInput.description.trim().toLowerCase() ===
            initialInput.description.trim().toLowerCase()
        ) {
          setSimulationAnalysis({ ...parsed, cached: true });
          return;
        }
      }
    } catch {
      // ignore invalid storage
    }
    void runSimulationAnalysis(initialInput, 'auto');
  }, [runSimulationAnalysis]);

  const handleModeChange = (nextMode: OperatingMode) => {
    setMode(nextMode);
    if (nextMode === 'realworld' && !realWorldData && !isLoadingRealWorld) {
      void fetchRealWorldByLocation(realWorldLocation);
    }
  };

  const handleSelectDemo = (demoId: string) => {
    setSelectedDemoId(demoId);
    const demo = EXHIBITION_DEMO_SCENARIOS.find((d) => d.id === demoId);
    if (demo) {
      setScenarioInput(demo.input);
      setClarificationResult(null);
      setClarificationError(null);
    }
  };

  const handleRunDemonstration = () => {
    if (isSimRequestActiveRef.current) return;
    const demo =
      EXHIBITION_DEMO_SCENARIOS.find((d) => d.id === selectedDemoId) ??
      EXHIBITION_DEMO_SCENARIOS[0];
    setScenarioInput(demo.input);
    void runSimulationAnalysis(demo.input, modelPreference);
  };

  const handleRetryAnalysis = () => {
    if (isSimRequestActiveRef.current) return;
    void runSimulationAnalysis(scenarioInput, modelPreference);
  };

  const handleSavePlan = async (analysis: SimulationAnalysis) => {
    setPlansSyncError(null);
    const archiveKey = getArchiveKey(
      analysis.emergencyType,
      analysis.scenarioInput.location,
      analysis.situationOverview
    );
    setReportsArchive((prev) => ({
      ...prev,
      [archiveKey]: analysis,
    }));

    if (user) {
      try {
        await savePlanToFirestore(user.uid, {
          mode: 'simulation',
          emergencyType: analysis.emergencyType,
          location: analysis.scenarioInput.location,
          riskLevel: analysis.dangerAssessment.riskLevel,
          steps: analysis.rescueActionPlan,
          summary: analysis.situationOverview,
        });
        setJustSaved(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        setPlansSyncError(
          msg.toLowerCase().includes('quota exceeded')
            ? 'Cloud database quota exceeded. Please try saving again after the daily reset.'
            : 'Unable to save this report to Firebase right now.'
        );
      }
      return;
    }

    const entry: SavedActionPlan = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      savedAt: new Date().toISOString(),
      mode: 'simulation',
      emergencyType: analysis.emergencyType,
      location: analysis.scenarioInput.location,
      riskLevel: analysis.dangerAssessment.riskLevel,
      steps: analysis.rescueActionPlan,
      summary: analysis.situationOverview,
      fullAnalysis: analysis,
    };
    setLocalSavedPlans((prev) => [entry, ...prev]);
    setJustSaved(true);
  };

  const handleDeleteSavedPlan = async (id: string) => {
    setPlansSyncError(null);
    if (user) {
      try {
        await deletePlanFromFirestore(user.uid, id);
      } catch {
        setPlansSyncError('Unable to delete report from Firebase right now.');
      }
      return;
    }
    setLocalSavedPlans((prev) => prev.filter((p) => p.id !== id));
  };

  const handleReopenSavedPlan = (plan: SavedActionPlan) => {
    setMode('simulation');
    setDrawerOpen(false);
    if (plan.fullAnalysis) {
      setScenarioInput(plan.fullAnalysis.scenarioInput);
      setSimulationAnalysis(plan.fullAnalysis);
      setSimulationError(null);
    } else {
      const nextInput: ScenarioInput = {
        emergencyType: plan.emergencyType,
        location: plan.location,
        description: plan.summary,
        additionalInfo: '',
        parameters: { ...DEFAULT_SIMULATION_PARAMETERS },
      };
      setScenarioInput(nextInput);
      void runSimulationAnalysis(nextInput, modelPreference);
    }
  };

  const handleDownloadSimulationPlan = (analysis: SimulationAnalysis) => {
    const content = formatPlanText({
      mode: 'simulation',
      bannerLabel: analysis.bannerLabel,
      emergencyType: analysis.emergencyType,
      location: analysis.resolvedLocation.displayName,
      riskLevel: analysis.dangerAssessment.riskLevel,
      generatedAt: analysis.generatedAt,
      overview: analysis.situationOverview,
      immediateActions: analysis.immediateActionGroups,
      whatNotToDo: analysis.whatNotToDo,
      steps: analysis.rescueActionPlan,
    });
    const safeSlug = `${analysis.emergencyType}-${analysis.scenarioInput.location}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    triggerDownload(`thinklab-x-report-${safeSlug}.txt`, content);
  };

  const handleDownloadSavedPlan = (plan: SavedActionPlan) => {
    const content = formatPlanText({
      mode: plan.mode,
      bannerLabel:
        plan.mode === 'simulation'
          ? 'SIMULATION – THIS IS A HYPOTHETICAL EMERGENCY SCENARIO.'
          : 'REAL-WORLD MODE – LIVE VERIFIED PUBLIC FEEDS ONLY.',
      emergencyType: plan.emergencyType,
      location: plan.location,
      riskLevel: plan.riskLevel,
      generatedAt: plan.savedAt,
      overview: plan.summary,
      immediateActions: plan.fullAnalysis?.immediateActionGroups ?? [],
      whatNotToDo: plan.fullAnalysis?.whatNotToDo ?? [],
      steps: plan.steps,
    });
    const safeSlug = `${plan.emergencyType}-${plan.location}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    triggerDownload(`thinklab-x-saved-${safeSlug}.txt`, content);
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#07111F] text-[#F5F8FF]">
      <TopBar
        mode={mode}
        savedCount={savedPlans.length}
        onRunDemoClick={handleRunDemonstration}
        onOpenSavedPlans={() => setDrawerOpen(true)}
        onRefreshLive={() => void fetchRealWorldByLocation(realWorldLocation)}
        isBusy={mode === 'simulation' ? isSimulating : isLoadingRealWorld}
      />

      <ModeAndDisclaimerBar
        mode={mode}
        modelPreference={modelPreference}
        onModeChange={handleModeChange}
        onModelPreferenceChange={setModelPreference}
      />

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {mode === 'simulation' ? (
          <>
            <ScenarioControlDeck
              input={scenarioInput}
              selectedDemoId={selectedDemoId}
              isAnalyzing={isSimulating}
              isClarifying={isClarifying}
              clarificationResult={clarificationResult}
              clarificationError={clarificationError}
              retryState={retryState}
              onInputChange={setScenarioInput}
              onSelectDemo={handleSelectDemo}
              onClarifyInput={() => void handleClarifyInput()}
              onRunDemonstration={handleRunDemonstration}
              onAnalyseEmergency={() => void runSimulationAnalysis(scenarioInput, modelPreference)}
            />
            <SimulationDashboard
              analysis={simulationAnalysis}
              isAnalyzing={isSimulating}
              analysisStage={analysisStage}
              retryState={retryState}
              error={simulationError}
              onRetryAnalysis={handleRetryAnalysis}
              onSavePlan={handleSavePlan}
              onDownloadPlan={handleDownloadSimulationPlan}
              onDownloadPdfReport={exportSimulationPdfReport}
              justSaved={justSaved}
            />
          </>
        ) : (
          <RealWorldPanel
            locationQuery={realWorldLocation}
            onLocationQueryChange={setRealWorldLocation}
            onFetchByLocation={(q) => void fetchRealWorldByLocation(q)}
            onFetchByCoords={(lat, lng) => void fetchRealWorldByCoords(lat, lng)}
            data={realWorldData}
            isLoading={isLoadingRealWorld}
            error={realWorldError}
          />
        )}
      </main>

      <footer className="bg-[#0D1B2A] border-t border-[#1E3554] mt-12">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#A8B5C7]">
          <span>THINKLAB X · SITUATION AI — 5-Layer Emergency Intelligence &amp; Safety Literacy Platform</span>
          <span>
            In any real emergency, always follow official local authorities and emergency response services.
          </span>
        </div>
      </footer>

      {drawerOpen && (
        <Suspense fallback={null}>
          <SavedPlansDrawer
            open={drawerOpen}
            plans={savedPlans}
            syncError={plansSyncError}
            onClose={() => setDrawerOpen(false)}
            onDownloadPlan={handleDownloadSavedPlan}
            onDownloadPdfPlan={exportSavedPlanPdfReport}
            onReopenPlan={handleReopenSavedPlan}
            onComparePlans={(pair) => setComparisonPair(pair)}
            onDeletePlan={(id) => void handleDeleteSavedPlan(id)}
          />
        </Suspense>
      )}

      {comparisonPair && (
        <Suspense fallback={null}>
          <ReportComparisonModal
            open={Boolean(comparisonPair)}
            reports={comparisonPair}
            onClose={() => setComparisonPair(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
