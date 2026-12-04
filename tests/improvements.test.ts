import { beforeEach, describe, expect, it } from "vitest";
import { learnedMappingsRepository } from "../src/database/learned-mappings.repository";
import { matchAllFields } from "../src/content/matcher";
import { classifyFieldsDeterministic } from "../src/content/classifier";
import { extractFormFields } from "../src/content/extractor";
import { autofillFields } from "../src/content/autofill";
import { highlightFieldElement } from "../src/content/highlighter";
import {
  reviewSessionService,
  SESSION_TTL_MS,
} from "../src/popup/review-session.service";
import { saveFieldValueToProfile } from "../src/profile/save-field-to-profile";
import { profileService } from "../src/profile/profile.service";
import type { DetectedField, UserProfile } from "../src/shared/types";

describe("Improvements 1–5: Learned Mappings, Custom Select, Highlighting & Session", () => {
  beforeEach(async () => {
    await learnedMappingsRepository.clearAll();
    await reviewSessionService.clear();
  });

  it("persists and applies per-domain learned mappings without auto-approving consent", async () => {
    const url = "https://jobs.example.com/apply";
    await learnedMappingsRepository.saveMapping(
      url,
      "How did you hear about us?",
      "Engineering Blog"
    );
    await learnedMappingsRepository.saveMapping(
      url,
      "I agree to the terms",
      "true"
    );

    const learned = await learnedMappingsRepository.getMappingsForUrl(url);
    const fields: DetectedField[] = [
      {
        id: "f1",
        tagName: "input",
        inputType: "text",
        label: "How did you hear about us?",
        required: false,
      },
      {
        id: "f2",
        tagName: "input",
        inputType: "checkbox",
        label: "I agree to the terms",
        required: true,
      },
    ];
    const emptyProfile: UserProfile = {
      id: "default-profile",
      personal: { fullName: "", email: "", phone: "", country: "" },
      education: [],
      skills: [],
      experience: [],
      projects: [],
      certifications: [],
      documents: [],
    };

    const cls = classifyFieldsDeterministic(fields);
    const matches = matchAllFields(fields, cls, emptyProfile, learned);

    expect(matches[0].value).toBe("Engineering Blog");
    expect(matches[0].source).toBe("Learned (jobs.example.com)");
    expect(matches[0].approved).toBe(true);

    // Consent must remain unapproved even if a learned mapping exists
    expect(matches[1].approved).toBe(false);
    expect(matches[1].value).toBeNull();
  });

  it("detects, fills, and verifies custom ARIA combobox/portal dropdowns", async () => {
    document.body.innerHTML = `
      <form>
        <label id="dept-lbl">Department</label>
        <div id="dept-select" role="combobox" aria-labelledby="dept-lbl" tabindex="0">Select...</div>
      </form>
      <div id="portal-root"></div>
    `;

    const trigger = document.getElementById("dept-select")!;
    trigger.addEventListener("click", () => {
      const portal = document.getElementById("portal-root")!;
      portal.innerHTML = `
        <ul role="listbox">
          <li role="option" data-val="sales">Sales</li>
          <li role="option" data-val="eng">Engineering</li>
        </ul>
      `;
      portal.querySelectorAll('[role="option"]').forEach((opt) => {
        opt.addEventListener("click", () => {
          trigger.textContent = opt.textContent;
        });
      });
    });

    const fields = extractFormFields(document);
    expect(fields).toHaveLength(1);
    expect(fields[0].inputType).toBe("custom-select");

    const result = await autofillFields(
      [
        {
          fieldId: fields[0].id,
          value: "Engineering",
          source: "experience",
          confidence: 0.9,
          status: "matched",
          approved: true,
        },
      ],
      fields
    );

    expect(result.success).toBe(1);
    expect(trigger.textContent).toBe("Engineering");
  });

  it("highlights fields on demand and renders manual upload fallback badge", async () => {
    document.body.innerHTML = `
      <form>
        <label for="name">Name</label>
        <input id="name" type="text" />
        <label for="cv">Resume</label>
        <input id="cv" type="file" />
      </form>
    `;

    const fields = extractFormFields(document);
    const nameField = fields.find((f) => f.label === "Name")!;
    const cvField = fields.find((f) => f.label === "Resume")!;

    highlightFieldElement(nameField.id);
    expect(document.getElementById("name")!.style.outline).toContain("solid");
    highlightFieldElement(null);
    expect(document.getElementById("name")!.style.outline).toBe("");

    await autofillFields(
      [
        {
          fieldId: cvField.id,
          value: "resume.pdf",
          documentId: "missing_doc",
          source: "documents",
          confidence: 0.9,
          status: "matched",
          approved: true,
        },
      ],
      fields,
      {}
    );

    const badge = document.querySelector("[data-fillom-upload-badge]");
    expect(badge?.textContent).toContain("resume.pdf");
  });

  it("persists and hydrates review session state", async () => {
    await reviewSessionService.save({
      url: "https://example.com/form",
      pageTitle: "Test Form",
      fields: [
        {
          id: "f1",
          tagName: "input",
          inputType: "text",
          label: "Name",
          required: true,
        },
      ],
      classifications: [],
      matches: [
        {
          fieldId: "f1",
          value: "Ada",
          source: "personal.fullName",
          confidence: 0.95,
          status: "matched",
          approved: true,
        },
      ],
    });

    const loaded = await reviewSessionService.load();
    expect(loaded?.pageTitle).toBe("Test Form");
    expect(loaded?.matches[0].value).toBe("Ada");

    // Expired session (> 15 min) is cleared automatically
    localStorage.setItem(
      "fillom_review_session",
      JSON.stringify({
        url: "https://example.com/form",
        pageTitle: "Old Form",
        fields: [],
        classifications: [],
        matches: [],
        updatedAt: new Date(Date.now() - SESSION_TTL_MS - 1000).toISOString(),
      })
    );
    expect(await reviewSessionService.load()).toBeNull();
  });

  it("saves manually entered profile and custom fields so next run auto-matches them", async () => {
    await profileService.deleteAllLocalData();
    const githubField: DetectedField = {
      id: "f_gh",
      tagName: "input",
      inputType: "url",
      label: "GitHub URL",
      required: false,
    };
    const customField: DetectedField = {
      id: "f_custom",
      tagName: "input",
      inputType: "text",
      label: "T-Shirt Size",
      required: false,
    };

    const [ghCls, customCls] = classifyFieldsDeterministic([
      githubField,
      customField,
    ]);

    await saveFieldValueToProfile(
      githubField,
      ghCls,
      "https://github.com/ada",
      "https://site-a.example.com"
    );
    await saveFieldValueToProfile(
      customField,
      customCls,
      "Medium",
      "https://site-a.example.com"
    );

    const updatedProfile = await profileService.getProfile();
    const learnedOnSiteB = await learnedMappingsRepository.getMappingsForUrl(
      "https://site-b.example.com"
    );
    const nextMatches = matchAllFields(
      [githubField, customField],
      [ghCls, customCls],
      updatedProfile,
      learnedOnSiteB
    );

    expect(nextMatches[0].value).toBe("https://github.com/ada");
    expect(nextMatches[0].status).toBe("matched");
    expect(nextMatches[1].value).toBe("Medium");
    expect(nextMatches[1].status).toBe("matched");
  });
});
