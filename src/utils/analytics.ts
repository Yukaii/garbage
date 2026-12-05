export type AnalyticsParamValue = string | number | boolean;
export type AnalyticsParams = Record<string, AnalyticsParamValue | undefined>;

type GtagFn = (
  command: 'js' | 'config' | 'event',
  targetOrEvent: Date | string,
  params?: Record<string, AnalyticsParamValue>,
) => void;

declare global {
  interface Window {
    gtag?: GtagFn;
    dataLayer?: unknown[];
  }
}

function cleanParams(params?: AnalyticsParams): Record<string, AnalyticsParamValue> | undefined {
  if (!params) return undefined;
  const cleaned: Record<string, AnalyticsParamValue> = {};
  let hasEntries = false;
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      cleaned[key] = value;
      hasEntries = true;
    }
  }
  return hasEntries ? cleaned : undefined;
}

// gtag.js processes queued dataLayer entries in `Arguments` form (matching its snippet's
// `function gtag(){dataLayer.push(arguments)}`), not plain arrays.
function toGtagArguments(..._args: unknown[]): IArguments {
  // biome-ignore lint/complexity/noArguments: gtag.js expects Arguments objects on window.dataLayer
  return arguments;
}

/**
 * Send a GA4 custom event.
 * - No-op when GA isn't initialized (`window.gtag` and `window.dataLayer` are absent).
 * - Tolerates `gtag/js` loading asynchronously by invoking the inline `window.gtag` stub
 *   or queuing an `Arguments` command onto an existing `window.dataLayer`.
 */
export function track(name: string, params?: AnalyticsParams): void {
  if (typeof window === 'undefined') return;
  const cleaned = cleanParams(params);
  try {
    if (typeof window.gtag === 'function') {
      if (cleaned) window.gtag('event', name, cleaned);
      else window.gtag('event', name);
      return;
    }
    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push(
        cleaned ? toGtagArguments('event', name, cleaned) : toGtagArguments('event', name),
      );
    }
  } catch {
    // Never let analytics failures interfere with user interactions
  }
}

export interface SearchTracker {
  /** Record an input edit; fires once typing settles (skipped while IME-composing). */
  onChange: (rawTerm: string, isComposing?: boolean) => void;
  /** Flush immediately when the user explicitly commits (Enter / blur). */
  commit: (rawTerm: string) => void;
  /** Cancel any pending debounced event (e.g., on unmount). */
  cancel: () => void;
}

const MAX_SEARCH_TERM_LENGTH = 100;

/**
 * Tracks committed searches without firing on every keystroke, IME composition, or URL rewrite.
 */
export function createSearchTracker(
  send: (searchTerm: string) => void = searchTerm => track('search', { search_term: searchTerm }),
  { initialTerm = '', delayMs = 1000 }: { initialTerm?: string; delayMs?: number } = {},
): SearchTracker {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastTracked = initialTerm.trim().slice(0, MAX_SEARCH_TERM_LENGTH);

  const cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const commit = (rawTerm: string) => {
    cancel();
    const term = rawTerm.trim().slice(0, MAX_SEARCH_TERM_LENGTH);
    if (!term) {
      lastTracked = '';
      return;
    }
    if (term === lastTracked) return;
    lastTracked = term;
    send(term);
  };

  const onChange = (rawTerm: string, isComposing = false) => {
    cancel();
    const term = rawTerm.trim().slice(0, MAX_SEARCH_TERM_LENGTH);
    if (!term) {
      lastTracked = '';
      return;
    }
    if (isComposing || term === lastTracked) return;
    timer = setTimeout(() => {
      timer = null;
      commit(term);
    }, delayMs);
  };

  return { onChange, commit, cancel };
}
