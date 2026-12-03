import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { RescueStep, RiskLevel, SavedActionPlan } from '../types/emergency';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function truncateBounded(val: string, maxLen: number, fallback: string): string {
  const clean = val.trim();
  if (!clean) return fallback;
  return clean.slice(0, maxLen);
}

function sanitizeSteps(steps: RescueStep[]): RescueStep[] {
  const sliced = steps.slice(0, 12).map((s, idx) => ({
    stepNumber: Number.isInteger(s.stepNumber) ? s.stepNumber : idx + 1,
    title: truncateBounded(s.title || `Step ${idx + 1}`, 200, `Step ${idx + 1}`),
    action: truncateBounded(s.action || 'Follow official instructions.', 1000, 'Follow official instructions.'),
    priority: (s.priority === 'Immediate' || s.priority === 'Short-Term' || s.priority === 'Ongoing'
      ? s.priority
      : 'Immediate') as RescueStep['priority'],
  }));

  if (sliced.length === 0) {
    return [
      {
        stepNumber: 1,
        title: 'Follow immediate safety precautions',
        action: 'Move to a safer location and follow official local emergency instructions.',
        priority: 'Immediate',
      },
    ];
  }
  return sliced;
}

export function subscribeToSavedPlans(
  userId: string,
  onPlans: (plans: SavedActionPlan[]) => void,
  onError: (err: Error) => void
): () => void {
  const collectionPath = `users/${userId}/savedPlans`;
  const plansQuery = query(
    collection(db, 'users', userId, 'savedPlans'),
    where('ownerId', '==', userId),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(
    plansQuery,
    (snapshot) => {
      const items: SavedActionPlan[] = snapshot.docs.map((d) => {
        const data = d.data() as {
          id?: string;
          mode?: 'simulation' | 'realworld';
          emergencyType?: string;
          location?: string;
          riskLevel?: RiskLevel | 'LIVE OBSERVATION';
          summary?: string;
          steps?: RescueStep[];
          createdAt?: Timestamp;
        };
        return {
          id: data.id ?? d.id,
          savedAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
          mode: data.mode === 'realworld' ? 'realworld' : 'simulation',
          emergencyType: data.emergencyType ?? 'Emergency',
          location: data.location ?? 'Unknown Location',
          riskLevel: data.riskLevel ?? 'MEDIUM RISK',
          summary: data.summary ?? '',
          steps: Array.isArray(data.steps) ? data.steps : [],
        };
      });
      onPlans(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function savePlanToFirestore(
  userId: string,
  plan: Omit<SavedActionPlan, 'id' | 'savedAt'>
): Promise<string> {
  if (!VALID_ID_REGEX.test(userId)) {
    throw new Error('Invalid user ID.');
  }

  const planId = `plan_${Date.now()}_${Math.random().toString(36).slice(2, 8).replace(/[^a-zA-Z0-9]/g, 'x')}`;
  const docPath = `users/${userId}/savedPlans/${planId}`;

  try {
    await setDoc(doc(db, 'users', userId, 'savedPlans', planId), {
      id: planId,
      ownerId: userId,
      mode: plan.mode === 'realworld' ? 'realworld' : 'simulation',
      emergencyType: truncateBounded(plan.emergencyType, 100, 'Emergency'),
      location: truncateBounded(plan.location, 200, 'Specified Location'),
      riskLevel: plan.riskLevel,
      summary: truncateBounded(plan.summary, 2000, 'Emergency rescue action plan.'),
      steps: sanitizeSteps(plan.steps),
      createdAt: serverTimestamp(),
    });
    return planId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function deletePlanFromFirestore(userId: string, planId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(userId) || !VALID_ID_REGEX.test(planId)) {
    throw new Error('Invalid document identifier.');
  }
  const docPath = `users/${userId}/savedPlans/${planId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'savedPlans', planId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
