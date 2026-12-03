import Dexie, { type Table } from "dexie";
import type {
  AutofillHistoryEntry,
  Certification,
  DocumentMetadata,
  Education,
  Experience,
  PersonalInfo,
  Project,
  Skill,
} from "../shared/types";

/**
 * Stored profile root row containing personal info and metadata.
 */
export interface ProfileRow {
  id: string;
  personal: PersonalInfo;
  updatedAt: string;
}

export type EducationRow = Education & { profileId: string };
export type SkillRow = Skill & { profileId: string };
export type ExperienceRow = Experience & { profileId: string };
export type ProjectRow = Project & { profileId: string };
export type CertificationRow = Certification & { profileId: string };
export type DocumentMetadataRow = DocumentMetadata & { profileId: string };

/**
 * Separate binary payload row so document metadata queries never load large files.
 * Stored as ArrayBuffer for reliable structured-clone compatibility across IndexedDB.
 */
export interface DocumentBlobRow {
  id: string;
  data: ArrayBuffer;
  mimeType: string;
}

/**
 * Key-value settings row persisted in IndexedDB.
 */
export interface SettingsRow {
  key: string;
  value: unknown;
}

/**
 * Per-domain learned field mapping persisted when a user edits or confirms
 * a custom field value on a specific hostname.
 */
export interface LearnedMappingRow {
  id: string;
  hostname: string;
  normalizedLabel: string;
  value: string | string[];
  updatedAt: string;
}

/**
 * Fillom IndexedDB database managed via Dexie.js.
 */
export class FillomDatabase extends Dexie {
  profiles!: Table<ProfileRow, string>;
  education!: Table<EducationRow, string>;
  skills!: Table<SkillRow, string>;
  experience!: Table<ExperienceRow, string>;
  projects!: Table<ProjectRow, string>;
  certifications!: Table<CertificationRow, string>;
  documents!: Table<DocumentMetadataRow, string>;
  documentBlobs!: Table<DocumentBlobRow, string>;
  settings!: Table<SettingsRow, string>;
  history!: Table<AutofillHistoryEntry, string>;
  learnedMappings!: Table<LearnedMappingRow, string>;

  /**
   * Initializes the Fillom IndexedDB schema and indexes.
   */
  constructor(name = "fillom_db") {
    super(name);
    this.version(1).stores({
      profiles: "&id, updatedAt",
      education: "&id, profileId",
      skills: "&id, profileId, category",
      experience: "&id, profileId",
      projects: "&id, profileId",
      certifications: "&id, profileId",
      documents: "&id, profileId, category, name",
      documentBlobs: "&id",
      settings: "&key",
      history: "&id, timestamp",
    });
    this.version(2).stores({
      learnedMappings: "&id, hostname, [hostname+normalizedLabel]",
    });
  }
}

export const db = new FillomDatabase();
