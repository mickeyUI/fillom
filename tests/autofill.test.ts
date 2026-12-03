import { describe, expect, it, vi } from "vitest";
import { extractFormFields } from "../src/content/extractor";
import { autofillFields } from "../src/content/autofill";
import type { FieldMatch } from "../src/shared/types";

describe("Phase 7 & 8: Autofill Handlers, File Upload & Verification", () => {
  it("fills text, textarea, select, multi-select, radio, checkbox, tags, and verifies results without submitting", async () => {
    const submitSpy = vi.fn((e: Event) => e.preventDefault());

    document.body.innerHTML = `
      <form id="app-form">
        <label for="name">Full Name</label>
        <input id="name" type="text" />

        <label for="bio">Why do you want to join?</label>
        <textarea id="bio"></textarea>

        <label for="country">Country</label>
        <select id="country">
          <option value="">Choose</option>
          <option value="uk">United Kingdom</option>
          <option value="us">United States</option>
        </select>

        <label for="langs">Languages</label>
        <select id="langs" multiple>
          <option value="ts">TypeScript</option>
          <option value="py">Python</option>
          <option value="go">Go</option>
        </select>

        <fieldset>
          <legend>Remote</legend>
          <label><input type="radio" name="remote" value="yes" /> Yes</label>
          <label><input type="radio" name="remote" value="no" /> No</label>
        </fieldset>

        <label><input id="notify" type="checkbox" name="notify" /> Email notifications</label>

        <label for="tags">Skills (press enter)</label>
        <input id="tags" type="text" placeholder="Add tag and press Enter" />

        <label for="cv">Resume</label>
        <input id="cv" type="file" />
      </form>
    `;

    const form = document.getElementById("app-form") as HTMLFormElement;
    form.addEventListener("submit", submitSpy);

    const tagsEl = document.getElementById("tags") as HTMLInputElement;
    const enteredTags: string[] = [];
    tagsEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        enteredTags.push(tagsEl.value);
      }
    });

    const fields = extractFormFields(document);
    const byLabel = (sub: string) =>
      fields.find((f) => f.label.toLowerCase().includes(sub.toLowerCase()))!;

    const matches: FieldMatch[] = [
      {
        fieldId: byLabel("Full Name").id,
        value: "Ada Lovelace",
        source: "personal.fullName",
        confidence: 0.95,
        status: "matched",
        approved: true,
      },
      {
        fieldId: byLabel("Why do you").id,
        value: "I love building analytical engines.",
        source: "AI",
        confidence: 0.9,
        status: "matched",
        approved: true,
      },
      {
        fieldId: byLabel("Country").id,
        value: "United Kingdom",
        source: "personal.country",
        confidence: 0.9,
        status: "matched",
        approved: true,
      },
      {
        fieldId: byLabel("Languages").id,
        value: ["TypeScript", "Python"],
        source: "skills",
        confidence: 0.9,
        status: "matched",
        approved: true,
      },
      {
        fieldId: byLabel("Remote").id,
        value: "Yes",
        source: "manual",
        confidence: 0.9,
        status: "matched",
        approved: true,
      },
      {
        fieldId: byLabel("Email notifications").id,
        value: "true",
        source: "manual",
        confidence: 0.9,
        status: "matched",
        approved: true,
      },
      {
        fieldId: byLabel("Skills").id,
        value: ["TypeScript", "React"],
        source: "skills",
        confidence: 0.9,
        status: "matched",
        approved: true,
      },
      {
        fieldId: byLabel("Resume").id,
        value: "ada-cv.pdf",
        documentId: "doc_cv",
        source: "documents",
        confidence: 0.95,
        status: "matched",
        approved: true,
      },
    ];

    const result = await autofillFields(matches, fields, {
      doc_cv: {
        documentId: "doc_cv",
        name: "ada-cv.pdf",
        mimeType: "application/pdf",
        base64Data: btoa("PDF-BYTES"),
      },
    });

    expect(submitSpy).not.toHaveBeenCalled();
    expect((document.getElementById("name") as HTMLInputElement).value).toBe(
      "Ada Lovelace"
    );
    expect((document.getElementById("bio") as HTMLTextAreaElement).value).toBe(
      "I love building analytical engines."
    );
    expect((document.getElementById("country") as HTMLSelectElement).value).toBe(
      "uk"
    );
    const langsSelected = Array.from(
      (document.getElementById("langs") as HTMLSelectElement).selectedOptions
    ).map((o) => o.value);
    expect(langsSelected).toEqual(["ts", "py"]);
    expect((document.getElementById("notify") as HTMLInputElement).checked).toBe(
      true
    );
    expect(enteredTags).toEqual(["TypeScript", "React"]);
    expect(result.success).toBeGreaterThanOrEqual(7);
  });

  it("reports manual upload fallback when file payload is missing or DataTransfer is unavailable", async () => {
    document.body.innerHTML = `
      <form>
        <label for="cv">Resume</label>
        <input id="cv" type="file" />
      </form>
    `;
    const fields = extractFormFields(document);
    const result = await autofillFields(
      [
        {
          fieldId: fields[0].id,
          value: "missing.pdf",
          documentId: "doc_missing",
          source: "documents",
          confidence: 0.9,
          status: "matched",
          approved: true,
        },
      ],
      fields,
      {}
    );

    expect(result.failed).toBe(1);
    expect(result.details[0].requiresManualFallback).toBe(true);
  });
});
