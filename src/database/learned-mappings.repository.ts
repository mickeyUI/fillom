import { db, type LearnedMappingRow } from "./db";

/**
 * Normalizes a field label for consistent per-domain learned mapping lookups.
 */
export function normalizeFieldLabel(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[*:\s]+$/, "");
}

/**
 * Extracts a safe hostname from a page URL, returning "local" for non-HTTP URLs.
 */
export function extractHostname(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase() || "local";
  } catch {
    return "local";
  }
}

const GLOBAL_HOST = "global.fillom";

/**
 * Repository for storing and retrieving per-domain (and global) learned field mappings.
 */
export const learnedMappingsRepository = {
  /**
   * Saves or updates a learned mapping for a given hostname (and optionally globally)
   * and field label.
   */
  async saveMapping(
    url: string,
    label: string,
    value: string | string[],
    alsoGlobal = false
  ): Promise<void> {
    const hostname = extractHostname(url);
    const normalizedLabel = normalizeFieldLabel(label);
    if (!normalizedLabel) return;
    const now = new Date().toISOString();

    await db.learnedMappings.put({
      id: `${hostname}::${normalizedLabel}`,
      hostname,
      normalizedLabel,
      value,
      updatedAt: now,
    });

    if (alsoGlobal && hostname !== GLOBAL_HOST) {
      await db.learnedMappings.put({
        id: `${GLOBAL_HOST}::${normalizedLabel}`,
        hostname: GLOBAL_HOST,
        normalizedLabel,
        value,
        updatedAt: now,
      });
    }
  },

  /**
   * Retrieves learned mappings for a page's hostname merged with global profile-saved
   * mappings (domain-specific entries take precedence).
   */
  async getMappingsForUrl(url: string): Promise<Map<string, LearnedMappingRow>> {
    const hostname = extractHostname(url);
    const [globalRows, domainRows] = await Promise.all([
      db.learnedMappings.where("hostname").equals(GLOBAL_HOST).toArray(),
      db.learnedMappings.where("hostname").equals(hostname).toArray(),
    ]);
    const map = new Map<string, LearnedMappingRow>();
    for (const r of globalRows) map.set(r.normalizedLabel, r);
    for (const r of domainRows) map.set(r.normalizedLabel, r);
    return map;
  },

  /**
   * Lists all saved learned mappings ordered most-recently-updated first.
   */
  async getAll(): Promise<LearnedMappingRow[]> {
    const rows = await db.learnedMappings.toArray();
    return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  /**
   * Updates the stored value of an existing learned mapping by ID.
   */
  async updateMappingValue(
    id: string,
    value: string | string[]
  ): Promise<void> {
    await db.learnedMappings.update(id, {
      value,
      updatedAt: new Date().toISOString(),
    });
  },

  /**
   * Deletes a single learned mapping by ID.
   */
  async removeMapping(id: string): Promise<void> {
    await db.learnedMappings.delete(id);
  },

  /**
   * Clears all learned mappings from IndexedDB.
   */
  async clearAll(): Promise<void> {
    await db.learnedMappings.clear();
  },
};
