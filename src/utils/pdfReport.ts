import { jsPDF } from 'jspdf';
import type { SavedActionPlan, SimulationAnalysis } from '../types/emergency';

export function exportSimulationPdfReport(analysis: SimulationAnalysis) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 48;

  const ensureSpace = (needed = 24) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  const addHeading = (text: string) => {
    ensureSpace(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(text, margin, y);
    y += 18;
  };

  const addParagraph = (text: string, fontSize = 10, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(15);
      doc.text(line, margin, y);
      y += 14;
    }
    y += 4;
  };

  const addBulletList = (items: string[]) => {
    for (const item of items) {
      addParagraph(`• ${item}`, 10, false);
    }
  };

  // Header Banner
  doc.setFillColor(13, 27, 42);
  doc.rect(margin, y - 18, maxWidth, 44, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(245, 248, 255);
  doc.text('THINKLAB X · SITUATION AI — INTELLIGENCE REPORT', margin + 12, y + 2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(0, 212, 255);
  doc.text(analysis.bannerLabel, margin + 12, y + 17);
  y += 42;

  // Scenario Title & Meta
  addParagraph(analysis.executiveReport?.scenarioTitle || `${analysis.emergencyType} in ${analysis.scenarioInput.location}`, 14, true);
  addParagraph(
    `Location: ${analysis.resolvedLocation.displayName}  |  Risk Level: ${analysis.dangerAssessment.riskLevel}  |  Model: ${analysis.modelUsed}`,
    9,
    false
  );
  addParagraph(`Generated: ${new Date(analysis.generatedAt).toLocaleString()}`, 9, false);

  addHeading('1. Executive Summary');
  addParagraph(analysis.executiveReport?.executiveSummary || analysis.situationOverview);

  addHeading('2. Situation Analysis & Reasoning');
  addParagraph(analysis.situationOverview);
  if (analysis.reasoningBehindConclusions) {
    addParagraph(`Reasoning: ${analysis.reasoningBehindConclusions}`);
  }
  if (analysis.potentialHazards.length > 0) {
    addParagraph('Potential Hazards:', 10, true);
    addBulletList(analysis.potentialHazards);
  }

  addHeading('3. Risk Assessment');
  addParagraph(`Assigned Danger Level: ${analysis.dangerAssessment.riskLevel}`, 10, true);
  addParagraph(analysis.dangerAssessment.reasoning);
  if (analysis.dangerAssessment.unknownDetails.length > 0) {
    addParagraph('Explicitly Unknown / Missing Information:', 10, true);
    addBulletList(analysis.dangerAssessment.unknownDetails);
  }

  addHeading('4. Evidence, Sources & Confidence');
  addParagraph(
    `Overall Confidence: ${analysis.evidenceEngine.confidenceLevel} — ${analysis.evidenceEngine.confidenceExplanation}`
  );
  if (analysis.evidenceEngine.trustedSources.length > 0) {
    addParagraph('Authoritative Guidance References:', 10, true);
    addBulletList(
      analysis.evidenceEngine.trustedSources.map(
        (s) => `${s.organization} — ${s.publicationOrGuidance} (${s.publicationDateOrStatus})`
      )
    );
  }

  addHeading('5. Recommended Immediate Actions & Action Plan');
  for (const grp of analysis.immediateActionGroups) {
    addParagraph(grp.contextTitle, 10, true);
    addBulletList(grp.instructions);
  }
  addParagraph('Actions to Avoid:', 10, true);
  addBulletList(analysis.whatNotToDo);

  addParagraph('Sequential Rescue Action Plan:', 10, true);
  for (const step of analysis.rescueActionPlan) {
    addParagraph(`STEP ${step.stepNumber} [${step.priority}]: ${step.title} — ${step.action}`);
  }

  addHeading('6. Limitations & Uncertainty');
  addBulletList(
    analysis.executiveReport?.limitations?.length
      ? analysis.executiveReport.limitations
      : [analysis.evidenceEngine.unavailableEvidenceNote]
  );

  addHeading('7. Conclusion');
  addParagraph(
    analysis.executiveReport?.conclusion ||
      'This report supports informed human preparedness and response; always verify real-world conditions through official emergency authorities.'
  );

  const safeSlug = `${analysis.emergencyType}-${analysis.scenarioInput.location}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  doc.save(`thinklab-x-report-${safeSlug}.pdf`);
}

export function exportSavedPlanPdfReport(plan: SavedActionPlan) {
  if (plan.fullAnalysis) {
    exportSimulationPdfReport(plan.fullAnalysis);
    return;
  }

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;
  let y = 48;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`THINKLAB X — ${plan.emergencyType} in ${plan.location}`, margin, y);
  y += 20;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Mode: ${plan.mode === 'simulation' ? 'SIMULATION (HYPOTHETICAL)' : 'REAL-WORLD'}  |  Risk: ${plan.riskLevel}  |  Saved: ${new Date(plan.savedAt).toLocaleString()}`,
    margin,
    y
  );
  y += 24;

  const summaryLines = doc.splitTextToSize(plan.summary, maxWidth) as string[];
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 14 + 16;

  doc.setFont('helvetica', 'bold');
  doc.text('Rescue Action Plan', margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  for (const step of plan.steps) {
    const lines = doc.splitTextToSize(
      `STEP ${step.stepNumber} [${step.priority}]: ${step.title} — ${step.action}`,
      maxWidth
    ) as string[];
    doc.text(lines, margin, y);
    y += lines.length * 14 + 6;
  }

  const safeSlug = `${plan.emergencyType}-${plan.location}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  doc.save(`thinklab-x-saved-plan-${safeSlug}.pdf`);
}
