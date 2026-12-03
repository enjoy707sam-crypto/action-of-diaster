export type OperatingMode = 'simulation' | 'realworld';

export type RiskLevel = 'LOW RISK' | 'MEDIUM RISK' | 'HIGH RISK' | 'CRITICAL';

export type ModelPreference = 'auto' | 'fast' | 'standard' | 'deep';

export interface SimulationParameters {
  severityAssumption: 'Conservative / Unknown' | 'Moderate Escalation' | 'Severe Escalation';
  populationDensity: 'Low / Rural' | 'Suburban' | 'Urban Dense';
  timeOfDay: 'Daytime' | 'Nighttime';
  infrastructureResilience: 'Standard' | 'Vulnerable / Aging';
}

export interface SimulationRetryState {
  isRetrying: boolean;
  attempt: number;
  maxRetries: number;
  waitSeconds: number;
  statusMessage: string;
}

export interface NormalizedApiError {
  httpStatus: number;
  code: string;
  message: string;
  retryable: boolean;
}

export interface ScenarioInput {
  emergencyType: string;
  location: string;
  description: string;
  additionalInfo: string;
  parameters?: SimulationParameters;
}

export interface InputClarificationResult {
  modelUsed: string;
  detectedDetails: {
    emergencyType: string;
    location: string;
    keyEntities: string[];
  };
  missingInformation: string[];
  clarificationQuestions: string[];
  readinessAssessment: 'Ready for Analysis' | 'Needs Clarification';
}

export interface DemoScenario {
  id: string;
  title: string;
  emergencyType: string;
  location: string;
  summary: string;
  input: ScenarioInput;
}

export interface ActionGroup {
  contextTitle: string;
  instructions: string[];
}

export interface RiskFactor {
  factor: string;
  status: string;
  known: boolean;
  assessment: string;
}

export interface RiskDimension {
  category: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  severityLevelNumeric: number; // 1..4 qualitative tier for visualization only
  likelihood: string;
  potentialConsequences: string;
  recommendedPrecautions: string;
  informationReliability: 'Verified' | 'Partial' | 'Unverified / Hypothetical';
}

export interface DecisionOption {
  id: string;
  title: string;
  recommendedFor: string;
  riskProfile: 'Lower Risk' | 'Moderate Tradeoff' | 'Higher Risk';
  advantages: string[];
  disadvantages: string[];
  possibleConsequences: string[];
  safetyConsiderations: string[];
  supportingEvidence: string[];
  remainingUncertainties: string[];
}

export interface EvidenceClaim {
  statement: string;
  classification: 'Stated Fact' | 'Assumption' | 'Unsupported Claim' | 'Missing Evidence';
  explanation: string;
}

export interface TrustedSourceReference {
  organization: string;
  publicationOrGuidance: string;
  publicationDateOrStatus: string;
  relevance: string;
}

export interface ProgressionPhase {
  phaseNumber: number;
  timeframe: string;
  title: string;
  projectedConditions: string;
  criticalTrigger: string;
  priorityFocus: string;
  relativeImpactIndex: number; // 1..4 qualitative severity trajectory
}

export interface RescueStep {
  stepNumber: number;
  title: string;
  action: string;
  priority: 'Immediate' | 'Short-Term' | 'Ongoing';
}

export interface SaferPlaceCandidate {
  id: string;
  name: string;
  category: 'Open Space / Park' | 'Hospital / Medical' | 'Community / Civic Facility';
  lat: number;
  lng: number;
  distanceKm: number;
  suitabilityStatus: 'Conditionally Suitable' | 'Medical Support Only' | 'Verify Before Use';
  suitabilityExplanation: string;
  address?: string;
}

export interface SimulationAnalysis {
  isSimulation: true;
  bannerLabel: string;
  generatedAt: string;
  modelUsed: string;
  modelRoutingReason: string;
  cached?: boolean;
  scenarioInput: ScenarioInput;
  emergencyType: string;
  resolvedLocation: {
    displayName: string;
    lat: number;
    lng: number;
    geocodeSource: string;
  };
  sixQuestions: {
    whatIsHappening: string;
    howSeriousCouldItBe: string;
    whatShouldPeopleDo: string;
    whatShouldPeopleNotDo: string;
    whereCanPeopleFindSaferLocation: string;
    whatShouldHappenNext: string;
  };
  // Layer 1 & 2: Input & Situation Intelligence
  layer1InputIntelligence: {
    importantFacts: string[];
    assumptionsDetected: string[];
    missingInformation: string[];
    clarificationPrompts: string[];
  };
  situationOverview: string;
  reasoningBehindConclusions: string;
  potentialHazards: string[];
  possibleImpact: string[];
  possibleConsequences: string[];
  // Layer 3: Safety Intelligence
  immediateActionGroups: ActionGroup[];
  whatNotToDo: string[];
  safetyVerification: {
    officialGuidancePriority: string;
    unsafeSuggestionsFlagged: string[];
    uncertaintyCommunication: string;
  };
  saferLocationGuidance: {
    summary: string;
    criteria: string[];
    avoidZones: string[];
    disclaimer: string;
  };
  nearbyCandidates: SaferPlaceCandidate[];
  // Layer 4: Decision Intelligence
  decisionIntelligence: {
    humanDecisionReminder: string;
    options: DecisionOption[];
  };
  // Layer 5 & Risk/Evidence Engines
  dangerAssessment: {
    riskLevel: RiskLevel;
    reasoning: string;
    factors: RiskFactor[];
    unknownDetails: string[];
  };
  riskDimensions: RiskDimension[];
  evidenceEngine: {
    confidenceLevel: 'Low' | 'Moderate' | 'High';
    confidenceExplanation: string;
    claimsAudit: EvidenceClaim[];
    trustedSources: TrustedSourceReference[];
    unavailableEvidenceNote: string;
  };
  scenarioProgression: ProgressionPhase[];
  rescueActionPlan: RescueStep[];
  executiveReport: {
    scenarioTitle: string;
    executiveSummary: string;
    limitations: string[];
    conclusion: string;
  };
}

export interface SavedActionPlan {
  id: string;
  savedAt: string;
  mode: OperatingMode;
  emergencyType: string;
  location: string;
  riskLevel: RiskLevel | 'LIVE OBSERVATION';
  steps: RescueStep[];
  summary: string;
  fullAnalysis?: SimulationAnalysis;
}

export interface RealWorldEarthquake {
  id: string;
  title: string;
  magnitude: number | null;
  place: string;
  timeUtc: string;
  distanceKm: number;
  depthKm: number | null;
  url: string;
}

export interface RealWorldData {
  isSimulation: false;
  bannerLabel: string;
  retrievedAt: string;
  resolvedLocation: {
    displayName: string;
    lat: number;
    lng: number;
    geocodeSource: string;
  };
  weather: {
    summary: string;
    temperatureC: number | null;
    windSpeedKmh: number | null;
    windGustsKmh: number | null;
    precipitationMm: number | null;
    observedAt: string | null;
    source: string;
  };
  earthquakes: {
    radiusKm: number;
    windowDays: number;
    source: string;
    retrievedAt: string;
    events: RealWorldEarthquake[];
  };
  officialAdvisories: {
    summary: string;
    activeAlertDetected: boolean;
    sources: Array<{ title: string; url: string }>;
    retrievedAt: string;
  };
  safetyGuidance: {
    immediateGuidance: string[];
    doNotDo: string[];
    saferLocationCriteria: string[];
  };
  nearbyCandidates: SaferPlaceCandidate[];
}
