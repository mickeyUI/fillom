/**
 * Personal contact and identity fields stored on a UserProfile.
 */
export interface PersonalInfo {
  fullName: string;
  email: string;
  phoneCountryCode?: string;
  phone: string;
  country: string;
  address?: string;
  dateOfBirth?: string;
  linkedin?: string;
  github?: string;
  portfolio?: string;
  profilePictureId?: string;
}

/**
 * Educational background entry associated with a UserProfile.
 */
export interface Education {
  id: string;
  institution: string;
  degree: string;
  field: string;
  startDate?: string;
  endDate?: string;
  gpa?: string;
  description?: string;
}

/**
 * Allowed categories for user skills.
 */
export type SkillCategory =
  | "programming"
  | "framework"
  | "database"
  | "tool"
  | "technical"
  | "soft";

/**
 * Individual skill entry associated with a UserProfile.
 */
export interface Skill {
  id: string;
  name: string;
  category: SkillCategory;
}

/**
 * Work or volunteer experience entry associated with a UserProfile.
 */
export interface Experience {
  id: string;
  organization: string;
  position: string;
  description: string;
  startDate?: string;
  endDate?: string;
}

/**
 * Project entry associated with a UserProfile.
 */
export interface Project {
  id: string;
  name: string;
  description: string;
  technologies: string[];
  url?: string;
}

/**
 * Certification or license entry associated with a UserProfile.
 */
export interface Certification {
  id: string;
  name: string;
  issuer?: string;
  issueDate?: string;
}

/**
 * Allowed document categories in the document library.
 */
export type DocumentCategory =
  | "resume"
  | "profile_picture"
  | "transcript"
  | "certificate"
  | "recommendation"
  | "other";

/**
 * Stored document record including binary Blob payload.
 */
export interface DocumentRecord {
  id: string;
  name: string;
  category: DocumentCategory;
  mimeType: string;
  size: number;
  blob: Blob;
  createdAt?: string;
  profileId?: string;
}

/**
 * Document metadata without the binary Blob, used for lightweight UI/AI references.
 */
export type DocumentMetadata = Omit<DocumentRecord, "blob">;

/**
 * Complete user profile persisted in IndexedDB across normalized tables.
 */
export interface UserProfile {
  id: string;
  personal: PersonalInfo;
  education: Education[];
  skills: Skill[];
  experience: Experience[];
  projects: Project[];
  certifications: Certification[];
  documents: DocumentRecord[];
}
