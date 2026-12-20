/**
 * Local workspace store for:
 *  - Multi-athlete batch queues (30-60 children per school session)
 *  - Appeals & disputes routed to human reviewers
 *  - Coach groups, drill assignments, written notes & attendance
 *  - Official school fitness battery results (for norms, percentiles & 3/6/12-month trends)
 *  - Parental consent records per minor child (DPDP Act 2023)
 *  - Report card verification registry (short ID -> valid | revoked)
 */
import type { BatteryResultEntry } from './kheloIndiaBattery';

export interface BatchChild {
  id: string;
  name: string;
  ageYears: number;
  gender: 'female' | 'male' | 'other';
  grade: string;
  district: string;
  parentalConsent: boolean;
  consentedBy?: string;
  attendance: 'present' | 'absent';
  completedCount: number;
}

export interface AppealRecord {
  id: string;
  athleteName: string;
  testTitle: string;
  reasonFlag: string;
  explanation: string;
  recordingConsented: boolean;
  status: 'pending' | 'approved' | 'rejected';
  reviewerNote?: string;
  createdAt: string;
}

export interface CoachGroup {
  id: string;
  name: string;
  district: string;
  assignedDrills: string[];
  notes: Array<{ id: string; text: string; createdAt: string }>;
}

export interface VerificationEntry {
  verificationId: string;
  athleteName: string;
  district: string;
  testDate: string;
  overallScore: number | null;
  status: 'valid' | 'revoked';
}

const KEYS = {
  batteryResults: 'thiran.battery.results.v1',
  batchChildren: 'thiran.batch.children.v1',
  appeals: 'thiran.appeals.v1',
  groups: 'thiran.coach.groups.v1',
  verifications: 'thiran.verifications.v1',
  deletionRequests: 'thiran.deletion.requests.v1',
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, val: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage errors
  }
}

export function generateVerificationId(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `TH-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

const SEED_CHILDREN: BatchChild[] = [
  { id: 'stu-1', name: 'Karthik M.', ageYears: 14, gender: 'male', grade: '9A', district: 'Chennai', parentalConsent: true, consentedBy: 'M. Kumar (Parent)', attendance: 'present', completedCount: 4 },
  { id: 'stu-2', name: 'Ananya S.', ageYears: 13, gender: 'female', grade: '8B', district: 'Coimbatore', parentalConsent: true, consentedBy: 'S. Devi (Parent)', attendance: 'present', completedCount: 3 },
  { id: 'stu-3', name: 'Divya R.', ageYears: 12, gender: 'female', grade: '7A', district: 'Trichy', parentalConsent: true, consentedBy: 'R. Selvam (Parent)', attendance: 'present', completedCount: 2 },
  { id: 'stu-4', name: 'Praveen K.', ageYears: 15, gender: 'male', grade: '10A', district: 'Salem', parentalConsent: false, attendance: 'present', completedCount: 0 },
];

const SEED_GROUPS: CoachGroup[] = [
  {
    id: 'grp-u14-track',
    name: 'U-14 Athletics & Speed Squad',
    district: 'Chennai',
    assignedDrills: ['50m Dash starts', 'Flamingo balance 3×30s', 'Sit & Reach flow'],
    notes: [
      { id: 'n1', text: 'Focus on softer landings during vertical jump drills this Friday.', createdAt: '2026-12-18T09:30:00Z' },
    ],
  },
];

const SEED_APPEALS: AppealRecord[] = [
  {
    id: 'app-1',
    athleteName: 'Arun Kumar',
    testTitle: 'Vertical Jump Power',
    reasonFlag: 'LONG_OCCLUSION_GAP',
    explanation: 'Sunlight glare briefly hid ankles near takeoff; repeating under shade confirmed full jump.',
    recordingConsented: true,
    status: 'pending',
    createdAt: '2026-12-19T10:15:00Z',
  },
];

const SEED_BATTERY_RESULTS: BatteryResultEntry[] = [
  // Multi-month sample trend history across 12 months (clearly marked sample)
  { id: 'br-1', athleteId: 'stu-1', athleteName: 'Karthik M.', district: 'Chennai', testId: 'partial_curl_up', value: 14, unit: 'reps', ageYears: 14, gender: 'male', verifiedReference: true, conditionsNote: 'School court (shaded)', percentile: 42, band: 'Developing', isPara: false, createdAt: '2026-01-15T09:00:00Z' },
  { id: 'br-2', athleteId: 'stu-1', athleteName: 'Karthik M.', district: 'Chennai', testId: 'partial_curl_up', value: 19, unit: 'reps', ageYears: 14, gender: 'male', verifiedReference: true, conditionsNote: 'School court (shaded)', percentile: 62, band: 'Good', isPara: false, createdAt: '2026-06-20T09:00:00Z' },
  { id: 'br-3', athleteId: 'stu-1', athleteName: 'Karthik M.', district: 'Chennai', testId: 'partial_curl_up', value: 24, unit: 'reps', ageYears: 14, gender: 'male', verifiedReference: true, conditionsNote: 'Outdoor ground (sunny)', percentile: 81, band: 'Very Good', isPara: false, createdAt: '2026-10-12T09:00:00Z' },
  { id: 'br-4', athleteId: 'stu-1', athleteName: 'Karthik M.', district: 'Chennai', testId: 'dash_50m', value: 8.4, unit: 's', ageYears: 14, gender: 'male', verifiedReference: true, conditionsNote: 'Clay track', percentile: 68, band: 'Very Good', isPara: false, createdAt: '2026-11-05T09:00:00Z' },
  { id: 'br-5', athleteId: 'stu-1', athleteName: 'Karthik M.', district: 'Chennai', testId: 'sit_and_reach', value: 19, unit: 'cm', ageYears: 14, gender: 'male', verifiedReference: false, conditionsNote: 'Indoor mat', percentile: 31, band: 'Developing', isPara: false, createdAt: '2026-12-01T09:00:00Z' },
];

export const workspaceStore = {
  getBatteryResults(): BatteryResultEntry[] {
    return readJson(KEYS.batteryResults, SEED_BATTERY_RESULTS);
  },
  addBatteryResult(entry: BatteryResultEntry): BatteryResultEntry[] {
    const next = [entry, ...this.getBatteryResults()];
    writeJson(KEYS.batteryResults, next);
    return next;
  },
  getBatchChildren(): BatchChild[] {
    return readJson(KEYS.batchChildren, SEED_CHILDREN);
  },
  saveBatchChildren(children: BatchChild[]): void {
    writeJson(KEYS.batchChildren, children);
  },
  getAppeals(): AppealRecord[] {
    return readJson(KEYS.appeals, SEED_APPEALS);
  },
  saveAppeals(appeals: AppealRecord[]): void {
    writeJson(KEYS.appeals, appeals);
  },
  getCoachGroups(): CoachGroup[] {
    return readJson(KEYS.groups, SEED_GROUPS);
  },
  saveCoachGroups(groups: CoachGroup[]): void {
    writeJson(KEYS.groups, groups);
  },
  getVerifications(): Record<string, VerificationEntry> {
    return readJson(KEYS.verifications, {});
  },
  setVerification(entry: VerificationEntry): void {
    const map = this.getVerifications();
    map[entry.verificationId] = entry;
    writeJson(KEYS.verifications, map);
  },
  logDeletionRequest(req: { athleteName: string; emailOrPhone: string; reason: string }): void {
    const list = readJson<Array<typeof req & { id: string; createdAt: string }>>(KEYS.deletionRequests, []);
    list.unshift({ ...req, id: `del-${Date.now()}`, createdAt: new Date().toISOString() });
    writeJson(KEYS.deletionRequests, list);
  },
  eraseAllLocalData(): void {
    if (typeof window === 'undefined') return;
    window.localStorage.clear();
  },
};
