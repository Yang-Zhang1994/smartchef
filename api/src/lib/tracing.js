/**
 * Thin OpenTelemetry helpers. Without a registered tracer provider (no
 * OTEL_EXPORTER_OTLP_ENDPOINT), the API returns no-op spans, so these cost nothing.
 */
import { SpanStatusCode, trace } from "@opentelemetry/api";

const tracer = trace.getTracer("smartchef-api");

/**
 * Run `fn(span)` inside an active span named `name`.
 * @template T
 * @param {string} name
 * @param {Record<string, string | number | boolean>} attrs
 * @param {(span: import("@opentelemetry/api").Span) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export function withSpan(name, attrs, fn) {
  return tracer.startActiveSpan(name, { attributes: attrs }, async (span) => {
    try {
      return await fn(span);
    } catch (e) {
      span.recordException(e);
      span.setStatus({ code: SpanStatusCode.ERROR, message: e?.message });
      throw e;
    } finally {
      span.end();
    }
  });
}

/** Trace id of the active span, or null when tracing is off. */
export function currentTraceId() {
  const ctx = trace.getActiveSpan()?.spanContext();
  if (!ctx || /^0+$/.test(ctx.traceId)) return null;
  return ctx.traceId;
}
