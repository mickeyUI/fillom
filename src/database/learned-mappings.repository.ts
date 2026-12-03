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

/**
 * Repository for storing and retrieving per-domain learned field mappings.
 */
export const learnedMappingsRepository = {
  /**
   * Saves or updates a learned mapping for a given hostname and field label.
   */
  async saveMapping(
    url: string,
    label: string,
    value: string | string[]
  ): Promise<void> {
    const hostname = extractHostname(url);
    const normalizedLabel = normalizeFieldLabel(label);
    if (!normalizedLabel) return;
    const id = `${hostname}::${normalizedLabel}`;
    await db.learnedMappings.put({
      id,
      hostname,
      normalizedLabel,
      value,
      updatedAt: new Date().toISOString(),
    });
  },

  /**
   * Retrieves all learned mappings for a page's hostname keyed by normalizedLabel.
   */
  async getMappingsForUrl(url: string): Promise<Map<string, LearnedMappingRow>> {
    const hostname = extractHostname(url);
    const rows = await db.learnedMappings
      .where("hostname")
      .equals(hostname)
      .toArray();
    return new Map(rows.map((r) => [r.normalizedLabel, r]));
  },

  /**
   * Clears all learned mappings from IndexedDB.
   */
  async clearAll(): Promise<void> {
    await db.learnedMappings.clear();
  },
};
