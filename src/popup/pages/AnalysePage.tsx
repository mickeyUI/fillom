import React, { useEffect, useState } from "react";
import {
  Sparkles,
  Play,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  BookmarkPlus,
  Check,
} from "lucide-react";
import { generateApplicationAnswer } from "../../ai/answer-generator";
import { documentService } from "../../documents/document.service";
import { historyRepository } from "../../database/history.repository";
import { learnedMappingsRepository } from "../../database/learned-mappings.repository";
import { profileService } from "../../profile/profile.service";
import { saveFieldValueToProfile } from "../../profile/save-field-to-profile";
import { settingsService } from "../../settings/settings.service";
import {
  sendRuntimeMessage,
  type SerializedFilePayload,
} from "../../shared/messaging/messages";
import type {
  AnswerLength,
  ClassifiedField,
  DetectedField,
  FieldMatch,
  FillResult,
  UserProfile,
} from "../../shared/types";

interface AnalysePageProps {
  url: string;
  pageTitle: string;
  fields: DetectedField[];
  classifications: ClassifiedField[];
  matches: FieldMatch[];
  autoFillResult: FillResult | null;
  profile: UserProfile | null;
  analysing: boolean;
  analysisError: string | null;
  onAnalyse: () => Promise<void>;
  onClear: () => Promise<void>;
  onUpdateMatch: (fieldId: string, patch: Partial<FieldMatch>) => void;
  onProfileUpdated: (profile: UserProfile) => void;
  onNavigateProfile: () => void;
}

/**
 * Unified Analyse & Review screen: matched fields are auto-filled on analysis,
 * while only unmatched or AI/review-required fields are shown for user approval.
 */
export function AnalysePage({
  url,
  pageTitle,
  fields,
  classifications,
  matches,
  autoFillResult,
  profile,
  analysing,
  analysisError,
  onAnalyse,
  onClear,
  onUpdateMatch,
  onProfileUpdated,
  onNavigateProfile,
}: AnalysePageProps): React.ReactElement {
  const [filling, setFilling] = useState(false);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [savedToProfileIds, setSavedToProfileIds] = useState<Set<string>>(
    new Set()
  );
  const [answerLength, setAnswerLength] = useState<AnswerLength>("medium");
  const [fillResult, setFillResult] = useState<FillResult | null>(null);
  const [fillError, setFillError] = useState<string | null>(null);
  const [completeness, setCompleteness] = useState<number>(0);

  useEffect(() => {
    setFillResult(null);
    setFillError(null);
  }, [fields, autoFillResult]);

  useEffect(() => {
    if (profile) {
      setCompleteness(profileService.computeCompleteness(profile));
    } else {
      void profileService
        .getProfile()
        .then((p) => setCompleteness(profileService.computeCompleteness(p)));
    }
  }, [profile]);

  const classMap = new Map(classifications.map((c) => [c.fieldId, c]));
  const matchMap = new Map(matches.map((m) => [m.fieldId, m]));
  const autoFilledCount = matches.filter((m) => m.autoFilled).length;
  const pendingFields = fields.filter((f) => {
    const m = matchMap.get(f.id);
    return m && !m.autoFilled;
  });
  const approvedCount = matches.filter((m) => !m.autoFilled && m.approved).length;
  const activeError = fillError || analysisError;
  const activeResult = fillResult || autoFillResult;

  /**
   * Requests the active tab content script to highlight or clear a field outline.
   */
  function highlightField(fieldId: string | null): void {
    if (
      typeof chrome !== "undefined" &&
      typeof chrome.runtime?.sendMessage === "function"
    ) {
      void sendRuntimeMessage({ type: "HIGHLIGHT_FIELD", fieldId }).catch(
        () => undefined
      );
    }
  }

  /**
   * Saves a manually entered field value directly to the user's profile/learned store
   * so future autofill runs fill it automatically.
   */
  async function handleSaveToProfile(
    field: DetectedField,
    cls: ClassifiedField | undefined,
    value: string | string[]
  ): Promise<void> {
    const updated = await saveFieldValueToProfile(field, cls, value, url);
    onProfileUpdated(updated);
    setSavedToProfileIds((prev) => new Set(prev).add(field.id));
  }

  /**
   * Generates a factual AI answer for an open-ended application question field.
   */
  async function handleGenerateAnswer(field: DetectedField): Promise<void> {
    if (!profile) return;
    setFillError(null);
    setGeneratingId(field.id);
    try {
      const settings = await settingsService.getSettings();
      const length = answerLength || settings.defaultAnswerLength;
      const answer = await generateApplicationAnswer({
        question: field.label,
        profile,
        length,
        context: [pageTitle, field.context].filter(Boolean).join(" · "),
        inputType: field.inputType,
        maxLength: field.maxLength,
      });
      onUpdateMatch(field.id, {
        value: answer,
        status: "matched",
        approved: true,
        source: `AI (${length})`,
      });
    } catch (err: unknown) {
      setFillError(
        err instanceof Error ? err.message : "Failed to generate AI answer."
      );
    } finally {
      setGeneratingId(null);
    }
  }

  /**
   * Serializes approved file documents, sends FILL_FIELDS to the active tab,
   * saves any user-edited non-consent mappings per domain, logs history,
   * and displays the verification summary.
   */
  async function handleFillApproved(): Promise<void> {
    setFillError(null);
    setFilling(true);
    setFillResult(null);

    try {
      const approved = matches.filter((m) => !m.autoFilled && m.approved);
      const files: Record<string, SerializedFilePayload> = {};

      for (const match of approved) {
        if (match.documentId && !files[match.documentId]) {
          const serialized = await documentService.serializeForContentScript(
            match.documentId
          );
          if (serialized) {
            files[match.documentId] = serialized;
          }
        }
      }

      const response = await sendRuntimeMessage<FillResult>({
        type: "FILL_FIELDS",
        matches: approved,
        files,
      });

      if (!response.ok) {
        throw new Error(response.error);
      }

      if (url) {
        const fieldById = new Map(fields.map((f) => [f.id, f]));
        for (const match of approved) {
          const cls = classMap.get(match.fieldId);
          const field = fieldById.get(match.fieldId);
          if (
            field &&
            cls?.category !== "consent" &&
            cls?.category !== "document_upload" &&
            match.value !== null &&
            (match.source === "Manual edit" || cls?.category === "unknown")
          ) {
            await learnedMappingsRepository.saveMapping(
              url,
              field.label,
              match.value
            );
          }
        }
      }

      setFillResult(response.data);
      const succeededIds = new Set(
        response.data.details
          .filter((d) => d.success && d.verified)
          .map((d) => d.fieldId)
      );
      for (const id of succeededIds) {
        onUpdateMatch(id, { autoFilled: true });
      }
      await historyRepository.addEntry({
        url: url || "unknown",
        pageTitle: pageTitle || "Untitled page",
        totalFields: fields.length,
        filledCount: response.data.success,
        failedCount: response.data.failed,
      });
    } catch (err: unknown) {
      setFillError(
        err instanceof Error ? err.message : "Failed to fill fields."
      );
    } finally {
      setFilling(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 p-3.5 text-white space-y-2.5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-xs font-semibold truncate">
              {fields.length > 0
                ? pageTitle || "Active Webpage"
                : "Analyse & Autofill"}
            </h2>
            <p className="text-[11px] text-indigo-100">
              {fields.length > 0
                ? `${autoFilledCount} auto-filled · ${pendingFields.length} need review`
                : "Matched fields auto-fill; review only what needs input or AI."}
            </p>
          </div>
          <div className="flex items-center gap-1 text-[11px] bg-white/15 px-2 py-0.5 rounded-full shrink-0">
            <UserCheck className="w-3 h-3" />
            <span>{completeness}%</span>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={analysing}
            onClick={onAnalyse}
            className="flex-1 py-2 px-3 rounded-lg bg-white text-indigo-700 font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-indigo-50 transition disabled:opacity-60"
          >
            {fields.length > 0 ? (
              <RefreshCw className="w-3.5 h-3.5" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {analysing
                ? "Analysing Webpage..."
                : fields.length > 0
                  ? "Re-analyse"
                  : "Analyse Webpage"}
            </span>
          </button>

          {fields.length > 0 && (
            <button
              type="button"
              disabled={analysing}
              onClick={onClear}
              className="py-2 px-3 rounded-lg bg-white/15 text-white font-medium text-xs hover:bg-white/25 transition"
              title="Reset to a fresh page"
            >
              Clear
            </button>
          )}
        </div>

        {completeness < 50 && (
          <button
            type="button"
            onClick={onNavigateProfile}
            className="w-full text-[11px] text-indigo-100 hover:text-white underline text-center"
          >
            Profile {completeness}% complete — fill details or import CV →
          </button>
        )}
      </div>

      {activeError && (
        <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2">
          {activeError}
        </div>
      )}

      {activeResult && (
        <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-2.5 space-y-1.5 text-xs">
          <div className="font-semibold text-emerald-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {fillResult ? "Filled" : "Auto-filled"}: {activeResult.success}{" "}
              verified
              {activeResult.failed > 0 ? `, ${activeResult.failed} failed` : ""}
            </span>
          </div>
          {activeResult.details
            .filter((d) => !d.success || d.requiresManualFallback)
            .map((d) => (
              <div
                key={d.fieldId}
                className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 flex items-start gap-1.5"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  <strong>{d.label}:</strong> {d.error || "Verification failed."}
                </span>
              </div>
            ))}
        </div>
      )}

      {fields.length > 0 && pendingFields.length === 0 && (
        <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-center">
          All {fields.length} detected fields were matched and auto-filled!
        </div>
      )}

      {pendingFields.length > 0 && (
        <>
          <div className="space-y-2">
            {pendingFields.map((field) => {
              const cls = classMap.get(field.id);
              const match = matchMap.get(field.id);
              if (!match) return null;

              const displayValue = Array.isArray(match.value)
                ? match.value.join(", ")
                : (match.value ?? "");

              const statusColor =
                match.status === "matched"
                  ? "bg-emerald-100 text-emerald-700"
                  : match.status === "needs_review"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-slate-100 text-slate-600";

              return (
                <div
                  key={field.id}
                  onMouseEnter={() => highlightField(field.id)}
                  onMouseLeave={() => highlightField(null)}
                  className={`border rounded-lg p-2.5 space-y-2 text-xs ${
                    match.approved
                      ? "border-indigo-200 bg-white"
                      : "border-slate-200 bg-slate-50/70 opacity-85"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex items-start gap-2 font-medium text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(match.approved)}
                        onChange={(e) =>
                          onUpdateMatch(field.id, {
                            approved: e.target.checked,
                          })
                        }
                        className="mt-0.5"
                      />
                      <span>
                        {field.label}
                        {field.required && (
                          <span className="text-rose-500 ml-0.5">*</span>
                        )}
                      </span>
                    </label>

                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${statusColor}`}
                    >
                      {match.status.replace("_", " ")}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span>
                      Source:{" "}
                      <strong className="text-slate-700">{match.source}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      {displayValue.trim().length > 0 &&
                        cls?.category !== "consent" &&
                        cls?.category !== "document_upload" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveToProfile(field, cls, match.value!)
                            }
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-medium transition ${
                              savedToProfileIds.has(field.id)
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                            }`}
                            title="Save this value to your profile for future runs"
                          >
                            {savedToProfileIds.has(field.id) ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>Saved</span>
                              </>
                            ) : (
                              <>
                                <BookmarkPlus className="w-3 h-3" />
                                <span>Save to Profile</span>
                              </>
                            )}
                          </button>
                        )}
                      <span>
                        Confidence: {Math.round(match.confidence * 100)}%
                      </span>
                    </div>
                  </div>

                  {cls?.category === "document_upload" && profile ? (
                    <select
                      value={match.documentId ?? ""}
                      onChange={(e) => {
                        const doc = profile.documents.find(
                          (d) => d.id === e.target.value
                        );
                        onUpdateMatch(field.id, {
                          documentId: doc?.id,
                          value: doc?.name ?? null,
                          status: doc ? "matched" : "missing",
                          approved: Boolean(doc),
                        });
                      }}
                      className="w-full rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                    >
                      <option value="">Select stored document...</option>
                      {profile.documents.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.category})
                        </option>
                      ))}
                    </select>
                  ) : field.inputType === "switch" ||
                    (field.inputType === "checkbox" &&
                      (!field.options || field.options.length <= 1)) ? (
                    <select
                      value={displayValue}
                      onChange={(e) => {
                        const val = e.target.value;
                        onUpdateMatch(field.id, {
                          value: val || null,
                          source: "Manual edit",
                          approved: val.length > 0,
                        });
                      }}
                      className="w-full rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                    >
                      <option value="">Select...</option>
                      <option value="true">Yes / On</option>
                      <option value="false">No / Off</option>
                    </select>
                  ) : (field.inputType === "radio" ||
                      field.inputType === "select-one") &&
                    field.options &&
                    field.options.length > 0 ? (
                    <select
                      value={displayValue}
                      onChange={(e) => {
                        const val = e.target.value;
                        onUpdateMatch(field.id, {
                          value: val || null,
                          source: "Manual edit",
                          approved: val.length > 0,
                        });
                      }}
                      className="w-full rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                    >
                      <option value="">Select an option...</option>
                      {field.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (field.inputType === "select-multiple" ||
                      (field.inputType === "checkbox" &&
                        field.options &&
                        field.options.length > 1)) &&
                    field.options ? (
                    <div className="flex flex-wrap gap-1.5">
                      {field.options.map((opt) => {
                        const selectedList = Array.isArray(match.value)
                          ? match.value
                          : typeof match.value === "string" && match.value
                            ? match.value
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean)
                            : [];
                        const isChecked = selectedList.some(
                          (s) => s.toLowerCase() === opt.toLowerCase()
                        );
                        return (
                          <label
                            key={opt}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] cursor-pointer ${
                              isChecked
                                ? "bg-indigo-50 border-indigo-300 text-indigo-800"
                                : "bg-white border-slate-300 text-slate-700"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...selectedList, opt]
                                  : selectedList.filter(
                                      (s) => s.toLowerCase() !== opt.toLowerCase()
                                    );
                                onUpdateMatch(field.id, {
                                  value: next.length > 0 ? next : null,
                                  source: "Manual edit",
                                  approved: next.length > 0,
                                });
                              }}
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : field.isAutocomplete &&
                    field.options &&
                    field.options.length > 0 ? (
                    <>
                      <input
                        type="text"
                        list={`fillom-dl-${field.id}`}
                        value={displayValue}
                        placeholder="Choose or type an option..."
                        onChange={(e) => {
                          const val = e.target.value;
                          onUpdateMatch(field.id, {
                            value: val,
                            source: "Manual edit",
                            approved: val.trim().length > 0,
                          });
                        }}
                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                      <datalist id={`fillom-dl-${field.id}`}>
                        {field.options.map((opt) => (
                          <option key={opt} value={opt} />
                        ))}
                      </datalist>
                    </>
                  ) : cls?.category === "application_question" ? (
                    <div className="space-y-1.5">
                      <textarea
                        rows={3}
                        value={displayValue}
                        placeholder="Generate an AI answer or type your own..."
                        onChange={(e) =>
                          onUpdateMatch(field.id, {
                            value: e.target.value,
                            approved: e.target.value.trim().length > 0,
                          })
                        }
                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <select
                          value={answerLength}
                          onChange={(e) =>
                            setAnswerLength(e.target.value as AnswerLength)
                          }
                          className="rounded border border-slate-300 px-1.5 py-1 text-[11px] bg-white"
                        >
                          <option value="short">Short</option>
                          <option value="medium">Medium</option>
                          <option value="long">Long</option>
                        </select>
                        <button
                          type="button"
                          disabled={generatingId === field.id}
                          onClick={() => handleGenerateAnswer(field)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-violet-600 text-white text-[11px] font-medium hover:bg-violet-700 disabled:opacity-50"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>
                            {generatingId === field.id
                              ? "Generating..."
                              : "Generate AI Answer"}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <input
                      type={
                        [
                          "number",
                          "date",
                          "month",
                          "time",
                          "datetime-local",
                        ].includes(field.inputType)
                          ? field.inputType
                          : "text"
                      }
                      value={displayValue}
                      placeholder={
                        cls?.category === "consent"
                          ? "Legal/consent checkboxes are never auto-selected"
                          : "Enter value..."
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        const nextValue = Array.isArray(match.value)
                          ? val
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean)
                          : val;
                        onUpdateMatch(field.id, {
                          value: nextValue,
                          source: "Manual edit",
                          approved: val.trim().length > 0,
                        });
                      }}
                      className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                  )}

                  {cls?.category === "education" &&
                    profile &&
                    profile.education.length > 1 &&
                    !["date", "month", "time", "datetime-local", "number"].includes(
                      field.inputType
                    ) && (
                      <select
                        onChange={(e) => {
                          const edu = profile.education.find(
                            (x) => x.id === e.target.value
                          );
                          if (!edu) return;
                          onUpdateMatch(field.id, {
                            value: `${edu.degree} in ${edu.field}, ${edu.institution}`,
                            source: `education (${edu.institution})`,
                            approved: true,
                          });
                        }}
                        className="w-full rounded border border-slate-200 px-2 py-1 text-[11px] bg-slate-50"
                      >
                        <option value="">Switch education record...</option>
                        {profile.education.map((edu) => (
                          <option key={edu.id} value={edu.id}>
                            {edu.degree} — {edu.institution}
                          </option>
                        ))}
                      </select>
                    )}

                  {cls?.category === "experience" &&
                    profile &&
                    profile.experience.length > 1 &&
                    !["date", "month", "time", "datetime-local", "number"].includes(
                      field.inputType
                    ) && (
                      <select
                        onChange={(e) => {
                          const exp = profile.experience.find(
                            (x) => x.id === e.target.value
                          );
                          if (!exp) return;
                          onUpdateMatch(field.id, {
                            value: `${exp.position} at ${exp.organization}: ${exp.description}`,
                            source: `experience (${exp.organization})`,
                            approved: true,
                          });
                        }}
                        className="w-full rounded border border-slate-200 px-2 py-1 text-[11px] bg-slate-50"
                      >
                        <option value="">Switch experience record...</option>
                        {profile.experience.map((exp) => (
                          <option key={exp.id} value={exp.id}>
                            {exp.position} @ {exp.organization}
                          </option>
                        ))}
                      </select>
                    )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={filling || approvedCount === 0}
            onClick={handleFillApproved}
            className="w-full py-2.5 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-emerald-700 transition disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>
              {filling
                ? "Filling Approved Fields..."
                : `Fill Approved Fields (${approvedCount})`}
            </span>
          </button>
        </>
      )}
    </div>
  );
}
