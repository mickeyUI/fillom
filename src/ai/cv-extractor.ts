import { openAIProvider } from "./openai-provider";
import type { AIProvider } from "./provider";
import type {
  Certification,
  Education,
  Experience,
  Project,
  Skill,
  UserProfile,
} from "../shared/types";

/**
 * Duplicate flags detected when comparing extracted CV records against an existing profile.
 */
export interface CVExtractionReview {
  extracted: UserProfile;
  duplicateEducationIds: Set<string>;
  duplicateSkillIds: Set<string>;
  duplicateExperienceIds: Set<string>;
  duplicateProjectIds: Set<string>;
  duplicateCertificationIds: Set<string>;
  validationWarnings: string[];
}

/**
 * Normalizes a string for case-insensitive duplicate comparison.
 */
function norm(value?: string): string {
  return (value ?? "").trim().toLowerCase();
}

/**
 * Compares extracted CV data against the user's existing profile to flag duplicates
 * and missing/invalid fields without overwriting existing profile data.
 */
export function buildCVReview(
  extracted: UserProfile,
  existing: UserProfile
): CVExtractionReview {
  const warnings: string[] = [];
  if (!extracted.personal.fullName.trim()) {
    warnings.push("Full name could not be extracted from the CV.");
  }
  if (!extracted.personal.email.trim()) {
    warnings.push("Email address could not be extracted from the CV.");
  }

  const duplicateEducationIds = new Set<string>(
    extracted.education
      .filter((edu: Education) =>
        existing.education.some(
          (ex) =>
            norm(ex.institution) === norm(edu.institution) &&
            norm(ex.degree) === norm(edu.degree)
        )
      )
      .map((e) => e.id)
  );

  const duplicateSkillIds = new Set<string>(
    extracted.skills
      .filter((sk: Skill) =>
        existing.skills.some((ex) => norm(ex.name) === norm(sk.name))
      )
      .map((s) => s.id)
  );

  const duplicateExperienceIds = new Set<string>(
    extracted.experience
      .filter((exp: Experience) =>
        existing.experience.some(
          (ex) =>
            norm(ex.organization) === norm(exp.organization) &&
            norm(ex.position) === norm(exp.position)
        )
      )
      .map((x) => x.id)
  );

  const duplicateProjectIds = new Set<string>(
    extracted.projects
      .filter((proj: Project) =>
        existing.projects.some((ex) => norm(ex.name) === norm(proj.name))
      )
      .map((p) => p.id)
  );

  const duplicateCertificationIds = new Set<string>(
    extracted.certifications
      .filter((cert: Certification) =>
        existing.certifications.some((ex) => norm(ex.name) === norm(cert.name))
      )
      .map((c) => c.id)
  );

  return {
    extracted,
    duplicateEducationIds,
    duplicateSkillIds,
    duplicateExperienceIds,
    duplicateProjectIds,
    duplicateCertificationIds,
    validationWarnings: warnings,
  };
}

/**
 * Runs LLM CV extraction on extracted document text and returns a review object
 * with duplicate detection against the current profile.
 */
export async function extractCVWithReview(
  documentText: string,
  existingProfile: UserProfile,
  provider: AIProvider = openAIProvider
): Promise<CVExtractionReview> {
  if (!documentText.trim()) {
    throw new Error("The uploaded CV appears to contain no readable text.");
  }
  const extracted = await provider.extractCV(documentText);
  return buildCVReview(extracted, existingProfile);
}
