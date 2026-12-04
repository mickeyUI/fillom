/**
 * Serialized form field descriptor extracted from the active webpage DOM.
 * Note: `element` is omitted when passing across extension messaging boundaries,
 * while in-page content scripts may attach a live HTMLElement reference.
 */
export interface DetectedField {
  id: string;
  element?: HTMLElement;
  tagName: string;
  inputType: string;
  label: string;
  placeholder?: string;
  name?: string;
  required: boolean;
  options?: string[];
  context?: string;
  isTagInput?: boolean;
  isAutocomplete?: boolean;
  isCommaSeparated?: boolean;
  maxLength?: number;
}

/**
 * Semantic categories a detected webpage field can be classified into.
 */
export type FieldCategory =
  | "full_name"
  | "email"
  | "phone"
  | "address"
  | "date_of_birth"
  | "education"
  | "skills"
  | "experience"
  | "projects"
  | "certifications"
  | "social_links"
  | "document_upload"
  | "application_question"
  | "consent"
  | "unknown";

/**
 * Output of the deterministic or LLM-based field classifier.
 */
export interface ClassifiedField {
  fieldId: string;
  category: FieldCategory;
  expectedFormat: string;
  confidence: number;
  suggestedProfileSource?: string;
}

/**
 * Proposed match between a webpage field and a value from the user's profile.
 */
export interface FieldMatch {
  fieldId: string;
  value: string | string[] | null;
  documentId?: string;
  source: string;
  confidence: number;
  status: "matched" | "missing" | "needs_review";
  approved?: boolean;
  autoFilled?: boolean;
}

/**
 * Per-field verification outcome after attempting to autofill the page.
 */
export interface FieldFillDetail {
  fieldId: string;
  label: string;
  success: boolean;
  verified: boolean;
  actualValue?: string;
  error?: string;
  requiresManualFallback?: boolean;
}

/**
 * Aggregate result returned after filling approved fields on a webpage.
 */
export interface FillResult {
  success: number;
  failed: number;
  details: FieldFillDetail[];
}

/**
 * Historical record of an autofill run stored for the History screen.
 */
export interface AutofillHistoryEntry {
  id: string;
  url: string;
  pageTitle: string;
  timestamp: string;
  totalFields: number;
  filledCount: number;
  failedCount: number;
}
