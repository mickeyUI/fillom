import { describe, expect, it } from "vitest";
import { classifyFieldsDeterministic } from "../src/content/classifier";
import { matchAllFields } from "../src/content/matcher";
import type { DetectedField, UserProfile } from "../src/shared/types";

describe("Phase 6: Field Classification & Profile Matching", () => {
  const profile: UserProfile = {
    id: "default-profile",
    personal: {
      fullName: "Alan Turing",
      email: "alan@bletchley.org",
      phone: "+44 20 7946 0958",
      country: "United Kingdom",
      github: "https://github.com/aturing",
    },
    education: [
      {
        id: "edu1",
        institution: "Cambridge University",
        degree: "BA",
        field: "Mathematics",
      },
    ],
    skills: [
      { id: "s1", name: "Cryptography", category: "technical" },
      { id: "s2", name: "Logic", category: "technical" },
    ],
    experience: [
      {
        id: "e1",
        organization: "Bletchley Park",
        position: "Cryptanalyst",
        description: "Designed Bombe.",
      },
    ],
    projects: [],
    certifications: [],
    documents: [
      {
        id: "doc1",
        name: "alan-cv.pdf",
        category: "resume",
        mimeType: "application/pdf",
        size: 100,
        blob: new Blob(["pdf"]),
      },
    ],
  };

  it("matches personal, skills, education, documents, and never auto-approves consent", () => {
    const fields: DetectedField[] = [
      {
        id: "f1",
        tagName: "input",
        inputType: "text",
        label: "First Name",
        required: true,
      },
      {
        id: "f2",
        tagName: "input",
        inputType: "email",
        label: "Email",
        required: true,
      },
      {
        id: "f3",
        tagName: "input",
        inputType: "text",
        label: "Skills",
        required: false,
        isTagInput: true,
      },
      {
        id: "f4",
        tagName: "input",
        inputType: "checkbox",
        label: "I agree to the terms and privacy policy",
        required: true,
      },
      {
        id: "f5",
        tagName: "input",
        inputType: "file",
        label: "Resume / CV",
        required: true,
      },
      {
        id: "f6",
        tagName: "textarea",
        inputType: "textarea",
        label: "Why do you want to work here?",
        required: false,
      },
    ];

    const classified = classifyFieldsDeterministic(fields);
    const matches = matchAllFields(fields, classified, profile);

    expect(matches[0].value).toBe("Alan");
    expect(matches[0].status).toBe("matched");

    expect(matches[1].value).toBe("alan@bletchley.org");
    expect(matches[2].value).toEqual(["Cryptography", "Logic"]);

    expect(matches[3].value).toBeNull();
    expect(matches[3].approved).toBe(false);
    expect(matches[3].status).toBe("needs_review");

    expect(matches[4].documentId).toBe("doc1");
    expect(matches[4].status).toBe("matched");

    expect(matches[5].status).toBe("needs_review");
    expect(matches[5].value).toBeNull();
  });
});
