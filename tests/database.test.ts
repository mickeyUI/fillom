import { beforeEach, describe, expect, it } from "vitest";
import { profileService } from "../src/profile/profile.service";
import { documentRepository } from "../src/database/document.repository";
import { DEFAULT_PROFILE_ID } from "../src/database/profile.repository";

describe("Phase 2: IndexedDB Profile & Document Repositories", () => {
  beforeEach(async () => {
    await profileService.deleteAllLocalData();
  });

  it("creates and updates personal info and multiple records", async () => {
    const initial = await profileService.getProfile();
    expect(initial.id).toBe(DEFAULT_PROFILE_ID);

    await profileService.savePersonal({
      fullName: "Ada Lovelace",
      email: "ada@example.com",
      phone: "+15551234567",
      country: "United Kingdom",
      github: "https://github.com/ada",
    });

    await profileService.saveEducation({
      id: "edu_1",
      institution: "University of London",
      degree: "BSc",
      field: "Mathematics",
    });

    await profileService.saveSkill({
      id: "skill_1",
      name: "TypeScript",
      category: "programming",
    });

    await profileService.saveExperience({
      id: "exp_1",
      organization: "Analytical Engine Lab",
      position: "Lead Programmer",
      description: "Wrote first published algorithm.",
    });

    await profileService.saveProject({
      id: "proj_1",
      name: "Bernoulli Sequence",
      description: "Algorithmic computation of Bernoulli numbers.",
      technologies: ["Math", "Logic"],
    });

    const loaded = await profileService.getProfile();
    expect(loaded.personal.fullName).toBe("Ada Lovelace");
    expect(loaded.education).toHaveLength(1);
    expect(loaded.skills).toHaveLength(1);
    expect(loaded.experience).toHaveLength(1);
    expect(loaded.projects).toHaveLength(1);
    expect(profileService.computeCompleteness(loaded)).toBe(90);
  });

  it("stores document metadata separately from binary blobs and supports deletion", async () => {
    const blob = new Blob(["PDF-MOCK-CONTENT"], { type: "application/pdf" });
    const saved = await documentRepository.saveDocument(DEFAULT_PROFILE_ID, {
      name: "ada-resume.pdf",
      category: "resume",
      mimeType: "application/pdf",
      size: blob.size,
      blob,
    });

    const metas = await documentRepository.listMetadataByProfile(
      DEFAULT_PROFILE_ID
    );
    expect(metas).toHaveLength(1);
    expect(metas[0].name).toBe("ada-resume.pdf");
    expect((metas[0] as unknown as { blob?: unknown }).blob).toBeUndefined();

    const full = await documentRepository.getById(saved.id);
    expect(full?.blob.size).toBe(blob.size);

    await documentRepository.deleteDocument(saved.id);
    expect(
      await documentRepository.listMetadataByProfile(DEFAULT_PROFILE_ID)
    ).toHaveLength(0);
  });
});
