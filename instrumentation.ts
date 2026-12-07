export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { webLogger } = await import("./lib/logger");

  webLogger.info(
    { event: "application.instrumentation_registered" },
    "Application instrumentation registered",
  );
}
