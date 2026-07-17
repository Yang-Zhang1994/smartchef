import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../api.js";

const MAX_ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 20000;
const RETRY_DELAY_MS = 1500;
const NOTICE_DELAY_MS = 1000;

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export default function ServerWakeupNotice() {
  const [status, setStatus] = useState("checking");
  const [showNotice, setShowNotice] = useState(false);
  const runIdRef = useRef(0);

  const checkServer = useCallback(async () => {
    const runId = runIdRef.current + 1;
    runIdRef.current = runId;
    setStatus("checking");

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        await apiFetch("/api/health", { signal: controller.signal });
        window.clearTimeout(timeout);
        if (runIdRef.current === runId) {
          setStatus("ready");
        }
        return;
      } catch {
        window.clearTimeout(timeout);
        if (attempt < MAX_ATTEMPTS) {
          await wait(RETRY_DELAY_MS);
        }
      }
    }

    if (runIdRef.current === runId) {
      setStatus("error");
      setShowNotice(true);
    }
  }, []);

  useEffect(() => {
    const noticeTimer = window.setTimeout(() => setShowNotice(true), NOTICE_DELAY_MS);
    checkServer();

    return () => {
      window.clearTimeout(noticeTimer);
      runIdRef.current += 1;
    };
  }, [checkServer]);

  if (status === "ready" || !showNotice) {
    return null;
  }

  if (status === "error") {
    return (
      <aside className="server-status server-status--error" role="alert">
        <div>
          <strong>The demo server is taking longer than expected.</strong>
          <span> It uses free-tier hosting and may need another minute to reconnect.</span>
        </div>
        <button type="button" className="btn btn-secondary" onClick={checkServer}>
          Try again
        </button>
      </aside>
    );
  }

  return (
    <aside className="server-status" role="status" aria-live="polite">
      <span className="server-status__indicator" aria-hidden="true" />
      <div>
        <strong>Starting the demo server…</strong>
        <span>
          {" "}
          Free-tier hosting may take up to 60 seconds after inactivity. SmartChef will reconnect
          automatically.
        </span>
      </div>
    </aside>
  );
}
