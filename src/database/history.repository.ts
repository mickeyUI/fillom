import { db } from "./db";
import type { AutofillHistoryEntry } from "../shared/types";
import { createId } from "../shared/utils/id";

/**
 * Repository for recording and querying past autofill operations in IndexedDB.
 */
export const historyRepository = {
  /**
   * Records a completed autofill run.
   */
  async addEntry(
    entry: Omit<AutofillHistoryEntry, "id" | "timestamp">
  ): Promise<AutofillHistoryEntry> {
    const record: AutofillHistoryEntry = {
      ...entry,
      id: createId("hist"),
      timestamp: new Date().toISOString(),
    };
    await db.history.put(record);
    return record;
  },

  /**
   * Returns autofill history entries sorted newest-first.
   */
  async listEntries(): Promise<AutofillHistoryEntry[]> {
    const all = await db.history.toArray();
    return all.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  },

  /**
   * Clears all autofill history records.
   */
  async clearHistory(): Promise<void> {
    await db.history.clear();
  },
};
