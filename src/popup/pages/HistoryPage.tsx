import React, { useEffect, useState } from "react";
import { Trash2, CheckCircle2, XCircle, ExternalLink } from "lucide-react";
import { historyRepository } from "../../database/history.repository";
import type { AutofillHistoryEntry } from "../../shared/types";

/**
 * History screen displaying past autofill operations and verification counts.
 */
export function HistoryPage(): React.ReactElement {
  const [entries, setEntries] = useState<AutofillHistoryEntry[]>([]);

  /**
   * Loads autofill history entries from IndexedDB.
   */
  async function loadHistory(): Promise<void> {
    const list = await historyRepository.listEntries();
    setEntries(list);
  }

  useEffect(() => {
    void loadHistory();
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700">
          Autofill History ({entries.length})
        </span>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              await historyRepository.clearHistory();
              await loadHistory();
            }}
            className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:text-rose-800"
          >
            <Trash2 className="w-3 h-3" />
            Clear
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="text-xs text-slate-500 text-center py-8 border border-dashed border-slate-200 rounded-lg">
          No autofill runs recorded yet.
        </div>
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="border border-slate-200 rounded-md p-2.5 bg-white space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800 truncate">
                  {entry.pageTitle || "Untitled page"}
                </span>
                <span className="text-[10px] text-slate-400 shrink-0">
                  {new Date(entry.timestamp).toLocaleString()}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                <ExternalLink className="w-3 h-3 shrink-0" />
                <span className="truncate">{entry.url}</span>
              </div>
              <div className="flex items-center gap-3 text-[11px] pt-0.5">
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="w-3 h-3" />
                  {entry.filledCount} filled
                </span>
                {entry.failedCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-rose-600">
                    <XCircle className="w-3 h-3" />
                    {entry.failedCount} failed
                  </span>
                )}
                <span className="text-slate-400">
                  {entry.totalFields} detected
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
