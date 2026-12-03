import { AlertTriangle, Cpu, LogIn, LogOut, Radio } from 'lucide-react';
import { useFirebaseAuth } from '../contexts/FirebaseContext';
import { MODEL_PREFERENCE_OPTIONS } from '../data/demoScenarios';
import type { ModelPreference, OperatingMode } from '../types/emergency';

interface ModeAndDisclaimerBarProps {
  mode: OperatingMode;
  modelPreference: ModelPreference;
  onModeChange: (mode: OperatingMode) => void;
  onModelPreferenceChange: (pref: ModelPreference) => void;
}

export function ModeAndDisclaimerBar({
  mode,
  modelPreference,
  onModeChange,
  onModelPreferenceChange,
}: ModeAndDisclaimerBarProps) {
  const { user, authReady, isSigningIn, authError, signInWithGoogle, signOutUser } =
    useFirebaseAuth();

  const selectedModelMeta =
    MODEL_PREFERENCE_OPTIONS.find((m) => m.value === modelPreference) ??
    MODEL_PREFERENCE_OPTIONS[0];

  return (
    <section className="bg-[#0D1B2A] border-b border-[#1E3554]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-4 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          {/* Left cluster: Operating Mode + AI Model Routing Selector */}
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-[#A8B5C7] whitespace-nowrap shrink-0">
                Operating Mode
              </span>
              <div
                role="tablist"
                aria-label="Operating Mode"
                className="inline-flex items-center p-1 bg-[#07111F] rounded-lg border border-[#1E3554]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'simulation'}
                  onClick={() => onModeChange('simulation')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'simulation'
                      ? 'bg-[#168BFF] text-[#F5F8FF]'
                      : 'text-[#A8B5C7] hover:text-[#F5F8FF]'
                  }`}
                >
                  Simulation Mode
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'realworld'}
                  onClick={() => onModeChange('realworld')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'realworld'
                      ? 'bg-[#00C878] text-[#07111F]'
                      : 'text-[#A8B5C7] hover:text-[#F5F8FF]'
                  }`}
                >
                  Real-World Mode
                </button>
              </div>
            </div>

            {mode === 'simulation' && (
              <div className="flex flex-wrap items-center gap-2.5">
                <label
                  htmlFor="ai-model-selector"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A8B5C7] whitespace-nowrap shrink-0"
                >
                  <Cpu className="w-3.5 h-3.5 text-[#00D4FF]" aria-hidden="true" />
                  <span>AI Engine</span>
                </label>
                <select
                  id="ai-model-selector"
                  title={selectedModelMeta.description}
                  value={modelPreference}
                  onChange={(e) => onModelPreferenceChange(e.target.value as ModelPreference)}
                  className="h-9 px-3 text-xs font-medium bg-[#13243A] border border-[#1E3554] rounded-lg text-[#F5F8FF] focus:outline-none focus:ring-2 focus:ring-[#00D4FF]"
                >
                  {MODEL_PREFERENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#0D1B2A] text-[#F5F8FF]">
                      {opt.label}
                    </option>
                  ))}
                </select>
                <span className="hidden 2xl:inline text-xs text-[#A8B5C7] max-w-xs truncate">
                  {selectedModelMeta.description}
                </span>
              </div>
            )}
          </div>

          {/* Right cluster: Firebase Account / Google Sign-In Controls */}
          <div className="flex flex-wrap items-center justify-between xl:justify-end gap-3">
            {!authReady ? (
              <span className="text-xs text-[#A8B5C7]">Checking account session...</span>
            ) : user ? (
              <div className="flex items-center gap-3">
                <div className="text-xs text-[#A8B5C7]">
                  <span className="font-semibold text-[#F5F8FF]">
                    {user.displayName || 'Signed-In User'}
                  </span>
                  {user.email && (
                    <>
                      <span className="mx-1.5 text-[#1E3554]" aria-hidden="true">
                        ·
                      </span>
                      <span>{user.email}</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#F5F8FF] bg-[#13243A] hover:bg-[#1A304D] border border-[#1E3554] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#00D4FF]" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-xs text-[#A8B5C7]">
                  Sign in to sync saved reports across devices
                </span>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#F5F8FF] bg-[#13243A] hover:bg-[#1A304D] border border-[#1E3554] rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#00D4FF]" aria-hidden="true" />
                  <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {authError && (
          <div className="text-xs text-[#FF8A94] bg-[#FF3B4A]/10 border border-[#FF3B4A]/40 rounded-lg px-3.5 py-2">
            {authError}
          </div>
        )}

        {/* Strict Mode Separation Banner */}
        {mode === 'simulation' ? (
          <div
            role="status"
            className="flex items-start sm:items-center gap-3 px-4 py-2.5 bg-[#13243A] border border-[#168BFF]/40 rounded-lg text-[#F5F8FF]"
          >
            <AlertTriangle className="w-4 h-4 text-[#00D4FF] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div className="text-xs sm:text-sm leading-snug">
              <strong className="font-semibold tracking-tight text-[#00D4FF]">
                SIMULATION – THIS IS A HYPOTHETICAL EMERGENCY SCENARIO.
              </strong>{' '}
              <span className="text-[#A8B5C7]">
                Hypothetical 5-layer intelligence outputs are kept strictly separate from live public advisories.
              </span>
            </div>
          </div>
        ) : (
          <div
            role="status"
            className="flex items-start sm:items-center gap-3 px-4 py-2.5 bg-[#13243A] border border-[#00C878]/40 rounded-lg text-[#F5F8FF]"
          >
            <Radio className="w-4 h-4 text-[#00C878] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div className="text-xs sm:text-sm leading-snug">
              <strong className="font-semibold tracking-tight text-[#00C878]">
                REAL-WORLD MODE – LIVE VERIFIED PUBLIC FEEDS ONLY.
              </strong>{' '}
              <span className="text-[#A8B5C7]">
                Retrieves live USGS seismic records, Open-Meteo weather, and official public advisories with source timestamps.
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
