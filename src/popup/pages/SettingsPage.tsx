import React, { useEffect, useState } from "react";
import { Save, Trash2, ShieldAlert, Check, Cpu } from "lucide-react";
import { settingsService } from "../../settings/settings.service";
import { profileService } from "../../profile/profile.service";
import { getGroqApiKey } from "../../ai/provider";
import { HistoryPage } from "./HistoryPage";
import {
  DEFAULT_SETTINGS,
  type AnswerLength,
  type ExtensionSettings,
} from "../../shared/types";

const GROQ_MODELS = [
  { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B" },
  { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B" },
  { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant" },
];

/**
 * Settings screen for Groq model selection, AI consent,
 * answer length preferences, and local data deletion.
 */
export function SettingsPage(): React.ReactElement {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const hasGroqKey = getGroqApiKey().length > 0;

  useEffect(() => {
    void settingsService.getSettings().then(setSettings);
  }, []);

  /**
   * Persists current settings to chrome.storage.local.
   */
  async function handleSave(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    await settingsService.saveSettings(settings);
    setSavedNotice("Settings saved.");
    window.setTimeout(() => setSavedNotice(null), 2500);
  }

  /**
   * Deletes all local IndexedDB profile/document/history data and resets settings.
   */
  async function handleDeleteAllData(): Promise<void> {
    await profileService.deleteAllLocalData();
    await settingsService.clearSettings();
    setSettings(DEFAULT_SETTINGS);
    setConfirmClear(false);
    setSavedNotice("All local data deleted.");
  }

  return (
    <div className="space-y-4">
      {savedNotice && (
        <div className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 rounded px-3 py-2 flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5" />
          <span>{savedNotice}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-3">
        <div className="border border-slate-200 rounded-lg p-3 space-y-2.5 bg-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Cpu className="w-4 h-4 text-indigo-600" />
              <span>Groq AI Configuration</span>
            </div>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                hasGroqKey
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {hasGroqKey ? ".env Key Loaded" : ".env Key Missing"}
            </span>
          </div>

          {!hasGroqKey && (
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
              Add <code>GROQ_API_KEY=...</code> to your <code>.env</code> file
              and run <code>npm run build</code> to enable AI features.
            </p>
          )}

          <label className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 p-2 rounded border border-slate-200">
            <input
              type="checkbox"
              checked={settings.aiConsentGranted}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  aiConsentGranted: e.target.checked,
                }))
              }
              className="mt-0.5"
            />
            <span>
              Allow Fillom to send CV text, ambiguous form labels, or profile
              context to Groq when requested.
            </span>
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">
              Groq Model
            </span>
            <select
              value={settings.aiConfig.model}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  aiConfig: { ...prev.aiConfig, model: e.target.value },
                }))
              }
              className="mt-0.5 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
            >
              {GROQ_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.id})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">
              Default AI Answer Length
            </span>
            <select
              value={settings.defaultAnswerLength}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  defaultAnswerLength: e.target.value as AnswerLength,
                }))
              }
              className="mt-0.5 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
            >
              <option value="short">Short (2–3 sentences)</option>
              <option value="medium">Medium (1 paragraph)</option>
              <option value="long">Long (2–3 paragraphs)</option>
            </select>
          </label>
        </div>

        <button
          type="submit"
          className="w-full flex items-center justify-center gap-1.5 bg-indigo-600 text-white text-xs font-medium py-2 rounded-md hover:bg-indigo-700 transition"
        >
          <Save className="w-3.5 h-3.5" />
          Save Settings
        </button>
      </form>

      <div className="border border-rose-200 rounded-lg p-3 bg-rose-50/50 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
          <ShieldAlert className="w-4 h-4" />
          <span>Data Privacy & Deletion</span>
        </div>
        <p className="text-[11px] text-rose-700">
          Delete your entire local profile, stored documents, and autofill
          history from this browser.
        </p>
        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-rose-300 text-rose-700 text-xs font-medium hover:bg-rose-100"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete All Local Data
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDeleteAllData}
              className="px-3 py-1.5 rounded bg-rose-600 text-white text-xs font-medium hover:bg-rose-700"
            >
              Confirm Permanent Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="px-2.5 py-1.5 rounded text-xs text-slate-600 hover:bg-slate-200"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      <div className="border border-slate-200 rounded-lg p-3 bg-white">
        <HistoryPage />
      </div>
    </div>
  );
}
