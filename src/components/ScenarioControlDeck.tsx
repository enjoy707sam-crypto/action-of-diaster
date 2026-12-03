import { useState } from 'react';
import { Loader2, MessageSquarePlus, Play, Search, Sliders, Sparkles } from 'lucide-react';
import {
  DEFAULT_SIMULATION_PARAMETERS,
  EMERGENCY_TYPE_OPTIONS,
  EXHIBITION_DEMO_SCENARIOS,
} from '../data/demoScenarios';
import type {
  InputClarificationResult,
  ScenarioInput,
  SimulationParameters,
  SimulationRetryState,
} from '../types/emergency';

interface ScenarioControlDeckProps {
  input: ScenarioInput;
  selectedDemoId: string;
  isAnalyzing: boolean;
  isClarifying: boolean;
  clarificationResult: InputClarificationResult | null;
  clarificationError: string | null;
  retryState: SimulationRetryState | null;
  onInputChange: (next: ScenarioInput) => void;
  onSelectDemo: (demoId: string) => void;
  onClarifyInput: () => void;
  onRunDemonstration: () => void;
  onAnalyseEmergency: () => void;
}

const QUICK_PROMPT_EXAMPLES: Array<{ label: string; input: ScenarioInput }> = [
  {
    label: 'An earthquake has occurred in Chennai.',
    input: {
      emergencyType: 'Earthquake',
      location: 'Chennai, Tamil Nadu',
      description: 'An earthquake has occurred in Chennai.',
      additionalInfo: '',
      parameters: { ...DEFAULT_SIMULATION_PARAMETERS },
    },
  },
  {
    label: 'A flood has affected Mumbai.',
    input: {
      emergencyType: 'Flood',
      location: 'Mumbai, Maharashtra',
      description: 'A flood has affected Mumbai.',
      additionalInfo: '',
      parameters: { ...DEFAULT_SIMULATION_PARAMETERS },
    },
  },
  {
    label: 'A cyclone is approaching Tamil Nadu.',
    input: {
      emergencyType: 'Cyclone / Extreme Weather',
      location: 'Tamil Nadu Coast',
      description: 'A cyclone is approaching Tamil Nadu.',
      additionalInfo: '',
      parameters: { ...DEFAULT_SIMULATION_PARAMETERS },
    },
  },
  {
    label: 'A building has been damaged after an earthquake.',
    input: {
      emergencyType: 'Building Damage',
      location: 'Chennai, Tamil Nadu',
      description: 'A building has been damaged after an earthquake, with visible wall cracks.',
      additionalInfo: 'Multi-storey residential structure; occupants unsure whether to re-enter.',
      parameters: { ...DEFAULT_SIMULATION_PARAMETERS },
    },
  },
];

export function ScenarioControlDeck({
  input,
  selectedDemoId,
  isAnalyzing,
  isClarifying,
  clarificationResult,
  clarificationError,
  retryState,
  onInputChange,
  onSelectDemo,
  onClarifyInput,
  onRunDemonstration,
  onAnalyseEmergency,
}: ScenarioControlDeckProps) {
  const [customTypeMode, setCustomTypeMode] = useState(
    !EMERGENCY_TYPE_OPTIONS.includes(input.emergencyType) && input.emergencyType.length > 0
  );

  const selectedDemo =
    EXHIBITION_DEMO_SCENARIOS.find((d) => d.id === selectedDemoId) ?? EXHIBITION_DEMO_SCENARIOS[0];

  const params: SimulationParameters = input.parameters ?? DEFAULT_SIMULATION_PARAMETERS;

  const updateParam = <K extends keyof SimulationParameters>(
    key: K,
    value: SimulationParameters[K]
  ) => {
    onInputChange({
      ...input,
      parameters: {
        ...params,
        [key]: value,
      },
    });
  };

  const appendClarificationToAdditionalInfo = (question: string) => {
    const trimmed = input.additionalInfo.trim();
    const snippet = `${question} -> [Add answer here]`;
    onInputChange({
      ...input,
      additionalInfo: trimmed ? `${trimmed}; ${snippet}` : snippet,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAnalyzing) return;
    onAnalyseEmergency();
  };

  return (
    <section
      id="scenario-simulator"
      className="bg-[#13243A] border border-[#1E3554] rounded-xl p-5 sm:p-7"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Custom Scenario Input & Simulation Lab Parameters */}
        <div className="lg:col-span-7">
          <div className="mb-5">
            <p className="text-xs font-medium text-[#00D4FF] mb-1">
              Emergency Scenario Simulator &amp; Simulation Lab
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F8FF] text-balance">
              Describe a Hypothetical Emergency Scenario
            </h1>
            <p className="mt-1.5 text-sm text-[#A8B5C7] leading-relaxed max-w-2xl">
              Enter any emergency type, location, and situation parameters. THINKLAB X runs a 5-layer analysis separating verified facts, assumptions, uncertainties, and strategic decisions.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="emergency-type"
                  className="block text-xs font-semibold text-[#F5F8FF] mb-1.5"
                >
                  1. Emergency Type
                </label>
                {!customTypeMode ? (
                  <select
                    id="emergency-type"
                    value={
                      EMERGENCY_TYPE_OPTIONS.includes(input.emergencyType)
                        ? input.emergencyType
                        : '__custom__'
                    }
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setCustomTypeMode(true);
                        onInputChange({ ...input, emergencyType: '' });
                      } else {
                        onInputChange({ ...input, emergencyType: e.target.value });
                      }
                    }}
                    className="w-full h-11 px-3.5 text-sm bg-[#0D1B2A] border border-[#1E3554] rounded-lg text-[#F5F8FF] focus:outline-none focus:ring-2 focus:ring-[#00D4FF]"
                  >
                    {EMERGENCY_TYPE_OPTIONS.map((typeOption) => (
                      <option key={typeOption} value={typeOption} className="bg-[#0D1B2A]">
                        {typeOption}
                      </option>
                    ))}
                    <option value="__custom__" className="bg-[#0D1B2A]">
                      Other (Specify custom type)...
                    </option>
                  </select>
                ) : (
                  <div className="flex gap-2">
                    <input
                      id="emergency-type"
                      type="text"
                      required
                      value={input.emergencyType}
                      onChange={(e) => onInputChange({ ...input, emergencyType: e.target.value })}
                      placeholder="e.g., Landslide, Gas Leak"
                      className="w-full h-11 px-3.5 text-sm bg-[#0D1B2A] border border-[#1E3554] rounded-lg text-[#F5F8FF] placeholder-[#6F829C] focus:outline-none focus:ring-2 focus:ring-[#00D4FF]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCustomTypeMode(false);
                        onInputChange({ ...input, emergencyType: 'Earthquake' });
                      }}
                      className="px-3 h-11 text-xs font-medium text-[#A8B5C7] bg-[#0D1B2A] border border-[#1E3554] rounded-lg hover:text-[#F5F8FF] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Presets
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="scenario-location"
                  className="block text-xs font-semibold text-[#F5F8FF] mb-1.5"
                >
                  2. Location
                </label>
                <input
                  id="scenario-location"
                  type="text"
                  required
                  value={input.location}
                  onChange={(e) => onInputChange({ ...input, location: e.target.value })}
                  placeholder="e.g., Chennai, Tamil Nadu"
                  className="w-full h-11 px-3.5 text-sm bg-[#0D1B2A] border border-[#1E3554] rounded-lg text-[#F5F8FF] placeholder-[#6F829C] focus:outline-none focus:ring-2 focus:ring-[#00D4FF]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="situation-description"
                className="block text-xs font-semibold text-[#F5F8FF] mb-1.5"
              >
                3. Situation Description
              </label>
              <textarea
                id="situation-description"
                rows={3}
                required
                value={input.description}
                onChange={(e) => onInputChange({ ...input, description: e.target.value })}
                placeholder="Describe what is happening in the scenario (e.g., An earthquake has occurred in Chennai)."
                className="w-full px-3.5 py-2.5 text-sm bg-[#0D1B2A] border border-[#1E3554] rounded-lg text-[#F5F8FF] placeholder-[#6F829C] focus:outline-none focus:ring-2 focus:ring-[#00D4FF] resize-y"
              />
            </div>

            <div>
              <label
                htmlFor="additional-info"
                className="block text-xs font-semibold text-[#F5F8FF] mb-1.5"
              >
                4. Additional Information{' '}
                <span className="font-normal text-[#A8B5C7]">(Optional)</span>
              </label>
              <input
                id="additional-info"
                type="text"
                value={input.additionalInfo}
                onChange={(e) => onInputChange({ ...input, additionalInfo: e.target.value })}
                placeholder="Leave blank to see Layer 1 flag unknown magnitude, casualties, or structural details"
                className="w-full h-11 px-3.5 text-sm bg-[#0D1B2A] border border-[#1E3554] rounded-lg text-[#F5F8FF] placeholder-[#6F829C] focus:outline-none focus:ring-2 focus:ring-[#00D4FF]"
              />
            </div>

            {/* Simulation Lab Parameters */}
            <div className="p-4 bg-[#0D1B2A] border border-[#1E3554] rounded-lg space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#00D4FF]">
                <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Simulation Lab Parameters</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label
                    htmlFor="param-severity"
                    className="block text-[11px] font-medium text-[#A8B5C7] mb-1"
                  >
                    Severity Assumption
                  </label>
                  <select
                    id="param-severity"
                    value={params.severityAssumption}
                    onChange={(e) =>
                      updateParam(
                        'severityAssumption',
                        e.target.value as SimulationParameters['severityAssumption']
                      )
                    }
                    className="w-full h-9 px-2.5 text-xs bg-[#13243A] border border-[#1E3554] rounded-md text-[#F5F8FF] focus:outline-none focus:ring-2 focus:ring-[#00D4FF]"
                  >
                    <option value="Conservative / Unknown">Conservative / Unknown</option>
                    <option value="Moderate Escalation">Moderate Escalation</option>
                    <option value="Severe Escalation">Severe Escalation</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="param-density"
                    className="block text-[11px] font-medium text-[#A8B5C7] mb-1"
                  >
                    Population Density
                  </label>
                  <select
                    id="param-density"
                    value={params.populationDensity}
                    onChange={(e) =>
                      updateParam(
                        'populationDensity',
                        e.target.value as SimulationParameters['populationDensity']
                      )
                    }
                    className="w-full h-9 px-2.5 text-xs bg-[#13243A] border border-[#1E3554] rounded-md text-[#F5F8FF] focus:outline-none focus:ring-2 focus:ring-[#00D4FF]"
                  >
                    <option value="Low / Rural">Low / Rural</option>
                    <option value="Suburban">Suburban</option>
                    <option value="Urban Dense">Urban Dense</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="param-time"
                    className="block text-[11px] font-medium text-[#A8B5C7] mb-1"
                  >
                    Time of Day
                  </label>
                  <select
                    id="param-time"
                    value={params.timeOfDay}
                    onChange={(e) =>
                      updateParam('timeOfDay', e.target.value as SimulationParameters['timeOfDay'])
                    }
                    className="w-full h-9 px-2.5 text-xs bg-[#13243A] border border-[#1E3554] rounded-md text-[#F5F8FF] focus:outline-none focus:ring-2 focus:ring-[#00D4FF]"
                  >
                    <option value="Daytime">Daytime</option>
                    <option value="Nighttime">Nighttime</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="param-infra"
                    className="block text-[11px] font-medium text-[#A8B5C7] mb-1"
                  >
                    Infrastructure Resilience
                  </label>
                  <select
                    id="param-infra"
                    value={params.infrastructureResilience}
                    onChange={(e) =>
                      updateParam(
                        'infrastructureResilience',
                        e.target.value as SimulationParameters['infrastructureResilience']
                      )
                    }
                    className="w-full h-9 px-2.5 text-xs bg-[#13243A] border border-[#1E3554] rounded-md text-[#F5F8FF] focus:outline-none focus:ring-2 focus:ring-[#00D4FF]"
                  >
                    <option value="Standard">Standard</option>
                    <option value="Vulnerable / Aging">Vulnerable / Aging</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Quick Example Prompts */}
            <div className="pt-1">
              <p className="text-xs text-[#A8B5C7] mb-1.5">Try an example scenario input:</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {QUICK_PROMPT_EXAMPLES.map((example) => (
                  <button
                    key={example.label}
                    type="button"
                    onClick={() => {
                      setCustomTypeMode(!EMERGENCY_TYPE_OPTIONS.includes(example.input.emergencyType));
                      onInputChange(example.input);
                    }}
                    className="text-xs font-medium text-[#00D4FF] hover:text-[#6EE7FF] underline underline-offset-2 text-left cursor-pointer"
                  >
                    {example.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Action Buttons: Primary ANALYSE EMERGENCY + Layer 1 Input Clarification */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={isAnalyzing}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-[#F5F8FF] bg-[#168BFF] hover:bg-[#2F99FF] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>
                      {retryState?.isRetrying
                        ? `Retrying (${retryState.attempt}/${retryState.maxRetries})...`
                        : 'Analysing Scenario...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" aria-hidden="true" />
                    <span>ANALYSE EMERGENCY</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClarifyInput}
                disabled={isClarifying || isAnalyzing}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold text-[#F5F8FF] bg-[#0D1B2A] hover:bg-[#192D47] border border-[#1E3554] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isClarifying ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#00D4FF]" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#00D4FF]" aria-hidden="true" />
                )}
                <span>Layer 1: Check Missing Info</span>
              </button>
            </div>

            {retryState?.isRetrying && (
              <p className="text-xs text-[#FFC247] font-medium">{retryState.statusMessage}</p>
            )}

            {clarificationError && (
              <div className="p-3 bg-[#FF3B4A]/10 border border-[#FF3B4A]/40 rounded-lg text-xs text-[#FF8A94]">
                {clarificationError}
              </div>
            )}

            {clarificationResult && (
              <div className="p-4 bg-[#0D1B2A] border border-[#00D4FF]/40 rounded-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#00D4FF]">
                    Layer 1 Input Intelligence · {clarificationResult.readinessAssessment}
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#A8B5C7]">
                    Model: {clarificationResult.modelUsed}
                  </span>
                </div>

                {clarificationResult.missingInformation.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-[#F5F8FF] mb-1">
                      Missing Operational Information:
                    </p>
                    <p className="text-xs text-[#A8B5C7] leading-relaxed">
                      {clarificationResult.missingInformation.join(' · ')}
                    </p>
                  </div>
                )}

                {clarificationResult.clarificationQuestions.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-[#F5F8FF] mb-1.5">
                      Clarification Questions (click to add to Additional Information):
                    </p>
                    <div className="space-y-1.5">
                      {clarificationResult.clarificationQuestions.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => appendClarificationToAdditionalInfo(q)}
                          className="w-full text-left flex items-start gap-2 px-3 py-2 text-xs text-[#F5F8FF] bg-[#13243A] hover:bg-[#1A304D] border border-[#1E3554] rounded-md cursor-pointer transition-colors"
                        >
                          <MessageSquarePlus
                            className="w-3.5 h-3.5 text-[#00D4FF] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{q}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </form>
        </div>

        {/* Right: Exhibition Demonstration Scenarios */}
        <div className="lg:col-span-5 lg:border-l lg:border-[#1E3554] lg:pl-8">
          <div className="mb-4">
            <p className="text-xs font-medium text-[#A8B5C7] mb-1">Science Exhibition Presets</p>
            <h2 className="font-display text-xl font-bold tracking-tight text-[#F5F8FF]">
              Exhibition Demonstration Scenarios
            </h2>
            <p className="mt-1 text-xs text-[#A8B5C7] leading-relaxed">
              Select a curated demonstration scenario and launch an immediate end-to-end 5-layer intelligence run.
            </p>
          </div>

          <div className="divide-y divide-[#1E3554] border border-[#1E3554] rounded-lg overflow-hidden mb-4">
            {EXHIBITION_DEMO_SCENARIOS.map((demo, idx) => {
              const isSelected = demo.id === selectedDemo.id;
              return (
                <button
                  key={demo.id}
                  type="button"
                  onClick={() => {
                    setCustomTypeMode(false);
                    onSelectDemo(demo.id);
                  }}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#168BFF]/15 text-[#F5F8FF]'
                      : 'bg-[#0D1B2A] hover:bg-[#172A44] text-[#F5F8FF]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <span className="font-mono-tabular text-xs text-[#00D4FF]">
                        0{idx + 1}.
                      </span>
                      <span className="truncate">{demo.title}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#A8B5C7] truncate">
                      {demo.emergencyType} · {demo.location}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 mt-0.5 ${
                      isSelected ? 'text-[#00D4FF]' : 'text-[#6F829C]'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Select'}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isAnalyzing) onRunDemonstration();
            }}
            disabled={isAnalyzing}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#07111F] bg-[#00D4FF] hover:bg-[#38DFFF] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>
                  {retryState?.isRetrying
                    ? `Retrying (${retryState.attempt}/${retryState.maxRetries})...`
                    : 'Running Demonstration...'}
                </span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>RUN DEMONSTRATION</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
