/**
 * Client analytics: Vercel Analytics when deployed + local aggregate for demos.
 * Events also documented in docs/analytics-summary.json (staging aggregate).
 */

const STORAGE_KEY = "smartchef_analytics_v1";

function readCounts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeCounts(counts) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(counts));
  } catch {
    /* ignore quota */
  }
}

/** @param {string} name @param {Record<string, string|number|boolean>|undefined} props */
export function trackEvent(name, props) {
  const counts = readCounts();
  counts[name] = (counts[name] || 0) + 1;
  writeCounts(counts);

  if (typeof window !== "undefined" && typeof window.va === "function") {
    window.va("event", { name, ...props });
  }

  const base = import.meta.env.VITE_API_BASE_URL || "";
  // Local dev has no API base; the Vite proxy forwards same-origin /api calls.
  if (base || import.meta.env.DEV) {
    fetch(`${base.replace(/\/$/, "")}/api/analytics/event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, props: props || {}, ts: Date.now() }),
      keepalive: true,
    }).catch(() => {});
  }
}

export function getLocalAnalyticsCounts() {
  return readCounts();
}
