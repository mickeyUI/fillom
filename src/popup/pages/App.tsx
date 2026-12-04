import React, { useEffect, useState } from "react";
import {
  Sparkles,
  User,
  Settings as SettingsIcon,
  ExternalLink,
} from "lucide-react";
import { AnalysePage } from "./AnalysePage";
import { ProfilePage } from "../../profile/pages/ProfilePage";
import { SettingsPage } from "./SettingsPage";
import { sendRuntimeMessage, type SerializedFilePayload } from "../../shared/messaging/messages";
import { documentService } from "../../documents/document.service";
import { historyRepository } from "../../database/history.repository";
import { profileService } from "../../profile/profile.service";
import { settingsService } from "../../settings/settings.service";
import { learnedMappingsRepository } from "../../database/learned-mappings.repository";
import { reviewSessionService } from "../review-session.service";
import { classifyFieldsHybrid } from "../../ai/field-classifier";
import { getGroqApiKey } from "../../ai/provider";
import { matchAllFields } from "../../content/matcher";
import type {
  ClassifiedField,
  DetectedField,
  FieldMatch,
  FillResult,
  UserProfile,
} from "../../shared/types";

type ScreenKey = "analyse" | "profile" | "settings";

const NAV_ITEMS: { key: ScreenKey; label: string; icon: React.ReactNode }[] = [
  { key: "analyse", label: "Analyse", icon: <Sparkles className="w-4 h-4" /> },
  { key: "profile", label: "Profile", icon: <User className="w-4 h-4" /> },
  {
    key: "settings",
    label: "Settings",
    icon: <SettingsIcon className="w-4 h-4" />,
  },
];

/**
 * Opens the Fillom UI in a full browser tab for comfortable profile editing,
 * document management, and field review.
 */
function openInFullTab(screen: ScreenKey): void {
  if (typeof chrome !== "undefined" && chrome.tabs?.create) {
    const url = chrome.runtime.getURL(`popup.html?tab=1&screen=${screen}`);
    void chrome.tabs.create({ url });
  }
}

/**
 * Root application shell for Fillom supporting both compact popup mode (~420x600)
 * and full-tab mode across 3 streamlined tabs: Analyse, Profile (with Docs), and Settings (with History).
 */
export function App(): React.ReactElement {
  const params = new URLSearchParams(window.location.search);
  const isFullTab = params.get("tab") === "1";
  const paramScreen = params.get("screen") as ScreenKey | null;
  const initialScreen: ScreenKey =
    paramScreen && ["analyse", "profile", "settings"].includes(paramScreen)
      ? paramScreen
      : "analyse";

  const [activeScreen, setActiveScreen] = useState<ScreenKey>(initialScreen);
  const [analysing, setAnalysing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [pageInfo, setPageInfo] = useState({ url: "", pageTitle: "" });
  const [detectedFields, setDetectedFields] = useState<DetectedField[]>([]);
  const [classifications, setClassifications] = useState<ClassifiedField[]>([]);
  const [matches, setMatches] = useState<FieldMatch[]>([]);
  const [autoFillResult, setAutoFillResult] = useState<FillResult | null>(null);
  const [loadedProfile, setLoadedProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    /**
     * Hydrates a fresh review session if it has not expired, preserving progress
     * even if the user temporarily switches tabs to look up information.
     */
    async function hydrateSession(): Promise<void> {
      const [session, profile] = await Promise.all([
        reviewSessionService.load(),
        profileService.getProfile(),
      ]);
      setLoadedProfile(profile);
      if (session && session.fields.length > 0) {
        setPageInfo({ url: session.url, pageTitle: session.pageTitle });
        setDetectedFields(session.fields);
        setClassifications(session.classifications);
        setMatches(session.matches);
        setAutoFillResult(session.autoFillResult ?? null);
      }
    }
    void hydrateSession();
  }, []);

  /**
   * Clears the current review session so the user can start from a fresh Analyse page.
   */
  async function handleClearSession(): Promise<void> {
    await reviewSessionService.clear();
    setPageInfo({ url: "", pageTitle: "" });
    setDetectedFields([]);
    setClassifications([]);
    setMatches([]);
    setAutoFillResult(null);
    setAnalysisError(null);
  }

  /**
   * Triggers DOM extraction on the active tab, classifies detected fields,
   * matches them against the saved profile and learned domain mappings,
   * immediately autofills matched fields, and keeps unmatched/AI fields for approval.
   */
  async function handleAnalyseAndAutofill(): Promise<void> {
    setAnalysing(true);
    setAnalysisError(null);
    setAutoFillResult(null);
    try {
      const response = await sendRuntimeMessage<{
        fields: DetectedField[];
        url: string;
        pageTitle: string;
      }>({ type: "ANALYSE_PAGE" });

      if (!response.ok) {
        throw new Error(response.error);
      }

      const [profile, settings, learned] = await Promise.all([
        profileService.getProfile(),
        settingsService.getSettings(),
        learnedMappingsRepository.getMappingsForUrl(response.data.url),
      ]);

      const useAI = settings.aiConsentGranted && getGroqApiKey().length > 0;
      const cls = await classifyFieldsHybrid(response.data.fields, { useAI });
      const matched = matchAllFields(
        response.data.fields,
        cls,
        profile,
        learned
      );

      // Automatically fill fields that matched the profile (never consent or AI questions)
      const autoTargets = matched.filter(
        (m) => m.status === "matched" && m.approved
      );
      let initialFillResult: FillResult | null = null;
      let finalMatches = matched;

      if (autoTargets.length > 0) {
        const files: Record<string, SerializedFilePayload> = {};
        for (const m of autoTargets) {
          if (m.documentId && !files[m.documentId]) {
            const serialized = await documentService.serializeForContentScript(
              m.documentId
            );
            if (serialized) files[m.documentId] = serialized;
          }
        }

        const fillRes = await sendRuntimeMessage<FillResult>({
          type: "FILL_FIELDS",
          matches: autoTargets,
          files,
        });

        if (fillRes.ok) {
          initialFillResult = fillRes.data;
          const succeededIds = new Set(
            fillRes.data.details
              .filter((d) => d.success && d.verified)
              .map((d) => d.fieldId)
          );
          finalMatches = matched.map((m) =>
            succeededIds.has(m.fieldId) ? { ...m, autoFilled: true } : m
          );
          await historyRepository.addEntry({
            url: response.data.url,
            pageTitle: response.data.pageTitle,
            totalFields: response.data.fields.length,
            filledCount: fillRes.data.success,
            failedCount: fillRes.data.failed,
          });
        }
      }

      setPageInfo({
        url: response.data.url,
        pageTitle: response.data.pageTitle,
      });
      setDetectedFields(response.data.fields);
      setClassifications(cls);
      setMatches(finalMatches);
      setAutoFillResult(initialFillResult);
      setLoadedProfile(profile);
      await reviewSessionService.save({
        url: response.data.url,
        pageTitle: response.data.pageTitle,
        fields: response.data.fields,
        classifications: cls,
        matches: finalMatches,
        autoFillResult: initialFillResult,
      });
      setActiveScreen("analyse");
    } catch (err: unknown) {
      setAnalysisError(
        err instanceof Error ? err.message : "Failed to analyse active tab."
      );
    } finally {
      setAnalysing(false);
    }
  }

  /**
   * Updates a single FieldMatch entry in Review state and persists the updated session.
   */
  function handleUpdateMatch(fieldId: string, patch: Partial<FieldMatch>): void {
    setMatches((prev) => {
      const next = prev.map((m) =>
        m.fieldId === fieldId ? { ...m, ...patch } : m
      );
      void reviewSessionService.save({
        url: pageInfo.url,
        pageTitle: pageInfo.pageTitle,
        fields: detectedFields,
        classifications,
        matches: next,
      });
      return next;
    });
  }

  return (
    <div
      className={
        isFullTab
          ? "min-h-screen flex flex-col max-w-4xl mx-auto border-x border-slate-200 bg-white shadow-sm"
          : "w-[420px] h-[600px] bg-white flex flex-col overflow-hidden"
      }
    >
      <header className="px-4 py-3 bg-indigo-600 text-white flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-white/20 flex items-center justify-center font-bold text-sm">
            F
          </div>
          <div>
            <h1 className="text-sm font-semibold leading-tight">Fillom</h1>
            <p className="text-[11px] text-indigo-100 leading-tight">
              AI Browser Autofill Agent
            </p>
          </div>
        </div>
        {!isFullTab && (
          <button
            type="button"
            onClick={() => openInFullTab(activeScreen)}
            title="Open in full tab"
            className="p-1.5 rounded hover:bg-white/15 text-indigo-100 hover:text-white transition"
          >
            <ExternalLink className="w-4 h-4" />
          </button>
        )}
      </header>

      <main className="flex-1 overflow-y-auto p-4">
        {activeScreen === "analyse" && (
          <AnalysePage
            url={pageInfo.url}
            pageTitle={pageInfo.pageTitle}
            fields={detectedFields}
            classifications={classifications}
            matches={matches}
            autoFillResult={autoFillResult}
            profile={loadedProfile}
            analysing={analysing}
            analysisError={analysisError}
            onAnalyse={handleAnalyseAndAutofill}
            onClear={handleClearSession}
            onUpdateMatch={handleUpdateMatch}
            onProfileUpdated={setLoadedProfile}
            onNavigateProfile={() => setActiveScreen("profile")}
          />
        )}
        {activeScreen === "profile" && <ProfilePage />}
        {activeScreen === "settings" && <SettingsPage />}
      </main>

      <nav className="border-t border-slate-200 bg-slate-50 grid grid-cols-3 shrink-0">
        {NAV_ITEMS.map((item) => {
          const isActive = activeScreen === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveScreen(item.key)}
              className={`flex flex-col items-center justify-center py-2 text-[11px] gap-0.5 transition ${
                isActive
                  ? "text-indigo-600 font-semibold bg-white border-t-2 border-indigo-600 -mt-[1px]"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
