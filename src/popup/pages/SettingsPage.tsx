import React, { useEffect, useState } from "react";
import { Save, Trash2, ShieldAlert, Check } from "lucide-react";
import { settingsService } from "../../settings/settings.service";
import { profileService } from "../../profile/profile.service";
import {
  DEFAULT_SETTINGS,
  type AnswerLength,
  type ExtensionSettings,
} from "../../shared/types";

/**
 * Settings screen for configuring OpenAI-compatible AI credentials,
 * AI consent, answer length preferences, and local data deletion.
 */
export function SettingsPage(): React.ReactElement {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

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
          <div className="text-xs font-semibold text-slate-800">
            AI Provider (OpenAI-Compatible)
          </div>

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
              context to my configured AI endpoint when requested.
            </span>
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">
              API Base URL (or Proxy URL)
            </span>
            <input
              type="url"
              required
              value={settings.aiConfig.baseUrl}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  aiConfig: { ...prev.aiConfig, baseUrl: e.target.value },
                }))
              }
              placeholder="https://api.openai.com/v1"
              className="mt-0.5 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">
              API Key (stored locally in chrome.storage.local)
            </span>
            <input
              type="password"
              value={settings.aiConfig.apiKey}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  aiConfig: { ...prev.aiConfig, apiKey: e.target.value },
                }))
              }
              placeholder="sk-..."
              className="mt-0.5 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">
              Model
            </span>
            <input
              type="text"
              required
              value={settings.aiConfig.model}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  aiConfig: { ...prev.aiConfig, model: e.target.value },
                }))
              }
              placeholder="gpt-4o-mini"
              className="mt-0.5 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
            />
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
    </div>
  );
}
