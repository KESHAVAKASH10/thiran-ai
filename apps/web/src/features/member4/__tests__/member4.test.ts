import { describe, expect, it, beforeEach } from 'vitest';
import {
  OfflineSyncQueue,
  TransferTokenService,
  assertRoleAssignmentAllowed,
  canAccessResource,
  endAndClearKioskSession,
  getAuditEvents,
  logAuditEvent,
  validateCheckpointCompatibility,
  type AuthActor,
  type SharingGrant,
} from '../coreInfrastructure';

describe('Member 4 — Thiran Identity & Guard Authorization', () => {
  const userA: AuthActor = { id: 'user-a', role: 'learner', serverVerified: true };
  const userB: AuthActor = { id: 'user-b', role: 'learner', serverVerified: true };
  const guest: AuthActor = { id: 'guest-1', role: 'guest', serverVerified: false };
  const coach: AuthActor = { id: 'coach-1', role: 'coach', serverVerified: true };

  it('denies self-promotion to coach or admin roles', () => {
    expect(assertRoleAssignmentAllowed(userA, 'coach').allowed).toBe(false);
    expect(assertRoleAssignmentAllowed(userA, 'institution_admin').allowed).toBe(false);
    expect(assertRoleAssignmentAllowed(userA, 'platform_admin').allowed).toBe(false);
    expect(assertRoleAssignmentAllowed(userA, 'learner').allowed).toBe(true);
  });

  it('enforces owner-only access and denies User A reading/updating User B', () => {
    expect(canAccessResource({ actor: userA, ownerId: 'user-a', resourceId: 'res-1', action: 'read-summary' }).allowed).toBe(true);
    expect(canAccessResource({ actor: userB, ownerId: 'user-b', resourceId: 'res-2', action: 'read-summary' }).allowed).toBe(true);
    expect(canAccessResource({ actor: userA, ownerId: 'user-b', resourceId: 'res-2', action: 'read-summary' }).allowed).toBe(false);
    expect(canAccessResource({ actor: userA, ownerId: 'user-b', resourceId: 'res-2', action: 'update' }).allowed).toBe(false);
    expect(canAccessResource({ actor: guest, ownerId: 'user-a', resourceId: 'res-1', action: 'read-summary' }).allowed).toBe(false);
  });

  it('enforces active, unrevoked, unexpired coach sharing grants', () => {
    const now = Date.parse('2026-12-20T00:00:00Z');
    const activeGrant: SharingGrant = {
      id: 'g-1',
      ownerId: 'user-a',
      recipientId: 'coach-1',
      resourceId: 'res-1',
      resourceType: 'movement-evidence',
      permissions: ['read-summary', 'read-evidence'],
      createdAt: '2026-12-19T00:00:00Z',
      expiresAt: '2026-12-22T00:00:00Z',
    };

    // Allowed while active
    expect(
      canAccessResource({ actor: coach, ownerId: 'user-a', resourceId: 'res-1', action: 'read-evidence', grants: [activeGrant], nowMs: now }).allowed
    ).toBe(true);

    // Denied for unrelated resource
    expect(
      canAccessResource({ actor: coach, ownerId: 'user-a', resourceId: 'res-99', action: 'read-evidence', grants: [activeGrant], nowMs: now }).allowed
    ).toBe(false);

    // Denied when expired
    expect(
      canAccessResource({
        actor: coach,
        ownerId: 'user-a',
        resourceId: 'res-1',
        action: 'read-evidence',
        grants: [{ ...activeGrant, expiresAt: '2026-12-19T12:00:00Z' }],
        nowMs: now,
      }).allowed
    ).toBe(false);

    // Denied when revoked
    expect(
      canAccessResource({
        actor: coach,
        ownerId: 'user-a',
        resourceId: 'res-1',
        action: 'read-evidence',
        grants: [{ ...activeGrant, revokedAt: '2026-12-19T23:00:00Z' }],
        nowMs: now,
      }).allowed
    ).toBe(false);

    // Coach cannot modify original assessment even with read grant
    expect(
      canAccessResource({ actor: coach, ownerId: 'user-a', resourceId: 'res-1', action: 'update', grants: [activeGrant], nowMs: now }).allowed
    ).toBe(false);
  });
});

describe('Member 4 — Continuity, Sync, QR Bridge, Kiosk & Audit', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('validates checkpoint protocol compatibility', () => {
    const valid = {
      schemaVersion: 1,
      sessionId: 'sess-1',
      ownerScope: 'user-a',
      protocolId: 'proto_squat_depth',
      protocolVersion: '1.2.0-experimental',
      status: 'interrupted',
      completedEventIds: ['sq-1'],
      elapsedMs: 12000,
      lastCheckpointAt: Date.now(),
      engineState: { validCount: 1 },
      pendingSync: false,
    };
    expect(validateCheckpointCompatibility(valid, 'proto_squat_depth', '1.2.0-experimental').compatible).toBe(true);
    expect(validateCheckpointCompatibility(valid, 'proto_squat_depth', '2.0.0').compatible).toBe(false);
  });

  it('deduplicates sync operations, isolates accounts, and refuses recreating deleted records', () => {
    const q = new OfflineSyncQueue();
    expect(
      q.enqueue({ id: 'op1', idempotencyKey: 'k1', ownerId: 'user-a', entityType: 'lesson-progress', entityId: 'L001', operation: 'create', payload: {}, createdAt: 1 }).accepted
    ).toBe(true);
    expect(
      q.enqueue({ id: 'op2', idempotencyKey: 'k1', ownerId: 'user-a', entityType: 'lesson-progress', entityId: 'L001', operation: 'create', payload: {}, createdAt: 2 }).accepted
    ).toBe(false);

    // User B cannot sync User A's queue
    expect(q.processForActor('user-b').applied).toBe(0);
    // User A succeeds once
    expect(q.processForActor('user-a').applied).toBe(1);

    // Deleted entity cannot be recreated by stale offline op
    q.markServerDeleted('L002');
    q.enqueue({ id: 'op3', idempotencyKey: 'k2', ownerId: 'user-a', entityType: 'lesson-progress', entityId: 'L002', operation: 'update', payload: {}, createdAt: 3 });
    expect(q.processForActor('user-a').skippedDeleted).toBe(1);

    // Outdated revision produces controlled conflict
    q.setServerRevision('L003', 3);
    q.enqueue({ id: 'op4', idempotencyKey: 'k3', ownerId: 'user-a', entityType: 'lesson-progress', entityId: 'L003', operation: 'update', baseRevision: 1, payload: {}, createdAt: 4 });
    expect(q.processForActor('user-a').conflicts).toBe(1);
  });

  it('issues single-use, short-lived hashed QR transfer tokens and blocks double/expired/invalid redemption', async () => {
    const bridge = new TransferTokenService();
    const { rawToken, expiresAtMs } = await bridge.issue('user-a', 'res-1', 60_000, 1000);

    expect((await bridge.redeem('bad-token', 2000)).reason).toBe('INVALID_TOKEN');
    expect((await bridge.redeem(rawToken, expiresAtMs + 1)).reason).toBe('TOKEN_EXPIRED');

    const first = await bridge.redeem(rawToken, 2000);
    expect(first.ok).toBe(true);
    expect(first.resourceId).toBe('res-1');

    const second = await bridge.redeem(rawToken, 3000);
    expect(second.ok).toBe(false);
    expect(second.reason).toBe('TOKEN_ALREADY_REDEEMED');
  });

  it('wipes private state on Kiosk End & Clear Session and redacts secrets in audit logs', () => {
    window.localStorage.setItem('thiran.auth.profile.v1', '{"name":"Private"}');
    window.localStorage.setItem('thiran.member5.learning.v1', '{"completedLessonIds":["L001"]}');

    let stopped = false;
    const mockStream = {
      getTracks: () => [{ stop: () => { stopped = true; } }],
    } as unknown as MediaStream;

    endAndClearKioskSession(mockStream);
    expect(stopped).toBe(true);
    expect(window.localStorage.getItem('thiran.auth.profile.v1')).toBeNull();
    expect(window.localStorage.getItem('thiran.member5.learning.v1')).toBeNull();

    logAuditEvent('user_token_check', 'res-1', 'ok');
    expect(getAuditEvents()[0].action).not.toContain('token');
  });
});
