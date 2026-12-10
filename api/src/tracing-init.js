/**
 * OpenTelemetry bootstrap, loaded with `node --import ./src/tracing-init.js`.
 * Does nothing unless OTEL_EXPORTER_OTLP_ENDPOINT is set (e.g. http://localhost:4318 for local Jaeger).
 */
import "dotenv/config";

if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
  const { NodeSDK } = await import("@opentelemetry/sdk-node");
  const { OTLPTraceExporter } = await import("@opentelemetry/exporter-trace-otlp-http");
  const { HttpInstrumentation } = await import("@opentelemetry/instrumentation-http");
  const { ExpressInstrumentation } = await import("@opentelemetry/instrumentation-express");

  const sdk = new NodeSDK({
    serviceName: process.env.OTEL_SERVICE_NAME || "smartchef-api",
    traceExporter: new OTLPTraceExporter(),
    instrumentations: [new HttpInstrumentation(), new ExpressInstrumentation()],
  });
  sdk.start();
  console.log(`OpenTelemetry tracing on → ${process.env.OTEL_EXPORTER_OTLP_ENDPOINT}`);

  const shutdown = () => sdk.shutdown().finally(() => process.exit(0));
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
