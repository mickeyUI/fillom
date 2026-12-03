import { db } from "./db";
import { documentRepository } from "./document.repository";
import type {
  Certification,
  Education,
  Experience,
  PersonalInfo,
  Project,
  Skill,
  UserProfile,
} from "../shared/types";
import { createId } from "../shared/utils/id";

export const DEFAULT_PROFILE_ID = "default-profile";

/**
 * Creates an empty PersonalInfo object for initializing a new profile.
 */
export function createEmptyPersonalInfo(): PersonalInfo {
  return {
    fullName: "",
    email: "",
    phone: "",
    country: "",
  };
}

/**
 * Repository for reading and mutating user profile sections in IndexedDB.
 */
export const profileRepository = {
  /**
   * Retrieves a complete UserProfile by ID, or creates a default empty profile if none exists.
   */
  async getOrCreateProfile(profileId = DEFAULT_PROFILE_ID): Promise<UserProfile> {
    let root = await db.profiles.get(profileId);
    if (!root) {
      root = {
        id: profileId,
        personal: createEmptyPersonalInfo(),
        updatedAt: new Date().toISOString(),
      };
      await db.profiles.put(root);
    }

    const [education, skills, experience, projects, certifications, documents] =
      await Promise.all([
        db.education.where("profileId").equals(profileId).toArray(),
        db.skills.where("profileId").equals(profileId).toArray(),
        db.experience.where("profileId").equals(profileId).toArray(),
        db.projects.where("profileId").equals(profileId).toArray(),
        db.certifications.where("profileId").equals(profileId).toArray(),
        documentRepository.getAllByProfile(profileId),
      ]);

    return {
      id: root.id,
      personal: root.personal,
      education: education.map(({ profileId: _p, ...rest }) => rest),
      skills: skills.map(({ profileId: _p, ...rest }) => rest),
      experience: experience.map(({ profileId: _p, ...rest }) => rest),
      projects: projects.map(({ profileId: _p, ...rest }) => rest),
      certifications: certifications.map(({ profileId: _p, ...rest }) => rest),
      documents,
    };
  },

  /**
   * Updates personal information for a profile.
   */
  async updatePersonal(
    profileId: string,
    personal: PersonalInfo
  ): Promise<void> {
    await db.profiles.put({
      id: profileId,
      personal,
      updatedAt: new Date().toISOString(),
    });
  },

  /**
   * Creates or updates an education record for a profile.
   */
  async upsertEducation(profileId: string, item: Education): Promise<Education> {
    const record: Education = { ...item, id: item.id || createId("edu") };
    await db.education.put({ ...record, profileId });
    return record;
  },

  /**
   * Deletes an education record by ID.
   */
  async deleteEducation(id: string): Promise<void> {
    await db.education.delete(id);
  },

  /**
   * Creates or updates a skill record for a profile.
   */
  async upsertSkill(profileId: string, item: Skill): Promise<Skill> {
    const record: Skill = { ...item, id: item.id || createId("skill") };
    await db.skills.put({ ...record, profileId });
    return record;
  },

  /**
   * Deletes a skill record by ID.
   */
  async deleteSkill(id: string): Promise<void> {
    await db.skills.delete(id);
  },

  /**
   * Creates or updates an experience record for a profile.
   */
  async upsertExperience(
    profileId: string,
    item: Experience
  ): Promise<Experience> {
    const record: Experience = { ...item, id: item.id || createId("exp") };
    await db.experience.put({ ...record, profileId });
    return record;
  },

  /**
   * Deletes an experience record by ID.
   */
  async deleteExperience(id: string): Promise<void> {
    await db.experience.delete(id);
  },

  /**
   * Creates or updates a project record for a profile.
   */
  async upsertProject(profileId: string, item: Project): Promise<Project> {
    const record: Project = { ...item, id: item.id || createId("proj") };
    await db.projects.put({ ...record, profileId });
    return record;
  },

  /**
   * Deletes a project record by ID.
   */
  async deleteProject(id: string): Promise<void> {
    await db.projects.delete(id);
  },

  /**
   * Creates or updates a certification record for a profile.
   */
  async upsertCertification(
    profileId: string,
    item: Certification
  ): Promise<Certification> {
    const record: Certification = { ...item, id: item.id || createId("cert") };
    await db.certifications.put({ ...record, profileId });
    return record;
  },

  /**
   * Deletes a certification record by ID.
   */
  async deleteCertification(id: string): Promise<void> {
    await db.certifications.delete(id);
  },

  /**
   * Permanently deletes all local profile, document, history, and settings data.
   */
  async clearAllData(): Promise<void> {
    await db.transaction(
      "rw",
      [
        db.profiles,
        db.education,
        db.skills,
        db.experience,
        db.projects,
        db.certifications,
        db.documents,
        db.documentBlobs,
        db.settings,
        db.history,
        db.learnedMappings,
      ],
      async () => {
        await Promise.all([
          db.profiles.clear(),
          db.education.clear(),
          db.skills.clear(),
          db.experience.clear(),
          db.projects.clear(),
          db.certifications.clear(),
          db.documents.clear(),
          db.documentBlobs.clear(),
          db.settings.clear(),
          db.history.clear(),
          db.learnedMappings.clear(),
        ]);
      }
    );
  },
};
