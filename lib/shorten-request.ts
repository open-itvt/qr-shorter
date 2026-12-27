import { Redis } from "@upstash/redis";

export function normalizeUrl(rawValue: unknown): string {
  if (typeof rawValue !== "string" || rawValue.trim().length === 0) {
    throw new Error("URL is required.");
  }

  let parsed: URL;
  try {
    parsed = new URL(rawValue.trim());
  } catch {
    throw new Error("Invalid URL.");
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only http/https URLs are allowed.");
  }

  return parsed.toString();
}

export async function checkRateLimit(clientId: string): Promise<{ allowed: boolean; waitSeconds?: number }> {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return { allowed: true };
  }

  const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });

  const key = `rate-limit:${clientId}`;
  const maxRequests = 5;
  const windowSeconds = 30;

  try {
    const [current, , ttl] = await redis
      .pipeline()
      .incr(key)
      .expire(key, windowSeconds, "NX")
      .ttl(key)
      .exec<[number, number, number]>();

    if (current > maxRequests) {
      return { allowed: false, waitSeconds: ttl > 0 ? ttl : windowSeconds };
    }

    return { allowed: true };
  } catch (error) {
    console.error("Rate limit check failed:", error);
    return { allowed: true };
  }
}
