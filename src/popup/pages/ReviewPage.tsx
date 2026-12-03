import React, { useState } from "react";
import {
  Sparkles,
  Play,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { generateApplicationAnswer } from "../../ai/answer-generator";
import { documentService } from "../../documents/document.service";
import { historyRepository } from "../../database/history.repository";
import { learnedMappingsRepository } from "../../database/learned-mappings.repository";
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

interface ReviewPageProps {
  url: string;
  pageTitle: string;
  fields: DetectedField[];
  classifications: ClassifiedField[];
  matches: FieldMatch[];
  profile: UserProfile | null;
  analysing: boolean;
  onAnalyse: () => Promise<void>;
  onUpdateMatch: (fieldId: string, patch: Partial<FieldMatch>) => void;
}

/**
 * Review & Fill screen allowing users to inspect, edit, exclude, switch records/documents,
 * generate AI answers, approve filling, and view post-fill verification counts.
 */
export function ReviewPage({
  url,
  pageTitle,
  fields,
  classifications,
  matches,
  profile,
  analysing,
  onAnalyse,
  onUpdateMatch,
}: ReviewPageProps): React.ReactElement {
  const [filling, setFilling] = useState(false);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [answerLength, setAnswerLength] = useState<AnswerLength>("medium");
  const [fillResult, setFillResult] = useState<FillResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const classMap = new Map(classifications.map((c) => [c.fieldId, c]));
  const matchMap = new Map(matches.map((m) => [m.fieldId, m]));

  /**
   * Generates a factual AI answer for an open-ended application question field.
   */
  async function handleGenerateAnswer(field: DetectedField): Promise<void> {
    if (!profile) return;
    setError(null);
    setGeneratingId(field.id);
    try {
      const settings = await settingsService.getSettings();
      const length = answerLength || settings.defaultAnswerLength;
      const answer = await generateApplicationAnswer({
        question: field.label,
        profile,
        length,
        context: [pageTitle, field.context].filter(Boolean).join(" · "),
      });
      onUpdateMatch(field.id, {
        value: answer,
        status: "matched",
        approved: true,
        source: `AI (${length})`,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to generate AI answer."
      );
    } finally {
      setGeneratingId(null);
    }
  }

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
   * Serializes approved file documents, sends FILL_FIELDS to the active tab,
   * saves any user-edited non-consent mappings per domain, logs history,
   * and displays the verification summary.
   */
  async function handleFillApproved(): Promise<void> {
    setError(null);
    setFilling(true);
    setFillResult(null);

    try {
      const approved = matches.filter((m) => m.approved);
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

      // Persist per-domain learned mappings for user-edited/custom non-consent fields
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
      await historyRepository.addEntry({
        url: url || "unknown",
        pageTitle: pageTitle || "Untitled page",
        totalFields: fields.length,
        filledCount: response.data.success,
        failedCount: response.data.failed,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to fill fields.");
    } finally {
      setFilling(false);
    }
  }

  if (fields.length === 0) {
    return (
      <div className="text-center py-8 space-y-3">
        <p className="text-xs text-slate-500">
          No webpage analysed yet. Click below to inspect the active tab.
        </p>
        <button
          type="button"
          disabled={analysing}
          onClick={onAnalyse}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{analysing ? "Analysing..." : "Analyse Webpage"}</span>
        </button>
      </div>
    );
  }

  const approvedCount = matches.filter((m) => m.approved).length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-800 truncate">
            {pageTitle || "Active Webpage"}
          </div>
          <div className="text-[11px] text-slate-500">
            {fields.length} detected · {approvedCount} approved
          </div>
        </div>
        <button
          type="button"
          disabled={analysing}
          onClick={onAnalyse}
          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white text-[11px] text-slate-700 hover:bg-slate-100"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Re-analyse</span>
        </button>
      </div>

      {error && (
        <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2">
          {error}
        </div>
      )}

      {fillResult && (
        <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-2.5 space-y-1.5 text-xs">
          <div className="font-semibold text-emerald-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>
              Verification: {fillResult.success} filled, {fillResult.failed} failed
            </span>
          </div>
          {fillResult.details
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

      <div className="space-y-2">
        {fields.map((field) => {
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
                      onUpdateMatch(field.id, { approved: e.target.checked })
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
                  Source: <strong className="text-slate-700">{match.source}</strong>
                </span>
                <span>Confidence: {Math.round(match.confidence * 100)}%</span>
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
                  type="text"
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
                profile.education.length > 1 && (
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
                profile.experience.length > 1 && (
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
    </div>
  );
}
