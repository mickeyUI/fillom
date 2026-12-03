import React, { useState } from "react";
import { Upload, AlertTriangle, CheckCircle2, FileText } from "lucide-react";
import { extractDocumentText } from "../../documents/parsers";
import {
  extractCVWithReview,
  type CVExtractionReview,
} from "../../ai/cv-extractor";
import { profileService } from "../profile.service";
import { documentRepository } from "../../database/document.repository";
import { DEFAULT_PROFILE_ID } from "../../database/profile.repository";
import type { UserProfile } from "../../shared/types";

interface CVImportModalProps {
  existingProfile: UserProfile;
  onImported: () => Promise<void>;
}

/**
 * Interactive CV upload and extraction review panel.
 * Preserves the original CV file in IndexedDB and lets users approve
 * extracted records before merging them into their profile.
 */
export function CVImportPanel({
  existingProfile,
  onImported,
}: CVImportModalProps): React.ReactElement {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<CVExtractionReview | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>("");

  const [mergePersonal, setMergePersonal] = useState(true);
  const [selectedEduIds, setSelectedEduIds] = useState<Set<string>>(new Set());
  const [selectedSkillIds, setSelectedSkillIds] = useState<Set<string>>(
    new Set()
  );
  const [selectedExpIds, setSelectedExpIds] = useState<Set<string>>(new Set());
  const [selectedProjIds, setSelectedProjIds] = useState<Set<string>>(
    new Set()
  );
  const [selectedCertIds, setSelectedCertIds] = useState<Set<string>>(
    new Set()
  );

  /**
   * Handles CV file selection: saves the original document, extracts text,
   * runs LLM parsing, and initializes non-duplicate selections for review.
   */
  async function handleFileSelect(
    e: React.ChangeEvent<HTMLInputElement>
  ): Promise<void> {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setLoading(true);
    setUploadedFileName(file.name);

    try {
      // Preserve the original resume in the document library
      await documentRepository.saveDocument(DEFAULT_PROFILE_ID, {
        name: file.name,
        category: "resume",
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        blob: file,
      });

      const text = await extractDocumentText(file);
      const result = await extractCVWithReview(text, existingProfile);

      setReview(result);
      setSelectedEduIds(
        new Set(
          result.extracted.education
            .filter((x) => !result.duplicateEducationIds.has(x.id))
            .map((x) => x.id)
        )
      );
      setSelectedSkillIds(
        new Set(
          result.extracted.skills
            .filter((x) => !result.duplicateSkillIds.has(x.id))
            .map((x) => x.id)
        )
      );
      setSelectedExpIds(
        new Set(
          result.extracted.experience
            .filter((x) => !result.duplicateExperienceIds.has(x.id))
            .map((x) => x.id)
        )
      );
      setSelectedProjIds(
        new Set(
          result.extracted.projects
            .filter((x) => !result.duplicateProjectIds.has(x.id))
            .map((x) => x.id)
        )
      );
      setSelectedCertIds(
        new Set(
          result.extracted.certifications
            .filter((x) => !result.duplicateCertificationIds.has(x.id))
            .map((x) => x.id)
        )
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to parse CV.");
    } finally {
      setLoading(false);
    }
  }

  /**
   * Toggles a record ID inside a React state Set.
   */
  function toggleId(
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    id: string
  ): void {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /**
   * Commits approved extracted records into IndexedDB without overwriting
   * existing non-empty personal fields.
   */
  async function handleConfirmImport(): Promise<void> {
    if (!review) return;
    setLoading(true);
    try {
      if (mergePersonal) {
        const cur = existingProfile.personal;
        const ext = review.extracted.personal;
        await profileService.savePersonal({
          ...cur,
          fullName: cur.fullName.trim() || ext.fullName,
          email: cur.email.trim() || ext.email,
          phone: cur.phone.trim() || ext.phone,
          country: cur.country.trim() || ext.country,
          address: cur.address?.trim() || ext.address,
          dateOfBirth: cur.dateOfBirth?.trim() || ext.dateOfBirth,
          linkedin: cur.linkedin?.trim() || ext.linkedin,
          github: cur.github?.trim() || ext.github,
          portfolio: cur.portfolio?.trim() || ext.portfolio,
        });
      }

      for (const edu of review.extracted.education) {
        if (selectedEduIds.has(edu.id)) await profileService.saveEducation(edu);
      }
      for (const skill of review.extracted.skills) {
        if (selectedSkillIds.has(skill.id)) await profileService.saveSkill(skill);
      }
      for (const exp of review.extracted.experience) {
        if (selectedExpIds.has(exp.id)) await profileService.saveExperience(exp);
      }
      for (const proj of review.extracted.projects) {
        if (selectedProjIds.has(proj.id)) await profileService.saveProject(proj);
      }
      for (const cert of review.extracted.certifications) {
        if (selectedCertIds.has(cert.id))
          await profileService.saveCertification(cert);
      }

      setReview(null);
      await onImported();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <FileText className="w-4 h-4 text-indigo-600" />
          <span>Import CV (PDF / DOCX)</span>
        </div>
        <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition">
          <Upload className="w-3.5 h-3.5" />
          <span>{loading ? "Processing..." : "Upload CV"}</span>
          <input
            type="file"
            accept=".pdf,.docx,.txt"
            disabled={loading}
            onChange={handleFileSelect}
            className="hidden"
          />
        </label>
      </div>

      {error && (
        <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2">
          {error}
        </div>
      )}

      {review && (
        <div className="bg-white border border-slate-200 rounded-md p-2.5 space-y-2.5 text-xs">
          <div className="font-semibold text-slate-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Review Extracted Data ({uploadedFileName})</span>
          </div>

          {review.validationWarnings.map((w) => (
            <div
              key={w}
              className="flex items-center gap-1.5 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{w}</span>
            </div>
          ))}

          <label className="flex items-center gap-2 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={mergePersonal}
              onChange={(e) => setMergePersonal(e.target.checked)}
            />
            <span>
              Fill empty personal fields ({review.extracted.personal.fullName || "N/A"},{" "}
              {review.extracted.personal.email || "N/A"})
            </span>
          </label>

          {review.extracted.education.length > 0 && (
            <div>
              <div className="font-medium text-slate-700 mb-1">Education</div>
              {review.extracted.education.map((edu) => {
                const isDup = review.duplicateEducationIds.has(edu.id);
                return (
                  <label
                    key={edu.id}
                    className="flex items-center gap-2 text-[11px] text-slate-600 py-0.5"
                  >
                    <input
                      type="checkbox"
                      checked={selectedEduIds.has(edu.id)}
                      onChange={() => toggleId(setSelectedEduIds, edu.id)}
                    />
                    <span>
                      {edu.degree} {edu.field} — {edu.institution}
                    </span>
                    {isDup && (
                      <span className="text-[10px] px-1.5 py-0.2 bg-amber-100 text-amber-700 rounded">
                        Duplicate
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          )}

          {review.extracted.experience.length > 0 && (
            <div>
              <div className="font-medium text-slate-700 mb-1">Experience</div>
              {review.extracted.experience.map((exp) => {
                const isDup = review.duplicateExperienceIds.has(exp.id);
                return (
                  <label
                    key={exp.id}
                    className="flex items-center gap-2 text-[11px] text-slate-600 py-0.5"
                  >
                    <input
                      type="checkbox"
                      checked={selectedExpIds.has(exp.id)}
                      onChange={() => toggleId(setSelectedExpIds, exp.id)}
                    />
                    <span>
                      {exp.position} @ {exp.organization}
                    </span>
                    {isDup && (
                      <span className="text-[10px] px-1.5 py-0.2 bg-amber-100 text-amber-700 rounded">
                        Duplicate
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          )}

          {review.extracted.skills.length > 0 && (
            <div>
              <div className="font-medium text-slate-700 mb-1">
                Skills ({selectedSkillIds.size}/{review.extracted.skills.length})
              </div>
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                {review.extracted.skills.map((skill) => {
                  const isDup = review.duplicateSkillIds.has(skill.id);
                  return (
                    <label
                      key={skill.id}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] ${
                        isDup
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : "border-slate-200 bg-slate-50 text-slate-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedSkillIds.has(skill.id)}
                        onChange={() => toggleId(setSelectedSkillIds, skill.id)}
                      />
                      <span>{skill.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {review.extracted.projects.length > 0 && (
            <div>
              <div className="font-medium text-slate-700 mb-1">Projects</div>
              {review.extracted.projects.map((proj) => {
                const isDup = review.duplicateProjectIds.has(proj.id);
                return (
                  <label
                    key={proj.id}
                    className="flex items-center gap-2 text-[11px] text-slate-600 py-0.5"
                  >
                    <input
                      type="checkbox"
                      checked={selectedProjIds.has(proj.id)}
                      onChange={() => toggleId(setSelectedProjIds, proj.id)}
                    />
                    <span>{proj.name}</span>
                    {isDup && (
                      <span className="text-[10px] px-1.5 py-0.2 bg-amber-100 text-amber-700 rounded">
                        Duplicate
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setReview(null)}
              className="px-2.5 py-1 rounded text-slate-600 hover:bg-slate-100"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleConfirmImport}
              className="px-3 py-1 rounded bg-emerald-600 text-white font-medium hover:bg-emerald-700"
            >
              Confirm & Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
