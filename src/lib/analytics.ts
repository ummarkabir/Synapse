/**
 * Analytics-ready event helper.
 *
 * Sends custom events to Plausible when it is configured, and always dispatches a
 * `synapse:track` DOM event so any other tool (a tag manager, a consent-gated
 * provider) can subscribe without touching component code.
 */
type Props = Record<string, string | number | boolean>;

declare global {
  interface Window {
    plausible?: (event: string, options?: { props?: Props }) => void;
  }
}

export function track(event: string, props?: Props) {
  if (typeof window === "undefined") return;
  try {
    window.plausible?.(event, props ? { props } : undefined);
    window.dispatchEvent(new CustomEvent("synapse:track", { detail: { event, props } }));
  } catch {
    /* analytics must never break the interface */
  }
}
