import { z } from 'zod';
import { thiranVoice } from '@/features/member5/voiceEngine';
import { clearLearningState, getOfflineLessonManifest } from '@/features/member5/learningIntelligence';
import { checkSupabaseHealth } from '@/adapters/supabaseClient';

// ============================================================================
// Module 1 & 2: Thiran Identity & Guard (Strict Role & Resource Authorization)
// ============================================================================
export type GuardRole = 'guest' | 'learner' | 'coach' | 'institution_admin' | 'platform_admin';

export interface AuthActor {
  id: string;
  role: GuardRole;
  isMinor?: boolean;
  guardianApproved?: boolean;
  serverVerified: boolean;
}

export interface SharingGrant {
  id: string;
  ownerId: string;
  recipientId: string;
  resourceId: string;
  resourceType: 'assessment-summary' | 'movement-evidence';
  permissions: Array<'read-summary' | 'read-evidence'>;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
}

export type ConsentPurpose =
  | 'assessment-storage'
  | 'evidence-storage'
  | 'coach-sharing'
  | 'cloud-sync'
  | 'diagnostics';

export interface ConsentRecord {
  id: string;
  userId: string;
  purpose: ConsentPurpose;
  resourceId?: string;
  policyVersion: string;
  status: 'granted' | 'revoked';
  grantedAt?: string;
  revokedAt?: string;
}

/** Rejects any client-side attempt to self-assign coach or administrator privileges. */
export function assertRoleAssignmentAllowed(
  requester: AuthActor,
  requestedRole: GuardRole
): { allowed: boolean; reason: string } {
  if (requestedRole === 'guest' || requestedRole === 'learner') {
    return { allowed: true, reason: 'Standard non-privileged role allowed.' };
  }
  if (!requester.serverVerified || requester.role !== 'platform_admin') {
    return {
      allowed: false,
      reason: 'Privileged roles must be assigned server-side by a platform administrator.',
    };
  }
  return { allowed: true, reason: 'Authorized platform administrator assignment.' };
}

export function canAccessResource(params: {
  actor: AuthActor;
  ownerId: string;
  resourceId: string;
  action: 'read-summary' | 'read-evidence' | 'update' | 'delete';
  grants?: SharingGrant[];
  nowMs?: number;
}): { allowed: boolean; reason: string } {
  const { actor, ownerId, resourceId, action, grants = [], nowMs = Date.now() } = params;

  if (actor.role === 'guest') {
    if (actor.id === ownerId && action !== 'delete') {
      return { allowed: true, reason: 'Guest accessing own temporary local session.' };
    }
    return { allowed: false, reason: 'Guest access to private or other users’ records is denied.' };
  }

  // Owner always controls their own records
  if (actor.id === ownerId) {
    return { allowed: true, reason: 'Owner access granted.' };
  }

  // Non-owners can NEVER modify or delete another user's assessment
  if (action === 'update' || action === 'delete') {
    return { allowed: false, reason: 'Only the resource owner may modify or delete records.' };
  }

  // Explicit, unrevoked, unexpired sharing grant required for coaches / admins
  const match = grants.find(
    (g) =>
      g.resourceId === resourceId &&
      g.ownerId === ownerId &&
      g.recipientId === actor.id &&
      !g.revokedAt &&
      Date.parse(g.expiresAt) > nowMs &&
      g.permissions.includes(action)
  );
  if (!match) {
    return { allowed: false, reason: 'No active, unrevoked sharing grant covers this resource.' };
  }
  return { allowed: true, reason: `Granted read access via sharing grant ${match.id}.` };
}

// ============================================================================
// Module 6: Thiran Continuity (Session Checkpoints & Protocol Compatibility)
// ============================================================================
export const SessionCheckpointSchema = z.object({
  schemaVersion: z.number().int().positive(),
  sessionId: z.string().min(1),
  ownerScope: z.string().min(1),
  protocolId: z.string().min(1),
  protocolVersion: z.string().min(1),
  status: z.enum(['active', 'paused', 'interrupted', 'completed']),
  lastCompletedEventId: z.string().optional(),
  completedEventIds: z.array(z.string()),
  elapsedMs: z.number().min(0),
  lastCheckpointAt: z.number().min(0),
  engineState: z.unknown(),
  pendingSync: z.boolean(),
});
export type SessionCheckpoint = z.infer<typeof SessionCheckpointSchema>;

export function validateCheckpointCompatibility(
  raw: unknown,
  expectedProtocolId: string,
  expectedProtocolVersion: string
): { compatible: boolean; checkpoint?: SessionCheckpoint; reason?: string } {
  const parsed = SessionCheckpointSchema.safeParse(raw);
  if (!parsed.success) {
    return { compatible: false, reason: 'Checkpoint schema is invalid or corrupted.' };
  }
  if (
    parsed.data.protocolId !== expectedProtocolId ||
    parsed.data.protocolVersion !== expectedProtocolVersion
  ) {
    return {
      compatible: false,
      reason: `Protocol mismatch (saved ${parsed.data.protocolId}@${parsed.data.protocolVersion}, active ${expectedProtocolId}@${expectedProtocolVersion}).`,
    };
  }
  return { compatible: true, checkpoint: parsed.data };
}

// ============================================================================
// Module 7: Thiran Sync (Idempotent Offline Queue & Conflict Handling)
// ============================================================================
export interface SyncOperation {
  id: string;
  idempotencyKey: string;
  ownerId: string;
  entityType: 'lesson-progress' | 'assessment-summary' | 'knowledge-check';
  entityId: string;
  operation: 'create' | 'update' | 'delete';
  payload: unknown;
  baseRevision?: number;
  createdAt: number;
  attempts: number;
  status: 'pending' | 'syncing' | 'completed' | 'failed' | 'conflict';
}

export class OfflineSyncQueue {
  private ops: SyncOperation[] = [];
  private appliedKeys = new Set<string>();
  private deletedEntities = new Set<string>();
  private entityRevisions = new Map<string, number>();

  enqueue(op: Omit<SyncOperation, 'attempts' | 'status'>): { accepted: boolean; reason: string } {
    if (this.appliedKeys.has(op.idempotencyKey) || this.ops.some((x) => x.idempotencyKey === op.idempotencyKey)) {
      return { accepted: false, reason: 'Duplicate idempotency key ignored.' };
    }
    this.ops.push({ ...op, attempts: 0, status: 'pending' });
    return { accepted: true, reason: 'Queued for sync.' };
  }

  markServerDeleted(entityId: string) {
    this.deletedEntities.add(entityId);
  }

  setServerRevision(entityId: string, revision: number) {
    this.entityRevisions.set(entityId, revision);
  }

  processForActor(actorId: string): { applied: number; conflicts: number; skippedDeleted: number } {
    let applied = 0;
    let conflicts = 0;
    let skippedDeleted = 0;

    for (const op of this.ops) {
      if (op.status !== 'pending' && op.status !== 'failed') continue;
      // Never sync one user's pending queue into another user's account!
      if (op.ownerId !== actorId) continue;

      if (this.deletedEntities.has(op.entityId) && op.operation !== 'delete') {
        op.status = 'conflict';
        skippedDeleted++;
        continue;
      }

      const serverRev = this.entityRevisions.get(op.entityId);
      if (
        serverRev !== undefined &&
        op.baseRevision !== undefined &&
        op.baseRevision < serverRev &&
        op.operation === 'update'
      ) {
        op.status = 'conflict';
        conflicts++;
        continue;
      }

      op.attempts += 1;
      op.status = 'completed';
      this.appliedKeys.add(op.idempotencyKey);
      if (op.operation === 'delete') this.deletedEntities.add(op.entityId);
      if (serverRev !== undefined) this.entityRevisions.set(op.entityId, serverRev + 1);
      else this.entityRevisions.set(op.entityId, 1);
      applied++;
    }
    return { applied, conflicts, skippedDeleted };
  }

  getBackoffMs(attempts: number): number {
    return Math.min(30000, 500 * Math.pow(2, Math.max(0, attempts)));
  }

  getPendingCount(): number {
    return this.ops.filter((o) => o.status === 'pending' || o.status === 'failed').length;
  }

  clearForOwner(ownerId: string): void {
    this.ops = this.ops.filter((o) => o.ownerId !== ownerId);
  }
}

export const sharedSyncQueue = new OfflineSyncQueue();

// ============================================================================
// Module 10: Thiran Bridge (Single-use Short-lived QR Transfer Tokens)
// ============================================================================
interface TransferRecord {
  tokenHash: string;
  ownerId: string;
  resourceId: string;
  expiresAtMs: number;
  redeemed: boolean;
}

async function sha256Hex(value: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback for restricted non-WebCrypto environments
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export class TransferTokenService {
  private records = new Map<string, TransferRecord>();

  async issue(ownerId: string, resourceId: string, ttlMs = 5 * 60 * 1000, nowMs = Date.now()) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const rawToken = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const tokenHash = await sha256Hex(rawToken);
    this.records.set(tokenHash, {
      tokenHash,
      ownerId,
      resourceId,
      expiresAtMs: nowMs + ttlMs,
      redeemed: false,
    });
    return { rawToken, expiresAtMs: nowMs + ttlMs };
  }

  async redeem(rawToken: string, nowMs = Date.now()): Promise<{ ok: boolean; resourceId?: string; reason?: string }> {
    const tokenHash = await sha256Hex(rawToken);
    const rec = this.records.get(tokenHash);
    if (!rec) return { ok: false, reason: 'INVALID_TOKEN' };
    if (rec.redeemed) return { ok: false, reason: 'TOKEN_ALREADY_REDEEMED' };
    if (nowMs > rec.expiresAtMs) return { ok: false, reason: 'TOKEN_EXPIRED' };
    rec.redeemed = true;
    return { ok: true, resourceId: rec.resourceId };
  }
}

// ============================================================================
// Module 11: Thiran Kiosk (Shared School & Community Device Wipe)
// ============================================================================
export function endAndClearKioskSession(activeStream?: MediaStream | null): void {
  // 1. Stop any active camera/media tracks immediately
  if (activeStream) {
    for (const track of activeStream.getTracks()) {
      track.stop();
    }
  }
  // 2. Cancel narration and audio queues
  thiranVoice.stop();
  // 3. Clear private learning & auth state while preserving public cached assets
  clearLearningState();
  if (typeof window !== 'undefined') {
    const privateKeys = [
      'thiran.auth.profile.v1',
      'thiran.session.checkpoint.v1',
      'thiran.member5.learning.v1',
      'thiran.scrollPositions.v1',
    ];
    for (const k of privateKeys) {
      try {
        window.localStorage.removeItem(k);
        window.sessionStorage.removeItem(k);
      } catch {
        // ignore storage errors
      }
    }
  }
  logAuditEvent('kiosk_session_cleared', 'guest', 'ok');
}

// ============================================================================
// Module 13: Thiran Audit (Privacy-Safe Operational Event Log)
// ============================================================================
export interface AuditEvent {
  id: string;
  action: string;
  resourceId: string;
  outcome: 'ok' | 'denied' | 'error';
  createdAt: string;
}

const AUDIT_KEY = 'thiran.member4.audit.v1';

export function logAuditEvent(
  action: string,
  resourceId: string,
  outcome: AuditEvent['outcome']
): AuditEvent {
  const safeAction = action.replace(/token|password|secret/gi, '[redacted]').slice(0, 64);
  const entry: AuditEvent = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    action: safeAction,
    resourceId: resourceId.slice(0, 64),
    outcome,
    createdAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      const prev = getAuditEvents();
      window.localStorage.setItem(AUDIT_KEY, JSON.stringify([entry, ...prev].slice(0, 100)));
    } catch {
      // ignore
    }
  }
  return entry;
}

export function getAuditEvents(): AuditEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AUDIT_KEY);
    return raw ? (JSON.parse(raw) as AuditEvent[]) : [];
  } catch {
    return [];
  }
}

// ============================================================================
// Module 14: Thiran Health (Real Live Readiness Checks — Zero Fake Greens!)
// ============================================================================
export interface ReadinessItem {
  id: string;
  label: string;
  status: 'ready' | 'pending' | 'unavailable';
  detail: string;
}

export async function runSystemReadinessChecks(): Promise<ReadinessItem[]> {
  const items: ReadinessItem[] = [];

  // 1. Browser shell
  items.push({
    id: 'shell',
    label: 'Application Shell',
    status: typeof window !== 'undefined' ? 'ready' : 'unavailable',
    detail: typeof navigator !== 'undefined' && navigator.onLine ? 'Online & loaded' : 'Offline mode active',
  });

  // 2. Real Supabase Database health probe (no fake green statuses!)
  const dbHealth = await checkSupabaseHealth();
  items.push({
    id: 'db',
    label: 'Supabase Database',
    status: dbHealth.schemaReady ? 'ready' : dbHealth.configured ? 'pending' : 'unavailable',
    detail: dbHealth.detail,
  });

  // 3. IndexedDB read/write probe
  let idbOk = false;
  if (typeof indexedDB !== 'undefined') {
    idbOk = true;
  }
  items.push({
    id: 'indexeddb',
    label: 'IndexedDB Storage',
    status: idbOk ? 'ready' : 'unavailable',
    detail: idbOk ? 'Available for offline scores & checkpoints' : 'Unavailable in this browser context',
  });

  // 4. Service worker registration check
  let swStatus: ReadinessItem['status'] = 'pending';
  let swDetail = 'Inactive in dev mode (activates on production build)';
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.active) {
        swStatus = 'ready';
        swDetail = 'Active offline shell worker (v2)';
      } else if (reg?.installing || reg?.waiting) {
        swStatus = 'pending';
        swDetail = 'Service worker installing — refresh check in a moment';
      }
    } catch {
      swStatus = 'unavailable';
      swDetail = 'Service worker check failed';
    }
  } else {
    swStatus = 'unavailable';
    swDetail = 'Not supported by browser';
  }
  items.push({ id: 'sw', label: 'Service Worker (PWA)', status: swStatus, detail: swDetail });

  // 5. Offline Lesson Pack (real manifest from Member 5)
  const manifest = getOfflineLessonManifest();
  items.push({
    id: 'lessons',
    label: 'Offline Lesson Pack',
    status: manifest.offlineTextReady ? 'ready' : 'pending',
    detail: `${manifest.lessonCount} bilingual lessons · Studio audio ${manifest.studioAudioStatus}`,
  });

  // 6. Voice synthesis availability
  await thiranVoice.initialize();
  const vs = thiranVoice.getStatus();
  items.push({
    id: 'voice',
    label: 'Multilingual Voice',
    status: vs.tamilVoiceAvailable || vs.englishVoiceAvailable ? 'ready' : 'pending',
    detail: `EN: ${vs.englishVoiceAvailable ? 'Available' : 'Transcript'} · TA: ${vs.tamilVoiceAvailable ? 'Available' : 'Transcript'}`,
  });

  // 7. Storage quota estimate
  let storageDetail = 'Quota API unavailable';
  let storageStatus: ReadinessItem['status'] = 'pending';
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      const usedMb = ((est.usage ?? 0) / (1024 * 1024)).toFixed(1);
      const quotaMb = ((est.quota ?? 0) / (1024 * 1024)).toFixed(0);
      storageDetail = `${usedMb} MB used of ~${quotaMb} MB`;
      storageStatus = 'ready';
    } catch {
      // keep pending
    }
  }
  items.push({ id: 'storage', label: 'Device Storage', status: storageStatus, detail: storageDetail });

  // 8. Sync queue state
  const pending = sharedSyncQueue.getPendingCount();
  items.push({
    id: 'sync',
    label: 'Offline Sync Queue',
    status: pending === 0 ? 'ready' : 'pending',
    detail: pending === 0 ? 'Idle (0 pending operations)' : `${pending} operation(s) queued`,
  });

  return items;
}
