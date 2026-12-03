import React, { useEffect, useState } from "react";
import {
  Home,
  User,
  FileText,
  CheckSquare,
  Settings as SettingsIcon,
  History as HistoryIcon,
  ExternalLink,
} from "lucide-react";
import { HomePage } from "./HomePage";
import { ProfilePage } from "../../profile/pages/ProfilePage";
import { DocumentsPage } from "./DocumentsPage";
import { ReviewPage } from "./ReviewPage";
import { HistoryPage } from "./HistoryPage";
import { SettingsPage } from "./SettingsPage";
import { sendRuntimeMessage } from "../../shared/messaging/messages";
import { profileService } from "../../profile/profile.service";
import { settingsService } from "../../settings/settings.service";
import { learnedMappingsRepository } from "../../database/learned-mappings.repository";
import { reviewSessionService } from "../review-session.service";
import { classifyFieldsHybrid } from "../../ai/field-classifier";
import { matchAllFields } from "../../content/matcher";
import type {
  ClassifiedField,
  DetectedField,
  FieldMatch,
  UserProfile,
} from "../../shared/types";

type ScreenKey =
  | "home"
  | "profile"
  | "documents"
  | "review"
  | "settings"
  | "history";

const NAV_ITEMS: { key: ScreenKey; label: string; icon: React.ReactNode }[] = [
  { key: "home", label: "Home", icon: <Home className="w-4 h-4" /> },
  { key: "profile", label: "Profile", icon: <User className="w-4 h-4" /> },
  {
    key: "documents",
    label: "Docs",
    icon: <FileText className="w-4 h-4" />,
  },
  {
    key: "review",
    label: "Review",
    icon: <CheckSquare className="w-4 h-4" />,
  },
  {
    key: "history",
    label: "History",
    icon: <HistoryIcon className="w-4 h-4" />,
  },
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
 * and full-tab mode across all 6 screens.
 */
export function App(): React.ReactElement {
  const params = new URLSearchParams(window.location.search);
  const isFullTab = params.get("tab") === "1";
  const initialScreen = (params.get("screen") as ScreenKey) || "home";

  const [activeScreen, setActiveScreen] = useState<ScreenKey>(initialScreen);
  const [analysing, setAnalysing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [pageInfo, setPageInfo] = useState({ url: "", pageTitle: "" });
  const [detectedFields, setDetectedFields] = useState<DetectedField[]>([]);
  const [classifications, setClassifications] = useState<ClassifiedField[]>([]);
  const [matches, setMatches] = useState<FieldMatch[]>([]);
  const [loadedProfile, setLoadedProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    /**
     * Hydrates any previously saved review session and user profile on popup open.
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
      }
    }
    void hydrateSession();
  }, []);

  /**
   * Triggers DOM extraction on the active tab, classifies detected fields,
   * matches them against the saved profile and learned domain mappings,
   * persists the session, and opens the Review screen.
   */
  async function handleAnalyseAndAutofill(): Promise<void> {
    setAnalysing(true);
    setAnalysisError(null);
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

      const useAI =
        settings.aiConsentGranted && settings.aiConfig.apiKey.trim().length > 0;
      const cls = await classifyFieldsHybrid(response.data.fields, { useAI });
      const matched = matchAllFields(
        response.data.fields,
        cls,
        profile,
        learned
      );

      setPageInfo({
        url: response.data.url,
        pageTitle: response.data.pageTitle,
      });
      setDetectedFields(response.data.fields);
      setClassifications(cls);
      setMatches(matched);
      setLoadedProfile(profile);
      await reviewSessionService.save({
        url: response.data.url,
        pageTitle: response.data.pageTitle,
        fields: response.data.fields,
        classifications: cls,
        matches: matched,
      });
      setActiveScreen("review");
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
        {activeScreen === "home" && (
          <HomePage
            analysing={analysing}
            error={analysisError}
            onAnalyseAndAutofill={handleAnalyseAndAutofill}
            onNavigateProfile={() => setActiveScreen("profile")}
          />
        )}
        {activeScreen === "profile" && <ProfilePage />}
        {activeScreen === "documents" && <DocumentsPage />}
        {activeScreen === "review" && (
          <ReviewPage
            url={pageInfo.url}
            pageTitle={pageInfo.pageTitle}
            fields={detectedFields}
            classifications={classifications}
            matches={matches}
            profile={loadedProfile}
            analysing={analysing}
            onAnalyse={handleAnalyseAndAutofill}
            onUpdateMatch={handleUpdateMatch}
          />
        )}
        {activeScreen === "history" && <HistoryPage />}
        {activeScreen === "settings" && <SettingsPage />}
      </main>

      <nav className="border-t border-slate-200 bg-slate-50 grid grid-cols-6 shrink-0">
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
