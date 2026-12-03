import type { OperatingMode } from '../types/emergency';

interface TopBarProps {
  mode: OperatingMode;
  savedCount: number;
  onRunDemoClick: () => void;
  onOpenSavedPlans: () => void;
  onRefreshLive: () => void;
  isBusy: boolean;
}

export function TopBar({
  mode,
  savedCount,
  onRunDemoClick,
  onOpenSavedPlans,
  onRefreshLive,
  isBusy,
}: TopBarProps) {
  return (
    <header className="bg-[#0D1B2A]/95 backdrop-blur-xs border-b border-[#1E3554] sticky top-0 z-40">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-[#F5F8FF] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D4FF] rounded"
        >
          THINKLAB X
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#A8B5C7]">
          <a
            href="#overview"
            className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#00D4FF]"
          >
            Intelligence
          </a>
          <a
            href="#risk-decisions"
            className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#00D4FF]"
          >
            Risk & Decisions
          </a>
          <a
            href="#evidence-map"
            className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#00D4FF]"
          >
            Evidence & Map
          </a>
          <a
            href="#rescue-plan"
            className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#00D4FF]"
          >
            Action Plan
          </a>
          <button
            type="button"
            onClick={onOpenSavedPlans}
            className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#00D4FF] cursor-pointer"
          >
            Reports ({savedCount})
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          {mode === 'simulation' ? (
            <button
              type="button"
              onClick={onRunDemoClick}
              disabled={isBusy}
              className="px-4 py-2 text-sm font-semibold text-[#07111F] bg-[#00D4FF] hover:bg-[#38DFFF] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Run Demonstration
            </button>
          ) : (
            <button
              type="button"
              onClick={onRefreshLive}
              disabled={isBusy}
              className="px-4 py-2 text-sm font-semibold text-[#07111F] bg-[#00C878] hover:bg-[#22DB90] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Refresh Live Feed
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
