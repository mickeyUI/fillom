import {
  DEFAULT_PROFILE_ID,
  profileRepository,
} from "../database/profile.repository";
import type {
  Certification,
  Education,
  Experience,
  PersonalInfo,
  Project,
  Skill,
  UserProfile,
} from "../shared/types";

/**
 * Application service coordinating UserProfile CRUD and completeness checks.
 */
export const profileService = {
  /**
   * Loads the active user profile, creating a default record if necessary.
   */
  async getProfile(profileId = DEFAULT_PROFILE_ID): Promise<UserProfile> {
    return profileRepository.getOrCreateProfile(profileId);
  },

  /**
   * Saves updated personal details on the user profile.
   */
  async savePersonal(
    personal: PersonalInfo,
    profileId = DEFAULT_PROFILE_ID
  ): Promise<void> {
    await profileRepository.updatePersonal(profileId, personal);
  },

  /**
   * Adds or updates an education entry.
   */
  async saveEducation(
    education: Education,
    profileId = DEFAULT_PROFILE_ID
  ): Promise<Education> {
    return profileRepository.upsertEducation(profileId, education);
  },

  /**
   * Removes an education entry by ID.
   */
  async removeEducation(id: string): Promise<void> {
    await profileRepository.deleteEducation(id);
  },

  /**
   * Adds or updates a skill entry.
   */
  async saveSkill(
    skill: Skill,
    profileId = DEFAULT_PROFILE_ID
  ): Promise<Skill> {
    return profileRepository.upsertSkill(profileId, skill);
  },

  /**
   * Removes a skill entry by ID.
   */
  async removeSkill(id: string): Promise<void> {
    await profileRepository.deleteSkill(id);
  },

  /**
   * Adds or updates a work experience entry.
   */
  async saveExperience(
    experience: Experience,
    profileId = DEFAULT_PROFILE_ID
  ): Promise<Experience> {
    return profileRepository.upsertExperience(profileId, experience);
  },

  /**
   * Removes a work experience entry by ID.
   */
  async removeExperience(id: string): Promise<void> {
    await profileRepository.deleteExperience(id);
  },

  /**
   * Adds or updates a project entry.
   */
  async saveProject(
    project: Project,
    profileId = DEFAULT_PROFILE_ID
  ): Promise<Project> {
    return profileRepository.upsertProject(profileId, project);
  },

  /**
   * Removes a project entry by ID.
   */
  async removeProject(id: string): Promise<void> {
    await profileRepository.deleteProject(id);
  },

  /**
   * Adds or updates a certification entry.
   */
  async saveCertification(
    certification: Certification,
    profileId = DEFAULT_PROFILE_ID
  ): Promise<Certification> {
    return profileRepository.upsertCertification(profileId, certification);
  },

  /**
   * Removes a certification entry by ID.
   */
  async removeCertification(id: string): Promise<void> {
    await profileRepository.deleteCertification(id);
  },

  /**
   * Computes a simple completeness percentage (0-100) for the Home screen status card.
   */
  computeCompleteness(profile: UserProfile): number {
    let score = 0;
    if (profile.personal.fullName.trim()) score += 20;
    if (profile.personal.email.trim()) score += 15;
    if (profile.personal.phone.trim()) score += 10;
    if (profile.education.length > 0) score += 15;
    if (profile.skills.length > 0) score += 15;
    if (profile.experience.length > 0) score += 15;
    if (profile.documents.length > 0) score += 10;
    return Math.min(100, score);
  },

  /**
   * Deletes all local IndexedDB profile and document data.
   */
  async deleteAllLocalData(): Promise<void> {
    await profileRepository.clearAllData();
  },
};
