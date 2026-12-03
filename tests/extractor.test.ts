import { describe, expect, it } from "vitest";
import {
  extractFormFields,
  getRegisteredElement,
} from "../src/content/extractor";

describe("Phase 5: DOM Extraction Engine", () => {
  it("extracts inputs, textareas, selects, radio groups, checkboxes, files, and shadow DOM without mutating DOM", () => {
    document.body.innerHTML = `
      <form>
        <h2>Job Application</h2>
        <label for="full_name">Full Name</label>
        <input id="full_name" name="fullName" type="text" required placeholder="Jane Doe" />

        <label for="email">Email Address</label>
        <input id="email" name="email" type="email" />

        <label for="skills">Skills (comma-separated)</label>
        <input id="skills" name="skills" type="text" placeholder="TypeScript, React" />

        <label for="role">Role</label>
        <select id="role" name="role">
          <option value="">Select</option>
          <option value="eng">Engineer</option>
          <option value="pm">Product Manager</option>
        </select>

        <fieldset>
          <legend>Work Authorization</legend>
          <label><input type="radio" name="auth" value="yes" /> Yes</label>
          <label><input type="radio" name="auth" value="no" /> No</label>
        </fieldset>

        <label><input type="checkbox" name="consent" /> I agree to the privacy policy</label>
        <label for="resume">Upload Resume</label>
        <input id="resume" type="file" />

        <label for="why">Why do you want to join?</label>
        <textarea id="why" name="why"></textarea>
      </form>
      <div id="shadow-host"></div>
    `;

    const host = document.getElementById("shadow-host")!;
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <label for="shadow_github">GitHub Profile</label>
      <input id="shadow_github" type="url" />
    `;

    const snapshotBefore = document.body.innerHTML;
    const fields = extractFormFields(document);
    const snapshotAfter = document.body.innerHTML;

    // Must not modify the webpage during analysis
    expect(snapshotAfter).toBe(snapshotBefore);

    expect(fields.length).toBe(9);
    const fullName = fields.find((f) => f.label === "Full Name");
    expect(fullName?.required).toBe(true);
    expect(getRegisteredElement(fullName!.id)).toBe(
      document.getElementById("full_name")
    );

    const skills = fields.find((f) => f.label.includes("Skills"));
    expect(skills?.isCommaSeparated).toBe(true);

    const radio = fields.find((f) => f.inputType === "radio");
    expect(radio?.options).toEqual(["Yes", "No"]);

    const select = fields.find((f) => f.tagName === "select");
    expect(select?.options).toEqual(["Select", "Engineer", "Product Manager"]);

    const shadowField = fields.find((f) => f.label === "GitHub Profile");
    expect(shadowField?.inputType).toBe("url");
  });
});
