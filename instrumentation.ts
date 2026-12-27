/** Runs once when a server instance starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  try {
    const { storage } = await import("@/lib/storage");
    await storage.removeStoredUserAgents?.();
  } catch (error) {
    console.error("Removing stored user agents failed:", error);
  }
}
