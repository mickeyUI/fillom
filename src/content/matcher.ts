import type {
  ClassifiedField,
  DetectedField,
  DocumentCategory,
  FieldMatch,
  UserProfile,
} from "../shared/types";

const MONTH_NAMES: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

/**
 * Formats a raw date string (ISO date, year-month, month-name+year, or bare year)
 * to match a target HTML input type ("date", "month", or "number" year).
 */
function formatDateForInputType(
  raw: string | undefined,
  inputType: string
): string | null {
  const trimmed = raw?.trim();
  if (!trimmed || /^(present|current|now|ongoing)$/i.test(trimmed)) {
    return null;
  }

  let year: string | undefined;
  let month: string | undefined;
  let day: string | undefined;

  const isoFull = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  const isoYearMonth = trimmed.match(/^(\d{4})-(\d{1,2})$/);
  const bareYear = trimmed.match(/^((?:19|20)\d{2})$/);
  const monthNameYear = trimmed.match(
    /^([a-zA-Z]+)\s*,?\s*((?:19|20)\d{2})$/
  );

  if (isoFull) {
    year = isoFull[1];
    month = isoFull[2].padStart(2, "0");
    day = isoFull[3].padStart(2, "0");
  } else if (isoYearMonth) {
    year = isoYearMonth[1];
    month = isoYearMonth[2].padStart(2, "0");
  } else if (bareYear) {
    year = bareYear[1];
  } else if (monthNameYear) {
    const mapped = MONTH_NAMES[monthNameYear[1].toLowerCase()];
    if (mapped) {
      year = monthNameYear[2];
      month = mapped;
    }
  } else {
    const parsed = Date.parse(trimmed);
    if (!Number.isNaN(parsed)) {
      const dt = new Date(parsed);
      year = String(dt.getUTCFullYear());
      month = String(dt.getUTCMonth() + 1).padStart(2, "0");
      day = String(dt.getUTCDate()).padStart(2, "0");
    }
  }

  if (!year) return null;

  if (inputType === "number") return year;
  if (inputType === "month") return month ? `${year}-${month}` : null;
  if (inputType === "date") {
    return month && day ? `${year}-${month}-${day}` : null;
  }
  return trimmed;
}

/**
 * Checks whether a candidate string satisfies strict browser constraints for
 * temporal and numeric input types.
 */
function isCompatibleWithInputType(value: string, inputType: string): boolean {
  const v = value.trim();
  if (!v) return false;
  switch (inputType) {
    case "date":
      return /^\d{4}-\d{2}-\d{2}$/.test(v);
    case "month":
      return /^\d{4}-\d{2}$/.test(v);
    case "time":
      return /^\d{2}:\d{2}(:\d{2})?$/.test(v);
    case "datetime-local":
      return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v);
    case "number":
      return !Number.isNaN(Number(v));
    default:
      return true;
  }
}

/**
 * Computes total years of work experience from profile experience entries
 * that have parseable startDate/endDate values. Returns null if none can be computed.
 */
function computeYearsOfExperience(
  experiences: UserProfile["experience"]
): number | null {
  if (!experiences.length) return null;
  let totalMonths = 0;
  let parsedAny = false;

  for (const exp of experiences) {
    if (!exp.startDate) continue;
    const start = Date.parse(exp.startDate);
    if (Number.isNaN(start)) continue;

    const endRaw = exp.endDate?.trim();
    const end =
      !endRaw || /present|current|now/i.test(endRaw)
        ? Date.now()
        : Date.parse(endRaw);
    if (Number.isNaN(end) || end < start) continue;

    const months = (end - start) / (1000 * 60 * 60 * 24 * 30.4375);
    totalMonths += months;
    parsedAny = true;
  }

  if (!parsedAny) return null;
  return Math.max(0, Math.round(totalMonths / 12));
}

/**
 * Splits a full name into first and last name components for forms with separate inputs.
 */
function splitName(fullName: string): { first: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: "", last: "" };
  if (parts.length === 1) return { first: parts[0], last: "" };
  return {
    first: parts[0],
    last: parts.slice(1).join(" "),
  };
}

/**
 * Picks the best matching document category for a file input based on its label/name.
 */
function inferDocumentCategory(field: DetectedField): DocumentCategory {
  const text = `${field.label} ${field.name ?? ""}`.toLowerCase();
  if (/photo|picture|avatar|headshot|image/.test(text)) {
    return "profile_picture";
  }
  if (/transcript|grade|academic/.test(text)) {
    return "transcript";
  }
  if (/certificat|license/.test(text)) {
    return "certificate";
  }
  if (/recommend|reference/.test(text)) {
    return "recommendation";
  }
  return "resume";
}

/**
 * Checks whether a candidate string matches any option label in a select/radio option list.
 */
function matchesOptionList(candidate: string, options: string[]): boolean {
  const target = candidate.trim().toLowerCase();
  if (!target) return false;
  return options.some((opt) => {
    const optLow = opt.trim().toLowerCase();
    if (!optLow) return false;
    return (
      optLow === target ||
      optLow.includes(target) ||
      target.includes(optLow) ||
      (target.startsWith("+") && optLow.includes(target))
    );
  });
}

/**
 * Normalizes a degree string (e.g. "B.Sc." -> "Bachelor's degree") against select options.
 */
function matchDegreeToOptions(rawDegree: string, options?: string[]): string {
  if (!options || options.length === 0) return rawDegree;
  if (matchesOptionList(rawDegree, options)) return rawDegree;

  const lower = rawDegree.toLowerCase();
  const synPatterns: [RegExp, RegExp][] = [
    [/\b(b\.?s\.?c?|b\.?a\.?|b\.?eng|b\.?tech|bachelor)/i, /bachelor/i],
    [/\b(m\.?s\.?c?|m\.?a\.?|m\.?eng|m\.?b\.?a|master)/i, /master/i],
    [/\b(ph\.?d|doctor|doctorate)/i, /doctor/i],
    [/\b(high\s*school|secondary|diploma|ged)/i, /high\s*school|secondary/i],
  ];

  for (const [inputRe, optRe] of synPatterns) {
    if (inputRe.test(lower)) {
      const hit = options.find((o) => optRe.test(o));
      if (hit) return hit;
    }
  }
  return rawDegree;
}

/**
 * Matches a single classified webpage field against the user's saved profile.
 * Never invents values, never auto-approves consent checkboxes, and never puts
 * incompatible prose into switches, number inputs, or fixed-option controls.
 */
export function matchFieldToProfile(
  field: DetectedField,
  classification: ClassifiedField,
  profile: UserProfile
): FieldMatch {
  const labelLower = `${field.label} ${field.name ?? ""}`.toLowerCase();
  const baseConfidence = classification.confidence;

  // Handle boolean switches and single toggles before category prose matching
  if (
    field.inputType === "switch" ||
    (field.inputType === "checkbox" &&
      classification.category !== "consent" &&
      classification.category !== "skills" &&
      (!field.options || field.options.length <= 1))
  ) {
    if (/currently\s*employed|are\s*you\s*(currently\s*)?employed/i.test(labelLower)) {
      const hasExplicitCurrent = profile.experience.some(
        (e) => e.endDate && /present|current|now/i.test(e.endDate)
      );
      if (hasExplicitCurrent) {
        return {
          fieldId: field.id,
          value: "true",
          source: "experience (current)",
          confidence: 0.9,
          status: "matched",
          approved: true,
        };
      }
    }
    return {
      fieldId: field.id,
      value: null,
      source: "Toggle review",
      confidence: baseConfidence,
      status: "needs_review",
      approved: false,
    };
  }

  switch (classification.category) {
    case "consent":
      return {
        fieldId: field.id,
        value: null,
        source: "Never auto-accepted",
        confidence: baseConfidence,
        status: "needs_review",
        approved: false,
      };

    case "full_name": {
      const full = profile.personal.fullName.trim();
      if (!full) {
        return {
          fieldId: field.id,
          value: null,
          source: "personal.fullName",
          confidence: baseConfidence,
          status: "missing",
          approved: false,
        };
      }
      const { first, last } = splitName(full);
      if (/first\s*name|given\s*name/.test(labelLower)) {
        return {
          fieldId: field.id,
          value: first,
          source: "personal.fullName (first)",
          confidence: baseConfidence,
          status: "matched",
          approved: true,
        };
      }
      if (/last\s*name|surname|family\s*name/.test(labelLower)) {
        return {
          fieldId: field.id,
          value: last || null,
          source: "personal.fullName (last)",
          confidence: baseConfidence,
          status: last ? "matched" : "missing",
          approved: Boolean(last),
        };
      }
      return {
        fieldId: field.id,
        value: full,
        source: "personal.fullName",
        confidence: baseConfidence,
        status: "matched",
        approved: true,
      };
    }

    case "email": {
      const val = profile.personal.email.trim();
      return {
        fieldId: field.id,
        value: val || null,
        source: "personal.email",
        confidence: baseConfidence,
        status: val ? "matched" : "missing",
        approved: Boolean(val),
      };
    }

    case "phone": {
      const phone = profile.personal.phone.trim();
      const isCountryCode =
        /\b(country\s*code|dial\s*code|calling\s*code|phone.*code|country)\b/i.test(
          labelLower
        ) ||
        field.tagName === "select" ||
        field.inputType === "custom-select" ||
        field.isAutocomplete;
      if (isCountryCode) {
        const savedCode = profile.personal.phoneCountryCode?.trim();
        const dialMatch = phone.match(/^\+\d{1,4}/);
        const val =
          savedCode || dialMatch?.[0] || profile.personal.country.trim();
        return {
          fieldId: field.id,
          value: val || null,
          source: savedCode
            ? "personal.phoneCountryCode"
            : dialMatch
              ? "personal.phone (code)"
              : "personal.country",
          confidence: baseConfidence,
          status: val ? "matched" : "missing",
          approved: Boolean(val),
        };
      }
      return {
        fieldId: field.id,
        value: phone || null,
        source: "personal.phone",
        confidence: baseConfidence,
        status: phone ? "matched" : "missing",
        approved: Boolean(phone),
      };
    }

    case "address": {
      const isCountry = /\bcountry\b/.test(labelLower);
      const val = isCountry
        ? profile.personal.country.trim()
        : (profile.personal.address ?? profile.personal.country).trim();
      return {
        fieldId: field.id,
        value: val || null,
        source: isCountry ? "personal.country" : "personal.address",
        confidence: baseConfidence,
        status: val ? "matched" : "missing",
        approved: Boolean(val),
      };
    }

    case "date_of_birth": {
      const raw = profile.personal.dateOfBirth?.trim() ?? "";
      const val =
        field.inputType === "date" ||
        field.inputType === "month" ||
        field.inputType === "number"
          ? (formatDateForInputType(raw, field.inputType) ?? "")
          : raw;
      return {
        fieldId: field.id,
        value: val || null,
        source: "personal.dateOfBirth",
        confidence: baseConfidence,
        status: val ? "matched" : "missing",
        approved: Boolean(val),
      };
    }

    case "social_links": {
      let val = "";
      let source = "personal.portfolio";
      if (/linkedin/.test(labelLower)) {
        val = profile.personal.linkedin?.trim() ?? "";
        source = "personal.linkedin";
      } else if (/github/.test(labelLower)) {
        val = profile.personal.github?.trim() ?? "";
        source = "personal.github";
      } else {
        val =
          profile.personal.portfolio?.trim() ||
          profile.personal.linkedin?.trim() ||
          profile.personal.github?.trim() ||
          "";
      }
      return {
        fieldId: field.id,
        value: val || null,
        source,
        confidence: baseConfidence,
        status: val ? "matched" : "missing",
        approved: Boolean(val),
      };
    }

    case "skills": {
      const skillNames = profile.skills.map((s) => s.name).filter(Boolean);
      if (skillNames.length === 0) {
        return {
          fieldId: field.id,
          value: null,
          source: "skills",
          confidence: baseConfidence,
          status: "missing",
          approved: false,
        };
      }
      const isListTarget =
        field.isTagInput ||
        field.inputType === "select-multiple" ||
        field.inputType === "checkbox";
      return {
        fieldId: field.id,
        value: isListTarget ? skillNames : skillNames.join(", "),
        source: `skills (${skillNames.length})`,
        confidence: baseConfidence,
        status: "matched",
        approved: true,
      };
    }

    case "education": {
      const primary = profile.education[0];
      if (!primary) {
        return {
          fieldId: field.id,
          value: null,
          source: "education",
          confidence: baseConfidence,
          status: "missing",
          approved: false,
        };
      }
      let val = "";
      if (/start\s*date|from\s*date|\bstart\b/i.test(labelLower)) {
        val = formatDateForInputType(primary.startDate, field.inputType) ?? "";
      } else if (
        /graduation|end\s*date|to\s*date|\bend\b|\bmonth\b|\byear\b/i.test(
          labelLower
        ) ||
        field.inputType === "date" ||
        field.inputType === "month" ||
        field.inputType === "number"
      ) {
        val = formatDateForInputType(primary.endDate, field.inputType) ?? "";
      } else if (/university|college|school|institution/.test(labelLower)) {
        val = primary.institution;
      } else if (/degree/.test(labelLower)) {
        val = matchDegreeToOptions(primary.degree, field.options);
      } else if (/major|field/.test(labelLower)) {
        val = primary.field;
      } else if (/gpa/.test(labelLower)) {
        val = primary.gpa ?? "";
      } else if (
        field.inputType !== "time" &&
        field.inputType !== "datetime-local"
      ) {
        val = primary.field
          ? `${primary.degree} in ${primary.field}, ${primary.institution}`.trim()
          : `${primary.degree}, ${primary.institution}`.trim();
      }
      return {
        fieldId: field.id,
        value: val || null,
        source: `education[0] (${primary.institution})`,
        confidence: baseConfidence,
        status: val ? "matched" : "missing",
        approved: Boolean(val),
      };
    }

    case "experience": {
      const isYearsField =
        field.inputType === "number" ||
        /\byears?\s*(of)?\s*experience\b|\bexperience\s*years?\b/i.test(
          labelLower
        );
      if (isYearsField) {
        const years = computeYearsOfExperience(profile.experience);
        return {
          fieldId: field.id,
          value: years !== null ? String(years) : null,
          source: "experience (years)",
          confidence: baseConfidence,
          status: years !== null ? "matched" : "missing",
          approved: years !== null,
        };
      }

      const primary = profile.experience[0];
      if (!primary) {
        return {
          fieldId: field.id,
          value: null,
          source: "experience",
          confidence: baseConfidence,
          status: "missing",
          approved: false,
        };
      }
      let val = "";
      if (/start\s*date|from\s*date|\bstart\b/i.test(labelLower)) {
        val = formatDateForInputType(primary.startDate, field.inputType) ?? "";
      } else if (/end\s*date|to\s*date|\bend\b/i.test(labelLower)) {
        val = formatDateForInputType(primary.endDate, field.inputType) ?? "";
      } else if (/company|employer|organization/.test(labelLower)) {
        val = primary.organization;
      } else if (/title|position|role/.test(labelLower)) {
        val = primary.position;
      } else if (
        ![
          "date",
          "month",
          "time",
          "datetime-local",
          "number",
        ].includes(field.inputType)
      ) {
        val = `${primary.position} at ${primary.organization}: ${primary.description}`;
      }
      return {
        fieldId: field.id,
        value: val || null,
        source: `experience[0] (${primary.organization})`,
        confidence: baseConfidence,
        status: val ? "matched" : "missing",
        approved: Boolean(val),
      };
    }

    case "projects": {
      const primary = profile.projects[0];
      if (!primary) {
        return {
          fieldId: field.id,
          value: null,
          source: "projects",
          confidence: baseConfidence,
          status: "missing",
          approved: false,
        };
      }
      const val = `${primary.name}: ${primary.description}`;
      return {
        fieldId: field.id,
        value: val,
        source: `projects[0] (${primary.name})`,
        confidence: baseConfidence,
        status: "matched",
        approved: true,
      };
    }

    case "certifications": {
      const names = profile.certifications.map((c) => c.name).filter(Boolean);
      return {
        fieldId: field.id,
        value: names.length > 0 ? names.join(", ") : null,
        source: "certifications",
        confidence: baseConfidence,
        status: names.length > 0 ? "matched" : "missing",
        approved: names.length > 0,
      };
    }

    case "document_upload": {
      const desiredCat = inferDocumentCategory(field);
      const matchingDoc =
        profile.documents.find((d) => d.category === desiredCat) ??
        profile.documents.find((d) => d.category === "resume");
      return {
        fieldId: field.id,
        value: matchingDoc ? matchingDoc.name : null,
        documentId: matchingDoc?.id,
        source: matchingDoc ? `documents (${matchingDoc.category})` : `documents (${desiredCat})`,
        confidence: matchingDoc ? 0.92 : 0.4,
        status: matchingDoc ? "matched" : "missing",
        approved: Boolean(matchingDoc),
      };
    }

    case "application_question":
      return {
        fieldId: field.id,
        value: null,
        source: "AI Answer Generator",
        confidence: baseConfidence,
        status: "needs_review",
        approved: false,
      };

    default:
      return {
        fieldId: field.id,
        value: null,
        source: "Unmatched",
        confidence: baseConfidence,
        status: "missing",
        approved: false,
      };
  }
}

import type { LearnedMappingRow } from "../database/db";
import { normalizeFieldLabel } from "../database/learned-mappings.repository";

/**
 * Matches all classified fields against the user's saved profile,
 * applying any per-domain learned mappings (except for consent fields).
 */
export function matchAllFields(
  fields: DetectedField[],
  classifications: ClassifiedField[],
  profile: UserProfile,
  learnedMappings?: Map<string, LearnedMappingRow>
): FieldMatch[] {
  const classMap = new Map(classifications.map((c) => [c.fieldId, c]));
  return fields.map((field) => {
    const cls = classMap.get(field.id) ?? {
      fieldId: field.id,
      category: "unknown" as const,
      expectedFormat: "text",
      confidence: 0,
    };
    let baseMatch = matchFieldToProfile(field, cls, profile);

    // Ensure fixed-option select/radio controls only auto-match if at least one option fits
    const isFixedChoice =
      (field.inputType === "radio" ||
        field.inputType === "select-one" ||
        field.inputType === "select-multiple") &&
      field.options &&
      field.options.length > 0;

    if (isFixedChoice && baseMatch.value !== null) {
      const candidates = Array.isArray(baseMatch.value)
        ? baseMatch.value
        : [baseMatch.value];
      const hasOptionHit = candidates.some((c) =>
        matchesOptionList(c, field.options!)
      );
      if (!hasOptionHit) {
        baseMatch = {
          fieldId: field.id,
          value: null,
          source: "Needs selection",
          confidence: baseMatch.confidence,
          status: "needs_review",
          approved: false,
        };
      }
    }

    if (
      typeof baseMatch.value === "string" &&
      !isCompatibleWithInputType(baseMatch.value, field.inputType)
    ) {
      baseMatch = {
        fieldId: field.id,
        value: null,
        source: "Needs format",
        confidence: baseMatch.confidence,
        status: "needs_review",
        approved: false,
      };
    }

    if (
      cls.category !== "consent" &&
      cls.category !== "document_upload" &&
      learnedMappings &&
      (baseMatch.status === "missing" || baseMatch.status === "needs_review")
    ) {
      const learned = learnedMappings.get(normalizeFieldLabel(field.label));
      if (learned) {
        const learnedCandidates = Array.isArray(learned.value)
          ? learned.value
          : [learned.value];
        const learnedFits =
          (!isFixedChoice ||
            learnedCandidates.some((c) => matchesOptionList(c, field.options!))) &&
          (typeof learned.value !== "string" ||
            isCompatibleWithInputType(learned.value, field.inputType));
        if (learnedFits) {
          return {
            fieldId: field.id,
            value: learned.value,
            source: `Learned (${learned.hostname})`,
            confidence: 0.9,
            status: "matched",
            approved: true,
          };
        }
      }
    }

    return baseMatch;
  });
}
