import { Redis } from "@upstash/redis";
import Database from "better-sqlite3";
import { customAlphabet } from "nanoid";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { API_CODE_PREFIX, MAX_API_CODE_LENGTH } from "@/lib/api-code";
import { BROWSERS, type Browser, type BrowserCounts } from "@/lib/browsers";
import { isReservedCode, isValidCode } from "@/lib/custom-code";
import { DEVICES, type Device, type DeviceCounts } from "@/lib/devices";
import { toCounts } from "@/lib/visit-counts";

type LinkRecord = {
  code: string;
  publicId: string;
  url: string;
  createdAt: string;
  lastAccessedAt: string | null;
  totalClicks: number;
  qrScans: number;
  expiresAt: string | null;
  message: string | null;
};

type LinkEvent = {
  type: "redirect" | "qr_scan";
  createdAt: string;
  referer?: string | null;
};

/**
 * A visit to record. The device and the browser only raise separate counters:
 * they are not stored with the event or with each other.
 */
type Visit = Omit<LinkEvent, "createdAt"> & {
  ip: string | null;
  device: Device | null;
  browser: Browser | null;
};

type LinkStats = LinkRecord & {
  recentEvents: LinkEvent[];
  devices: DeviceCounts;
  browsers: BrowserCounts;
};

type CreateShortLinkOptions = {
  code?: string | null;
  /** Makes a separate link under /a/ with a random code of at least this length. */
  apiCodeLength?: number;
  expiresAt?: string | null;
  message?: string | null;
};

interface StorageEngine {
  createShortLink(url: string, options?: CreateShortLinkOptions): Promise<LinkRecord>;
  getByCode(code: string): Promise<LinkRecord | null>;
  getByPublicId(publicId: string): Promise<LinkRecord | null>;
  recordRedirect(code: string, event: Visit): Promise<void>;
  getStats(code: string): Promise<LinkStats | null>;
  getStatsByPublicId(publicId: string): Promise<LinkStats | null>;
  /** Opens the connection to a remote database ahead of the first real request. */
  warmUp?(): Promise<void>;
  cleanupExpiredLinks?(): Promise<number>;
  removeStoredUserAgents?(): Promise<void>;
}

const createCode = customAlphabet(
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
  7,
);

const ATTEMPTS_PER_LENGTH = 5;

/** Codes to try in turn. API codes get longer when the ones of a given length are taken. */
function* getCandidateCodes(customCode: string | null, apiCodeLength?: number): Generator<string> {
  if (customCode) {
    yield customCode;
    return;
  }

  if (apiCodeLength === undefined) {
    for (let attempt = 0; attempt < 8; attempt++) yield createCode();
    return;
  }

  for (let length = apiCodeLength; length <= MAX_API_CODE_LENGTH; length++) {
    for (let attempt = 0; attempt < ATTEMPTS_PER_LENGTH; attempt++) yield API_CODE_PREFIX + createCode(length);
  }
}

function normalizeRow(row: {
  code: string;
  public_id: string;
  url: string;
  created_at: string;
  last_accessed_at: string | null;
  total_clicks: number;
  qr_scans: number;
  expires_at: string | null;
  message: string | null;
}): LinkRecord {
  return {
    code: row.code,
    publicId: row.public_id,
    url: row.url,
    createdAt: row.created_at,
    lastAccessedAt: row.last_accessed_at,
    totalClicks: Number(row.total_clicks ?? 0),
    qrScans: Number(row.qr_scans ?? 0),
    expiresAt: row.expires_at,
    message: row.message,
  };
}

function normalizeCustomCode(value: string | null | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }

  if (!isValidCode(trimmed)) {
    throw new Error(
      "Custom code must be 5-30 characters and can only include letters, numbers, dashes, or underscores.",
    );
  }

  if (isReservedCode(trimmed)) {
    throw new Error("This custom code is reserved.");
  }

  return trimmed;
}

function normalizeExpiresAt(value: string | null | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Invalid expiration date.");
  }

  return parsed.toISOString();
}

export function isLinkExpired(link: { expiresAt: string | null }, now = Date.now()): boolean {
  if (!link.expiresAt) {
    return false;
  }

  const expiresAt = new Date(link.expiresAt).getTime();
  return Number.isFinite(expiresAt) && expiresAt <= now;
}

class SqliteStorage implements StorageEngine {
  private db: Database.Database;

  constructor() {
    const sqlitePath =
      process.env.SQLITE_PATH ??
      (process.env.VERCEL
        ? "/tmp/qr-shorter.db"
        : path.join(process.cwd(), "data", "qr-shorter.db"));
    fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });
    this.db = new Database(sqlitePath);
    this.db.pragma("journal_mode = WAL");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS links (
        code TEXT PRIMARY KEY,
        public_id TEXT UNIQUE,
        url TEXT NOT NULL,
        created_at TEXT NOT NULL,
        last_accessed_at TEXT,
        total_clicks INTEGER NOT NULL DEFAULT 0,
        qr_scans INTEGER NOT NULL DEFAULT 0,
        expires_at TEXT,
        message TEXT
      );

      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL,
        type TEXT NOT NULL,
        created_at TEXT NOT NULL,
        ip TEXT,
        user_agent TEXT, -- no longer written
        referer TEXT,
        FOREIGN KEY(code) REFERENCES links(code)
      );

      CREATE TABLE IF NOT EXISTS link_devices (
        code TEXT NOT NULL,
        device TEXT NOT NULL,
        visits INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (code, device),
        FOREIGN KEY(code) REFERENCES links(code) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS link_browsers (
        code TEXT NOT NULL,
        browser TEXT NOT NULL,
        visits INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (code, browser),
        FOREIGN KEY(code) REFERENCES links(code) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_events_code_created ON events (code, created_at DESC);

      CREATE TABLE IF NOT EXISTS link_public_ids (
        public_id TEXT PRIMARY KEY,
        code TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY(code) REFERENCES links(code)
      );

      CREATE INDEX IF NOT EXISTS idx_link_public_ids_code ON link_public_ids (code);
      CREATE INDEX IF NOT EXISTS idx_link_public_ids_created ON link_public_ids (created_at DESC);
    `);

    const columns = this.db
      .prepare("PRAGMA table_info(links)")
      .all() as { name: string }[];
    const hasPublicId = columns.some((column) => column.name === "public_id");
    if (!hasPublicId) {
      this.db.exec("ALTER TABLE links ADD COLUMN public_id TEXT");
    }

    const hasExpiresAt = columns.some((column) => column.name === "expires_at");
    if (!hasExpiresAt) {
      this.db.exec("ALTER TABLE links ADD COLUMN expires_at TEXT");
    }

    const hasMessage = columns.some((column) => column.name === "message");
    if (!hasMessage) {
      this.db.exec("ALTER TABLE links ADD COLUMN message TEXT");
    }

    this.db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_links_public_id ON links (public_id)");
    this.db.exec("CREATE INDEX IF NOT EXISTS idx_links_url ON links (url)");

    const linksMissingPublicId = this.db
      .prepare("SELECT code FROM links WHERE public_id IS NULL OR public_id = ''")
      .all() as { code: string }[];
    if (linksMissingPublicId.length > 0) {
      const updatePublicId = this.db.prepare("UPDATE links SET public_id = ? WHERE code = ?");
      const tx = this.db.transaction((rows: { code: string }[]) => {
        for (const row of rows) {
          updatePublicId.run(randomUUID(), row.code);
        }
      });
      tx(linksMissingPublicId);
    }

    this.db.exec(`
      INSERT OR IGNORE INTO link_public_ids (public_id, code, created_at)
      SELECT public_id, code, created_at
      FROM links
      WHERE public_id IS NOT NULL AND public_id != ''
    `);
  }

  async createShortLink(url: string, options: CreateShortLinkOptions = {}): Promise<LinkRecord> {
    const now = new Date().toISOString();
    const publicId = randomUUID();
    const customCode = normalizeCustomCode(options.code);
    const expiresAt = normalizeExpiresAt(options.expiresAt);
    const wantsDedicatedLink =
      customCode !== null ||
      options.apiCodeLength !== undefined ||
      expiresAt !== null ||
      (options.message != null && options.message.length > 0);

    const existing = this.db
      .prepare(
        `SELECT code, public_id, url, created_at, last_accessed_at, total_clicks, qr_scans, expires_at, message FROM links WHERE url = ? AND code NOT LIKE '${API_CODE_PREFIX}%' AND (expires_at IS NULL OR expires_at > ?) ORDER BY created_at ASC LIMIT 1`,
      )
      .get(url, now) as
      | {
          code: string;
          public_id: string;
          url: string;
          created_at: string;
          last_accessed_at: string | null;
          total_clicks: number;
          qr_scans: number;
          expires_at: string | null;
          message: string | null;
        }
      | undefined;

    let row = !wantsDedicatedLink ? existing : undefined;
    if (!row) {
      if (customCode) {
        const codeExists = this.db.prepare("SELECT code FROM links WHERE code = ?").get(customCode) as { code: string } | undefined;
        if (codeExists) {
          throw new Error("This custom code is already in use.");
        }
      }

      for (const code of getCandidateCodes(customCode, options.apiCodeLength)) {
        const canonicalPublicId = randomUUID();
        try {
this.db
            .prepare(
              "INSERT INTO links (code, public_id, url, created_at, total_clicks, qr_scans, expires_at, message) VALUES (?, ?, ?, ?, 0, 0, ?, ?)",
            )
            .run(code, canonicalPublicId, url, now, expiresAt, options.message ?? null);
          row = this.db
            .prepare(
              "SELECT code, public_id, url, created_at, last_accessed_at, total_clicks, qr_scans, expires_at, message FROM links WHERE code = ?",
            )
            .get(code) as {
              code: string;
              public_id: string;
              url: string;
              created_at: string;
              last_accessed_at: string | null;
              total_clicks: number;
              qr_scans: number;
              expires_at: string | null;
              message: string | null;
            };
          break;
        } catch {
          if (customCode) {
            throw new Error("This custom code is already in use.");
          }
          continue;
        }
      }
    }

    if (!row) {
      throw new Error("Unable to generate unique short code.");
    }

    this.db
      .prepare("INSERT INTO link_public_ids (public_id, code, created_at) VALUES (?, ?, ?)")
      .run(publicId, row.code, now);

    const normalized = normalizeRow(row);
    return {
      ...normalized,
      publicId,
      createdAt: now,
      expiresAt: normalized.expiresAt,
    };
  }

  async getByCode(code: string): Promise<LinkRecord | null> {
    const row = this.db
      .prepare(
        "SELECT code, public_id, url, created_at, last_accessed_at, total_clicks, qr_scans, expires_at, message FROM links WHERE code = ?",
      )
      .get(code) as
      | {
          code: string;
          public_id: string;
          url: string;
          created_at: string;
          last_accessed_at: string | null;
          total_clicks: number;
          qr_scans: number;
          expires_at: string | null;
          message: string | null;
        }
      | undefined;
    if (!row) {
      return null;
    }
    return normalizeRow(row);
  }

  async getByPublicId(publicId: string): Promise<LinkRecord | null> {
    const mapping = this.db
      .prepare("SELECT code, created_at FROM link_public_ids WHERE public_id = ?")
      .get(publicId) as { code: string; created_at: string } | undefined;
    if (mapping) {
      const link = await this.getByCode(mapping.code);
      if (!link) {
        return null;
      }
      return {
        ...link,
        publicId,
        createdAt: mapping.created_at,
      };
    }

    const row = this.db
      .prepare(
        "SELECT code, public_id, url, created_at, last_accessed_at, total_clicks, qr_scans, expires_at, message FROM links WHERE public_id = ?",
      )
      .get(publicId) as
      | {
          code: string;
          public_id: string;
          url: string;
          created_at: string;
          last_accessed_at: string | null;
          total_clicks: number;
          qr_scans: number;
          expires_at: string | null;
          message: string | null;
        }
      | undefined;
    if (!row) {
      return null;
    }
    return normalizeRow(row);
  }

  async recordRedirect(code: string, event: Visit): Promise<void> {
    const now = new Date().toISOString();
    const isQr = event.type === "qr_scan";
    this.db
      .prepare(
        "UPDATE links SET total_clicks = total_clicks + 1, qr_scans = qr_scans + ?, last_accessed_at = ? WHERE code = ?",
      )
      .run(isQr ? 1 : 0, now, code);
    this.db
      .prepare(
        "INSERT INTO events (code, type, created_at, ip, referer) VALUES (?, ?, ?, ?, ?)",
      )
      .run(code, event.type, now, event.ip ?? null, event.referer ?? null);
    if (event.device) {
      this.db
        .prepare(
          "INSERT INTO link_devices (code, device, visits) VALUES (?, ?, 1) ON CONFLICT (code, device) DO UPDATE SET visits = visits + 1",
        )
        .run(code, event.device);
    }
    if (event.browser) {
      this.db
        .prepare(
          "INSERT INTO link_browsers (code, browser, visits) VALUES (?, ?, 1) ON CONFLICT (code, browser) DO UPDATE SET visits = visits + 1",
        )
        .run(code, event.browser);
    }
  }

  async getStats(code: string): Promise<LinkStats | null> {
    const link = await this.getByCode(code);
    if (!link) {
      return null;
    }

    const recentEvents = this.db
      .prepare(
        "SELECT type, created_at, referer FROM events WHERE code = ? ORDER BY created_at DESC LIMIT 20",
      )
      .all(code) as {
      type: "redirect" | "qr_scan";
      created_at: string;
      referer: string | null;
    }[];
    const deviceRows = this.db
      .prepare("SELECT device, visits FROM link_devices WHERE code = ?")
      .all(code) as { device: string; visits: number }[];
    const browserRows = this.db
      .prepare("SELECT browser, visits FROM link_browsers WHERE code = ?")
      .all(code) as { browser: string; visits: number }[];

    return {
      ...link,
      devices: toCounts(DEVICES, Object.fromEntries(deviceRows.map((row) => [row.device, row.visits]))),
      browsers: toCounts(BROWSERS, Object.fromEntries(browserRows.map((row) => [row.browser, row.visits]))),
      recentEvents: recentEvents.map((evt) => ({
        type: evt.type,
        createdAt: evt.created_at,
        referer: evt.referer,
      })),
    };
  }

  async getStatsByPublicId(publicId: string): Promise<LinkStats | null> {
    const link = await this.getByPublicId(publicId);
    if (!link) {
      return null;
    }
    const stats = await this.getStats(link.code);
    if (!stats) {
      return null;
    }
    return {
      ...stats,
      publicId,
      createdAt: link.createdAt,
    };
  }

  async cleanupExpiredLinks(): Promise<number> {
    const now = new Date().toISOString();
    const result = this.db
      .prepare("DELETE FROM links WHERE expires_at IS NOT NULL AND expires_at <= ?")
      .run(now);
    return (result.changes as number) || 0;
  }
}

class RedisStorage implements StorageEngine {
  protected redis: Redis;

  constructor() {
    this.redis = Redis.fromEnv();
  }

  async warmUp(): Promise<void> {
    await this.redis.ping();
  }

  protected linkKey(code: string): string {
    return `qr:link:${code}`;
  }

  protected eventsKey(code: string): string {
    return `qr:events:${code}`;
  }

  protected deviceField(device: Device): string {
    return `device:${device}`;
  }

  protected browserField(browser: Browser): string {
    return `browser:${browser}`;
  }

  protected publicIdKey(publicId: string): string {
    return `qr:public:${publicId}`;
  }

  protected publicMetaKey(publicId: string): string {
    return `qr:public-meta:${publicId}`;
  }

  protected urlKey(url: string): string {
    const encoded = Buffer.from(url).toString("base64url");
    return `qr:url:${encoded}`;
  }

  protected historyKey(): string {
    return "qr:history";
  }

  async createShortLink(url: string, options: CreateShortLinkOptions = {}): Promise<LinkRecord> {
    const now = new Date().toISOString();
    const publicId = randomUUID();
    const customCode = normalizeCustomCode(options.code);
    const expiresAt = normalizeExpiresAt(options.expiresAt);
    const message = options.message;
    const wantsDedicatedLink =
      customCode !== null ||
      options.apiCodeLength !== undefined ||
      expiresAt !== null ||
      (message != null && message.length > 0);

    // Every call is a separate trip to the database, so writes are sent together.
    const saveAddress = (transaction: ReturnType<Redis["multi"]>, code: string) =>
      transaction
        .set(this.publicIdKey(publicId), code)
        .set(this.publicMetaKey(publicId), now)
        .lpush(this.historyKey(), publicId)
        .ltrim(this.historyKey(), 0, 499);

    if (!wantsDedicatedLink) {
      const existingCode = await this.redis.get<string>(this.urlKey(url));
      const existingLink = existingCode ? await this.getByCode(existingCode) : null;
      if (existingLink && !isLinkExpired(existingLink)) {
        await saveAddress(this.redis.multi(), existingLink.code).exec();
        return { ...existingLink, publicId, createdAt: now };
      }
    }

    for (const code of getCandidateCodes(customCode, options.apiCodeLength)) {
      const key = this.linkKey(code);
      // Claims the code in one step, so two requests cannot get the same one.
      const isClaimed = await this.redis.hsetnx(key, "code", code);
      if (!isClaimed) {
        if (customCode) {
          throw new Error("This custom code is already in use.");
        }
        continue;
      }

      const canonicalPublicId = randomUUID();
      const transaction = saveAddress(this.redis.multi(), code)
        .hset(key, {
          publicId: canonicalPublicId,
          url,
          createdAt: now,
          lastAccessedAt: "",
          totalClicks: "0",
          qrScans: "0",
          expiresAt: expiresAt ?? "",
          message: message ?? "",
        })
        .set(this.publicIdKey(canonicalPublicId), code);
      if (!wantsDedicatedLink) {
        transaction.set(this.urlKey(url), code);
      }
      await transaction.exec();

      return {
        code,
        publicId,
        url,
        createdAt: now,
        lastAccessedAt: null,
        totalClicks: 0,
        qrScans: 0,
        expiresAt,
        message: message || null,
      };
    }

    throw new Error("Unable to generate unique short code.");
  }

  async getByCode(code: string): Promise<LinkRecord | null> {
    const row = await this.redis.hgetall<Record<string, string>>(this.linkKey(code));
    if (!row || !row.url) {
      return null;
    }

    const publicId = row.publicId || randomUUID();
    if (!row.publicId) {
      await this.redis.multi().hset(this.linkKey(code), { publicId }).set(this.publicIdKey(publicId), code).exec();
    }

    return {
      code,
      publicId,
      url: row.url,
      createdAt: row.createdAt,
      lastAccessedAt: row.lastAccessedAt || null,
      totalClicks: Number(row.totalClicks ?? 0),
      qrScans: Number(row.qrScans ?? 0),
      expiresAt: row.expiresAt || null,
      message: row.message || null,
    };
  }

  async getByPublicId(publicId: string): Promise<LinkRecord | null> {
    const code = await this.redis.get<string>(this.publicIdKey(publicId));
    if (!code) {
      return null;
    }
    const link = await this.getByCode(code);
    if (!link) {
      return null;
    }
    const createdAt = await this.redis.get<string>(this.publicMetaKey(publicId));
    return {
      ...link,
      publicId,
      createdAt: createdAt ?? link.createdAt,
      expiresAt: link.expiresAt,
    };
  }

  async recordRedirect(code: string, event: Visit): Promise<void> {
    const now = new Date().toISOString();
    const linkKey = this.linkKey(code);
    const eventsKey = this.eventsKey(code);
    const payload = JSON.stringify({
      type: event.type,
      createdAt: now,
      ip: event.ip ?? null,
      referer: event.referer ?? null,
    });

    const transaction = this.redis
      .multi()
      .hincrby(linkKey, "totalClicks", 1)
      .hset(linkKey, { lastAccessedAt: now })
      .lpush(eventsKey, payload)
      .ltrim(eventsKey, 0, 19);
    if (event.type === "qr_scan") transaction.hincrby(linkKey, "qrScans", 1);
    if (event.device) transaction.hincrby(linkKey, this.deviceField(event.device), 1);
    if (event.browser) transaction.hincrby(linkKey, this.browserField(event.browser), 1);
    await transaction.exec();
  }

  async getStats(code: string): Promise<LinkStats | null> {
    const link = await this.getByCode(code);
    if (!link) {
      return null;
    }
    const rawEvents = await this.redis.lrange<string>(this.eventsKey(code), 0, 19);
    const counters = await this.redis.hmget<Record<string, unknown>>(
      this.linkKey(code),
      ...DEVICES.map((device) => this.deviceField(device)),
      ...BROWSERS.map((browser) => this.browserField(browser)),
    );
    return {
      ...link,
      devices: toCounts(
        DEVICES,
        Object.fromEntries(DEVICES.map((device) => [device, counters?.[this.deviceField(device)]])),
      ),
      browsers: toCounts(
        BROWSERS,
        Object.fromEntries(BROWSERS.map((browser) => [browser, counters?.[this.browserField(browser)]])),
      ),
      recentEvents: rawEvents
        .map((item) => {
          try {
            // Events also hold an IP address, which must not leave the storage.
            const { type, createdAt, referer } = JSON.parse(item) as LinkEvent;
            return { type, createdAt, referer };
          } catch {
            return null;
          }
        })
        .filter((item) => item !== null),
    };
  }

  async getStatsByPublicId(publicId: string): Promise<LinkStats | null> {
    const link = await this.getByPublicId(publicId);
    if (!link) {
      return null;
    }
    const stats = await this.getStats(link.code);
    if (!stats) {
      return null;
    }
    return {
      ...stats,
      publicId,
      createdAt: link.createdAt,
    };
  }
}

class RedisStorageWithCleanup extends RedisStorage {
  /** One-off migration: older events hold the full user agent of the visitor. */
  async removeStoredUserAgents(): Promise<void> {
    const doneKey = "qr:migrations:remove-user-agents";
    if (await this.redis.exists(doneKey)) return;

    // Runs inside Redis, so a visit recorded at the same time cannot shift the list.
    const script = `
      local changed = 0
      for _, key in ipairs(KEYS) do
        for index, item in ipairs(redis.call("LRANGE", key, 0, -1)) do
          local ok, event = pcall(cjson.decode, item)
          if ok and type(event) == "table" and event.userAgent ~= nil then
            event.userAgent = nil
            redis.call("LSET", key, index - 1, cjson.encode(event))
            changed = changed + 1
          end
        end
      end
      return changed
    `;

    let cursor = "0";
    let changed = 0;
    do {
      const [next, keys] = await this.redis.scan(cursor, { match: this.eventsKey("*"), count: 200 });
      cursor = String(next);
      if (keys.length > 0) changed += Number(await this.redis.eval(script, keys, []));
    } while (cursor !== "0");

    await this.redis.set(doneKey, new Date().toISOString());
    console.log(`Removed user agents from ${changed} stored events.`);
  }

  async cleanupExpiredLinks(): Promise<number> {
    const history = await this.redis.lrange<string>(this.historyKey(), 0, 499);
    let deleted = 0;

    for (const publicId of history) {
      const link = await this.getByPublicId(publicId);
      if (link && isLinkExpired(link)) {
        await this.redis.del(
          this.linkKey(link.code),
          this.eventsKey(link.code),
          this.publicIdKey(publicId),
          this.publicMetaKey(publicId),
        );
        deleted++;
      }
    }

    return deleted;
  }
}

let cleanupCounter = 0;

async function cleanupExpiredLinksLazy(): Promise<number> {
  cleanupCounter++;
  if (cleanupCounter < 50) {
    return 0;
  }

  cleanupCounter = 0;
  try {
    if (storage.cleanupExpiredLinks) {
      return await storage.cleanupExpiredLinks();
    }
  } catch (err) {
    console.error("Cleanup error:", err);
  }

  return 0;
}

const storage: StorageEngine =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new RedisStorageWithCleanup()
    : new SqliteStorage();

export { storage, cleanupExpiredLinksLazy };
export type { LinkRecord, LinkStats };
