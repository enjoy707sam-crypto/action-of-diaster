import { Scale, X } from 'lucide-react';
import type { SavedActionPlan } from '../types/emergency';

interface ReportComparisonModalProps {
  open: boolean;
  reports: [SavedActionPlan, SavedActionPlan] | null;
  onClose: () => void;
}

export function ReportComparisonModal({
  open,
  reports,
  onClose,
}: ReportComparisonModalProps) {
  if (!open || !reports) return null;
  const [left, right] = reports;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#07111F]/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Compare Two Saved Intelligence Reports"
    >
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#13243A] border border-[#1E3554] rounded-xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-[#0D1B2A] border-b border-[#1E3554] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-[#00D4FF]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#F5F8FF]">
                Side-by-Side Report Comparison
              </h2>
              <p className="text-xs text-[#A8B5C7]">
                Compare risk assessments, unknowns, decision options, and action steps across two analyses
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison view"
            className="p-2 text-[#A8B5C7] hover:text-[#F5F8FF] rounded-lg hover:bg-[#13243A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[left, right].map((report, idx) => (
              <div
                key={report.id}
                className="p-5 bg-[#0D1B2A] border border-[#1E3554] rounded-lg space-y-4"
              >
                <div className="pb-3 border-b border-[#1E3554]">
                  <p className="text-xs font-mono-tabular text-[#00D4FF] mb-1">
                    REPORT {idx + 1} · {report.mode === 'simulation' ? 'SIMULATION' : 'REAL-WORLD'}
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#F5F8FF]">
                    {report.emergencyType} — {report.location}
                  </h3>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-mono-tabular text-[#A8B5C7]">
                    <span className="font-bold text-[#FFC247]">{report.riskLevel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(report.savedAt).toLocaleString()}</span>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-[#F5F8FF] uppercase tracking-wide mb-1.5">
                    Situation Summary
                  </h4>
                  <p className="text-xs text-[#A8B5C7] leading-relaxed">{report.summary}</p>
                </div>

                {report.fullAnalysis && (
                  <>
                    <div>
                      <h4 className="text-xs font-bold text-[#00D4FF] uppercase tracking-wide mb-1.5">
                        Model &amp; Evidence Confidence
                      </h4>
                      <p className="text-xs font-mono-tabular text-[#A8B5C7]">
                        {report.fullAnalysis.modelUsed} · Confidence:{' '}
                        {report.fullAnalysis.evidenceEngine?.confidenceLevel ?? 'N/A'}
                      </p>
                    </div>

                    <div>
                      <h4 className="text-xs font-bold text-[#FF8A32] uppercase tracking-wide mb-1.5">
                        Potential Hazards ({report.fullAnalysis.potentialHazards.length})
                      </h4>
                      <ul className="space-y-1 text-xs text-[#A8B5C7]">
                        {report.fullAnalysis.potentialHazards.slice(0, 4).map((h, i) => (
                          <li key={i}>• {h}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="text-xs font-bold text-[#FFC247] uppercase tracking-wide mb-1.5">
                        Unknown / Missing Variables
                      </h4>
                      <ul className="space-y-1 text-xs text-[#A8B5C7]">
                        {report.fullAnalysis.dangerAssessment.unknownDetails.slice(0, 4).map((u, i) => (
                          <li key={i}>• {u}</li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}

                <div>
                  <h4 className="text-xs font-bold text-[#00C878] uppercase tracking-wide mb-1.5">
                    Rescue Action Plan ({report.steps.length} Steps)
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#A8B5C7]">
                    {report.steps.map((s) => (
                      <li key={s.stepNumber}>
                        <span className="font-mono-tabular text-[#F5F8FF] font-semibold">
                          #{s.stepNumber} [{s.priority}]:
                        </span>{' '}
                        {s.title}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
