/** Runs once when a server instance starts. */
export function register() {
  // The import stays inside this check, so the edge build leaves the storage out.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Not awaited: the first request must not wait for the clean-up.
    import("@/lib/storage")
      .then(({ storage }) => storage.removeStoredUserAgents?.())
      .catch((error) => console.error("Removing stored user agents failed:", error));
  }
}
