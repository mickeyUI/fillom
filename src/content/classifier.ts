import type {
  ClassifiedField,
  DetectedField,
  FieldCategory,
} from "../shared/types";

interface ClassificationRule {
  category: FieldCategory;
  pattern: RegExp;
  expectedFormat: string;
  confidence: number;
  suggestedProfileSource: string;
}

const DETERMINISTIC_RULES: ClassificationRule[] = [
  {
    category: "consent",
    pattern:
      /\b(agree|consent|privacy|terms|declare|acknowledge|certify|authorize|gdpr)\b/i,
    expectedFormat: "boolean",
    confidence: 0.95,
    suggestedProfileSource: "none",
  },
  {
    category: "email",
    pattern: /\b(e-?mail|email\s*address)\b/i,
    expectedFormat: "email",
    confidence: 0.96,
    suggestedProfileSource: "personal.email",
  },
  {
    category: "phone",
    pattern: /\b(phone|mobile|cell|telephone|tel|contact\s*number)\b/i,
    expectedFormat: "phone",
    confidence: 0.94,
    suggestedProfileSource: "personal.phone",
  },
  {
    category: "date_of_birth",
    pattern: /\b(date\s*of\s*birth|dob|birth\s*date|birthday)\b/i,
    expectedFormat: "date",
    confidence: 0.94,
    suggestedProfileSource: "personal.dateOfBirth",
  },
  {
    category: "social_links",
    pattern: /\b(linkedin|github|portfolio|website|personal\s*site|url)\b/i,
    expectedFormat: "url",
    confidence: 0.92,
    suggestedProfileSource: "personal.links",
  },
  {
    category: "address",
    pattern:
      /\b(address|street|country|city|state|province|postal|zip|location)\b/i,
    expectedFormat: "text",
    confidence: 0.88,
    suggestedProfileSource: "personal.address",
  },
  {
    category: "full_name",
    pattern:
      /\b(full\s*name|first\s*name|last\s*name|given\s*name|surname|family\s*name|your\s*name|name)\b/i,
    expectedFormat: "text",
    confidence: 0.86,
    suggestedProfileSource: "personal.fullName",
  },
  {
    category: "skills",
    pattern: /\b(skills?|tech\s*stack|technologies|tools|frameworks?)\b/i,
    expectedFormat: "list",
    confidence: 0.9,
    suggestedProfileSource: "skills",
  },
  {
    category: "education",
    pattern:
      /\b(university|college|school|institution|degree|major|field\s*of\s*study|gpa|education)\b/i,
    expectedFormat: "text",
    confidence: 0.88,
    suggestedProfileSource: "education",
  },
  {
    category: "experience",
    pattern:
      /\b(company|employer|organization|job\s*title|position|current\s*role|work\s*experience|experience)\b/i,
    expectedFormat: "text",
    confidence: 0.85,
    suggestedProfileSource: "experience",
  },
  {
    category: "projects",
    pattern: /\b(projects?|notable\s*work)\b/i,
    expectedFormat: "text",
    confidence: 0.84,
    suggestedProfileSource: "projects",
  },
  {
    category: "certifications",
    pattern: /\b(certifications?|licenses?|credentials?)\b/i,
    expectedFormat: "text",
    confidence: 0.86,
    suggestedProfileSource: "certifications",
  },
];

/**
 * Classifies a single DetectedField using deterministic heuristics first.
 * Returns low-confidence "unknown" when LLM fallback is warranted.
 */
export function classifyFieldDeterministic(
  field: DetectedField
): ClassifiedField {
  if (field.inputType === "file") {
    return {
      fieldId: field.id,
      category: "document_upload",
      expectedFormat: "file",
      confidence: 0.98,
      suggestedProfileSource: "documents",
    };
  }

  if (field.inputType === "email") {
    return {
      fieldId: field.id,
      category: "email",
      expectedFormat: "email",
      confidence: 0.98,
      suggestedProfileSource: "personal.email",
    };
  }

  if (field.inputType === "tel") {
    return {
      fieldId: field.id,
      category: "phone",
      expectedFormat: "phone",
      confidence: 0.96,
      suggestedProfileSource: "personal.phone",
    };
  }

  const textToInspect = [
    field.label,
    field.name,
    field.placeholder,
    field.context,
  ]
    .filter(Boolean)
    .join(" ");

  for (const rule of DETERMINISTIC_RULES) {
    if (rule.pattern.test(textToInspect)) {
      return {
        fieldId: field.id,
        category: rule.category,
        expectedFormat: rule.expectedFormat,
        confidence: rule.confidence,
        suggestedProfileSource: rule.suggestedProfileSource,
      };
    }
  }

  const isOpenTextControl =
    field.tagName === "textarea" ||
    ["text", "search", "textbox", "custom"].includes(field.inputType);

  if (
    field.tagName === "textarea" ||
    (isOpenTextControl &&
      /\b(why|tell\s*us|describe|explain|how|what|cover\s*letter|motivation)\b|\?/i.test(
        field.label
      ))
  ) {
    return {
      fieldId: field.id,
      category: "application_question",
      expectedFormat: "long_text",
      confidence: 0.82,
      suggestedProfileSource: "ai_answer",
    };
  }

  return {
    fieldId: field.id,
    category: "unknown",
    expectedFormat: field.inputType || "text",
    confidence: 0.25,
  };
}

/**
 * Runs deterministic classification over all detected fields.
 */
export function classifyFieldsDeterministic(
  fields: DetectedField[]
): ClassifiedField[] {
  return fields.map(classifyFieldDeterministic);
}
