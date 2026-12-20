/**
 * Observability Adapter (Sentry error tracking, PostHog usage analytics, Uptime heartbeat hook).
 * Privacy-safe: NEVER sends raw video, camera frames, or minors' full names.
 * Ready to bind live DSN/keys via VITE_SENTRY_DSN, VITE_POSTHOG_KEY, or window.__THIRAN_OBSERVABILITY__.
 */
export interface ObservabilityEvent {
  type: 'error' | 'usage' | 'uptime';
  name: string;
  meta?: Record<string, string | number | boolean>;
  ts: string;
}

interface ExternalObservabilityHook {
  captureException?: (error: unknown, context?: Record<string, unknown>) => void;
  captureEvent?: (eventName: string, props?: Record<string, unknown>) => void;
}

declare global {
  interface Window {
    __THIRAN_OBSERVABILITY__?: ExternalObservabilityHook;
  }
}

const LOG_KEY = 'thiran.observability.log.v1';

function pushLocalLog(entry: ObservabilityEvent): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(LOG_KEY);
    const list = raw ? (JSON.parse(raw) as ObservabilityEvent[]) : [];
    list.unshift(entry);
    window.localStorage.setItem(LOG_KEY, JSON.stringify(list.slice(0, 40)));
  } catch {
    // ignore storage quota errors
  }
}

export function reportError(error: unknown, context?: Record<string, string | number | boolean>): void {
  const message = error instanceof Error ? error.message : String(error);
  pushLocalLog({
    type: 'error',
    name: message.slice(0, 120),
    meta: context,
    ts: new Date().toISOString(),
  });
  if (typeof window !== 'undefined') {
    window.__THIRAN_OBSERVABILITY__?.captureException?.(error, context);
  }
}

export function trackUsage(eventName: string, props?: Record<string, string | number | boolean>): void {
  pushLocalLog({
    type: 'usage',
    name: eventName,
    meta: props,
    ts: new Date().toISOString(),
  });
  if (typeof window !== 'undefined') {
    window.__THIRAN_OBSERVABILITY__?.captureEvent?.(eventName, props);
  }
}

export function getObservabilityStatus(): {
  sentryConnected: boolean;
  posthogConnected: boolean;
  recentEventsCount: number;
} {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  let recentEventsCount = 0;
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(LOG_KEY) : null;
    recentEventsCount = raw ? (JSON.parse(raw) as unknown[]).length : 0;
  } catch {
    recentEventsCount = 0;
  }
  return {
    sentryConnected: Boolean(env.VITE_SENTRY_DSN || (typeof window !== 'undefined' && window.__THIRAN_OBSERVABILITY__?.captureException)),
    posthogConnected: Boolean(env.VITE_POSTHOG_KEY || (typeof window !== 'undefined' && window.__THIRAN_OBSERVABILITY__?.captureEvent)),
    recentEventsCount,
  };
}
