import { profileService } from "./profile.service";
import { learnedMappingsRepository } from "../database/learned-mappings.repository";
import { createId } from "../shared/utils/id";
import type {
  ClassifiedField,
  DetectedField,
  UserProfile,
} from "../shared/types";

/**
 * Saves a manually entered form field value into the user's IndexedDB profile
 * (and/or learned mappings for custom fields) so future runs auto-fill it.
 */
export async function saveFieldValueToProfile(
  field: DetectedField,
  classification: ClassifiedField | undefined,
  value: string | string[],
  pageUrl?: string
): Promise<UserProfile> {
  const profile = await profileService.getProfile();
  const strVal = (Array.isArray(value) ? value.join(", ") : value).trim();
  if (!strVal) return profile;

  const labelLower = `${field.label} ${field.name ?? ""}`.toLowerCase();
  const category = classification?.category ?? "unknown";

  switch (category) {
    case "full_name": {
      const personal = { ...profile.personal };
      if (/first\s*name|given\s*name/.test(labelLower)) {
        const last = personal.fullName.trim().split(/\s+/).slice(1).join(" ");
        personal.fullName = last ? `${strVal} ${last}` : strVal;
      } else if (/last\s*name|surname|family\s*name/.test(labelLower)) {
        const first = personal.fullName.trim().split(/\s+/)[0] ?? "";
        personal.fullName = first ? `${first} ${strVal}` : strVal;
      } else {
        personal.fullName = strVal;
      }
      await profileService.savePersonal(personal);
      break;
    }

    case "email":
      await profileService.savePersonal({ ...profile.personal, email: strVal });
      break;

    case "phone":
      if (
        /\b(country\s*code|dial\s*code|calling\s*code|phone.*code)\b/i.test(
          labelLower
        )
      ) {
        await profileService.savePersonal({
          ...profile.personal,
          phoneCountryCode: strVal,
        });
      } else {
        await profileService.savePersonal({
          ...profile.personal,
          phone: strVal,
        });
      }
      break;

    case "address":
      if (/\bcountry\b/.test(labelLower)) {
        await profileService.savePersonal({
          ...profile.personal,
          country: strVal,
        });
      } else {
        await profileService.savePersonal({
          ...profile.personal,
          address: strVal,
        });
      }
      break;

    case "date_of_birth":
      await profileService.savePersonal({
        ...profile.personal,
        dateOfBirth: strVal,
      });
      break;

    case "social_links":
      if (/linkedin/.test(labelLower)) {
        await profileService.savePersonal({
          ...profile.personal,
          linkedin: strVal,
        });
      } else if (/github/.test(labelLower)) {
        await profileService.savePersonal({
          ...profile.personal,
          github: strVal,
        });
      } else {
        await profileService.savePersonal({
          ...profile.personal,
          portfolio: strVal,
        });
      }
      break;

    case "skills": {
      const items = (Array.isArray(value) ? value : strVal.split(","))
        .map((s) => s.trim())
        .filter(Boolean);
      const existingLower = new Set(
        profile.skills.map((s) => s.name.trim().toLowerCase())
      );
      for (const name of items) {
        if (!existingLower.has(name.toLowerCase())) {
          await profileService.saveSkill({
            id: createId("skill"),
            name,
            category: "technical",
          });
        }
      }
      break;
    }

    case "certifications": {
      const items = strVal
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const existingLower = new Set(
        profile.certifications.map((c) => c.name.trim().toLowerCase())
      );
      for (const name of items) {
        if (!existingLower.has(name.toLowerCase())) {
          await profileService.saveCertification({
            id: createId("cert"),
            name,
          });
        }
      }
      break;
    }

    default:
      await learnedMappingsRepository.saveMapping(
        pageUrl || "https://global.fillom/",
        field.label,
        value,
        true
      );
      break;
  }

  return profileService.getProfile();
}
