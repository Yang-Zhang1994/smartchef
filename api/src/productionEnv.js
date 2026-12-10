/**
 * Environment for the production API process (start-production.mjs). Capture stays off unless
 * CAPTURE_ENABLED is set explicitly, whether or not the host sets NODE_ENV=production, and the
 * fault-injection drill switch is never passed through.
 */
export function withProductionDefaults(env) {
  const out = { ...env, CAPTURE_ENABLED: env.CAPTURE_ENABLED || "false" };
  delete out.CAPTURE_FAULT;
  return out;
}
