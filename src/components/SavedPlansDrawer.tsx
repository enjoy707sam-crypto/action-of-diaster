import { useState } from 'react';
import {
  CheckSquare,
  Download,
  FileText,
  FolderOpen,
  LogIn,
  Scale,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useFirebaseAuth } from '../contexts/FirebaseContext';
import type { SavedActionPlan } from '../types/emergency';

interface SavedPlansDrawerProps {
  open: boolean;
  plans: SavedActionPlan[];
  syncError: string | null;
  onClose: () => void;
  onDownloadPlan: (plan: SavedActionPlan) => void;
  onDownloadPdfPlan: (plan: SavedActionPlan) => void;
  onReopenPlan: (plan: SavedActionPlan) => void;
  onComparePlans: (pair: [SavedActionPlan, SavedActionPlan]) => void;
  onDeletePlan: (id: string) => void;
}

export function SavedPlansDrawer({
  open,
  plans,
  syncError,
  onClose,
  onDownloadPlan,
  onDownloadPdfPlan,
  onReopenPlan,
  onComparePlans,
  onDeletePlan,
}: SavedPlansDrawerProps) {
  const { user, isSigningIn, signInWithGoogle } = useFirebaseAuth();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  if (!open) return null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleCompare = () => {
    if (selectedIds.length !== 2) return;
    const first = plans.find((p) => p.id === selectedIds[0]);
    const second = plans.find((p) => p.id === selectedIds[1]);
    if (first && second) {
      onComparePlans([first, second]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#07111F]/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Saved Emergency Intelligence Reports"
    >
      <div className="w-full max-w-lg bg-[#0D1B2A] h-full border-l border-[#1E3554] flex flex-col">
        <div className="px-6 py-4 border-b border-[#1E3554] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F5F8FF]">
              Saved Intelligence Reports
            </h2>
            <p className="text-xs text-[#A8B5C7]">
              {user
                ? `Synced to Google account (${user.email ?? user.displayName ?? 'Signed in'})`
                : 'Stored locally in your browser'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved reports"
            className="p-2 text-[#A8B5C7] hover:text-[#F5F8FF] rounded-lg hover:bg-[#13243A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Comparison Action Strip */}
        {plans.length >= 2 && (
          <div className="px-6 py-3 bg-[#13243A] border-b border-[#1E3554] flex items-center justify-between gap-3">
            <span className="text-xs text-[#A8B5C7]">
              Select 2 reports to compare ({selectedIds.length}/2 selected)
            </span>
            <button
              type="button"
              disabled={selectedIds.length !== 2}
              onClick={handleCompare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#07111F] bg-[#00D4FF] hover:bg-[#38DFFF] disabled:opacity-40 disabled:cursor-not-allowed rounded-md cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Compare Selected</span>
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {!user && (
            <div className="p-4 bg-[#13243A] border border-[#1E3554] rounded-lg flex flex-col gap-2.5">
              <p className="text-xs text-[#A8B5C7] leading-relaxed">
                Sign in with your Google account to save and sync emergency reports securely to Firebase Firestore across devices.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={isSigningIn}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#07111F] bg-[#00D4FF] hover:bg-[#38DFFF] rounded-lg cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            </div>
          )}

          {syncError && (
            <div className="p-3 bg-[#FF3B4A]/10 border border-[#FF3B4A]/40 rounded-lg text-xs text-[#FF8A94]">
              {syncError}
            </div>
          )}

          {plans.length === 0 ? (
            <div className="border border-dashed border-[#1E3554] rounded-lg p-6 text-center">
              <p className="text-sm font-medium text-[#F5F8FF]">No saved reports yet</p>
              <p className="mt-1 text-xs text-[#A8B5C7] leading-relaxed">
                Analyse an emergency scenario and click &ldquo;Save Report&rdquo; in the Action Plan section to store it here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {plans.map((plan) => {
                const isSelected = selectedIds.includes(plan.id);
                return (
                  <div
                    key={plan.id}
                    className={`border rounded-lg p-4 transition-colors ${
                      isSelected
                        ? 'border-[#00D4FF] bg-[#168BFF]/10'
                        : 'border-[#1E3554] bg-[#13243A]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {plans.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => toggleSelect(plan.id)}
                          aria-label={`Select ${plan.emergencyType} in ${plan.location} for comparison`}
                          className="mt-0.5 text-[#00D4FF] shrink-0 cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-[#6F829C]" />
                          )}
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#F5F8FF] truncate">
                          {plan.emergencyType} — {plan.location}
                        </p>
                        <p className="mt-0.5 text-xs text-[#A8B5C7] font-mono-tabular">
                          {plan.mode === 'simulation' ? 'Simulation' : 'Real-World'} · {plan.riskLevel} ·{' '}
                          {new Date(plan.savedAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-[#A8B5C7] leading-relaxed line-clamp-3">
                      {plan.summary}
                    </p>
                    <div className="mt-3 pt-3 border-t border-[#1E3554] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onReopenPlan(plan)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#07111F] bg-[#00D4FF] hover:bg-[#38DFFF] rounded-md cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reopen</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownloadPdfPlan(plan)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#F5F8FF] bg-[#168BFF] hover:bg-[#2F99FF] rounded-md cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownloadPlan(plan)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#F5F8FF] bg-[#0D1B2A] hover:bg-[#192D47] border border-[#1E3554] rounded-md cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>TXT</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeletePlan(plan.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#FF8A94] hover:text-[#FF3B4A] px-2 py-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
