import { describe, expect, it, vi } from "vitest";
import { extractFormFields } from "../src/content/extractor";
import { classifyFieldsDeterministic } from "../src/content/classifier";
import { classifyFieldsHybrid } from "../src/ai/field-classifier";
import { matchAllFields } from "../src/content/matcher";
import { autofillFields } from "../src/content/autofill";
import type { FieldMatch, UserProfile } from "../src/shared/types";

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

  it("handles phone country code select, years of experience number, radiogroup, ARIA switch, datalist, and token inputs", async () => {
    document.body.innerHTML = `
      <form>
        <select id="phone_country_code" name="phone_country_code" aria-label="Phone country code">
          <option value="+254">Kenya (+254)</option>
          <option value="+1">United States (+1)</option>
          <option value="+44">United Kingdom (+44)</option>
        </select>

        <label for="years_experience">Years of experience</label>
        <input id="years_experience" name="years_experience" type="number" min="0" max="60" />

        <section class="choice-section">
          <h3>Employment type</h3>
          <div class="segmented" role="radiogroup" aria-label="Employment type">
            <label><input type="radio" name="employment_type" value="full_time" /><span>Full-time</span></label>
            <label><input type="radio" name="employment_type" value="part_time" /><span>Part-time</span></label>
          </div>
        </section>

        <label class="switch-row">
          <span><strong>Currently employed</strong><small>Use a toggle</small></span>
          <button type="button" role="switch" aria-checked="true" id="employed_switch"><i></i></button>
          <input type="hidden" name="currently_employed" value="true" />
        </label>

        <label for="programming_skills_tokens">Programming skills (token input)</label>
        <div class="token-box compact">
          <div class="chips">
            <input id="programming_skills_tokens" type="text" placeholder="Add another programming skill" />
          </div>
        </div>

        <label for="job_applying_for">Job applying for</label>
        <input id="job_applying_for" name="job_applying_for" list="job-roles" placeholder="Choose a job role" />
        <datalist id="job-roles">
          <option value="Frontend Developer" />
          <option value="Backend Developer" />
        </datalist>
      </form>
    `;

    const switchBtn = document.getElementById("employed_switch") as HTMLButtonElement;
    switchBtn.addEventListener("click", () => {
      const next = switchBtn.getAttribute("aria-checked") !== "true";
      switchBtn.setAttribute("aria-checked", String(next));
    });

    const tokenInput = document.getElementById("programming_skills_tokens") as HTMLInputElement;
    const chipsContainer = tokenInput.parentElement!;
    tokenInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && tokenInput.value.trim()) {
        const hidden = document.createElement("input");
        hidden.type = "hidden";
        hidden.value = tokenInput.value.trim();
        chipsContainer.insertBefore(hidden, tokenInput);
        tokenInput.value = "";
      }
    });

    const profile: UserProfile = {
      id: "default",
      personal: {
        fullName: "Ada Lovelace",
        email: "ada@example.com",
        phone: "+254712345678",
        country: "Kenya",
      },
      education: [],
      skills: [
        { id: "s1", name: "React", category: "framework" },
        { id: "s2", name: "TypeScript", category: "programming" },
      ],
      experience: [
        {
          id: "e1",
          organization: "Analytical Co",
          position: "Engineer",
          description: "Built software",
          startDate: "2020-01-01",
          endDate: "2024-01-01",
        },
      ],
      projects: [],
      certifications: [],
      documents: [],
    };

    const fields = extractFormFields(document);
    const byLabel = (sub: string) =>
      fields.find((f) => f.label.toLowerCase().includes(sub.toLowerCase()))!;

    expect(byLabel("Employment type").inputType).toBe("radio");
    expect(byLabel("Employment type").options).toEqual(["Full-time", "Part-time"]);
    expect(byLabel("Currently employed").inputType).toBe("switch");
    expect(byLabel("Programming skills").isTagInput).toBe(true);
    expect(byLabel("Job applying for").isAutocomplete).toBe(true);
    expect(byLabel("Job applying for").options).toEqual([
      "Frontend Developer",
      "Backend Developer",
    ]);

    const classifications = classifyFieldsDeterministic(fields);
    const matches = matchAllFields(fields, classifications, profile);

    const yearsMatch = matches.find((m) => m.fieldId === byLabel("Years of experience").id)!;
    expect(yearsMatch.value).toBe("4");

    const switchMatch = matches.find((m) => m.fieldId === byLabel("Currently employed").id)!;
    switchMatch.value = "false";
    switchMatch.approved = true;

    const result = await autofillFields(matches, fields, {});
    expect(result.failed).toBe(0);
    expect((document.getElementById("phone_country_code") as HTMLSelectElement).value).toBe("+254");
    expect((document.getElementById("years_experience") as HTMLInputElement).value).toBe("4");
    expect(switchBtn.getAttribute("aria-checked")).toBe("false");

    const addedChips = Array.from(
      chipsContainer.querySelectorAll<HTMLInputElement>('input[type="hidden"]')
    ).map((h) => h.value);
    expect(addedChips).toEqual(["React", "TypeScript"]);
  });

  it("never classifies radio, multi-select, or switch controls as application_question and avoids invalid prose matches", async () => {
    document.body.innerHTML = `
      <form>
        <label for="degree">Highest degree</label>
        <select id="degree" name="degree">
          <option value="" disabled>Select degree</option>
          <option>High school</option>
          <option>Bachelor's degree</option>
          <option>Master's degree</option>
        </select>

        <section class="choice-section">
          <h3>Employment type</h3>
          <div role="radiogroup" aria-label="Employment type">
            <label><input type="radio" name="employment_type" value="full_time" /><span>Full-time</span></label>
            <label><input type="radio" name="employment_type" value="part_time" /><span>Part-time</span></label>
          </div>
        </section>

        <label class="switch-row">
          <span><strong>Currently employed</strong></span>
          <button type="button" role="switch" aria-checked="true"><i></i></button>
        </label>

        <label for="work_locations">Preferred work locations</label>
        <select id="work_locations" name="work_locations" multiple>
          <option>Nairobi</option>
          <option>Remote</option>
          <option>London</option>
        </select>
      </form>
    `;

    const fields = extractFormFields(document);
    const mockProvider = {
      extractCV: vi.fn(),
      generateAnswer: vi.fn(),
      classifyFields: vi.fn(async (ambiguous) =>
        ambiguous.map((f: { id: string }) => ({
          fieldId: f.id,
          category: "application_question" as const,
          expectedFormat: "text",
          confidence: 0.8,
        }))
      ),
    };

    const cls = await classifyFieldsHybrid(fields, {
      useAI: true,
      provider: mockProvider,
    });

    for (const c of cls) {
      expect(c.category).not.toBe("application_question");
    }

    const profile: UserProfile = {
      id: "default",
      personal: {
        fullName: "Ada Lovelace",
        email: "ada@example.com",
        phone: "+254712345678",
        country: "Kenya",
        address: "Westlands",
      },
      education: [
        {
          id: "ed1",
          institution: "Uni",
          degree: "B.Sc. Computer Science",
          field: "CS",
        },
      ],
      skills: [],
      experience: [
        {
          id: "ex1",
          organization: "Acme",
          position: "Engineer",
          description: "Built apps",
          startDate: "2022-01-01",
          endDate: "Present",
        },
      ],
      projects: [],
      certifications: [],
      documents: [],
    };

    // Simulate AI classifying Employment type as experience and Work locations as address
    const overriddenCls = cls.map((c) => {
      const f = fields.find((x) => x.id === c.fieldId)!;
      if (f.label === "Employment type") return { ...c, category: "experience" as const };
      if (f.label === "Preferred work locations") return { ...c, category: "address" as const };
      return c;
    });

    const matches = matchAllFields(fields, overriddenCls, profile);
    const byLabel = (sub: string) => {
      const f = fields.find((x) => x.label.toLowerCase().includes(sub.toLowerCase()))!;
      return matches.find((m) => m.fieldId === f.id)!;
    };

    expect(byLabel("Highest degree").value).toBe("Bachelor's degree");
    expect(byLabel("Employment type").status).toBe("needs_review");
    expect(byLabel("Employment type").value).toBeNull();
    expect(byLabel("Preferred work locations").status).toBe("needs_review");
    expect(byLabel("Preferred work locations").value).toBeNull();
    expect(byLabel("Currently employed").value).toBe("true");
  });

  it("extracts clean labels from wrapping <label for=...> around <select> and applies learnedMappings when profile degree does not match options", () => {
    document.body.innerHTML = `
      <form>
        <label class="field" for="degree">
          <span>Highest degree</span>
          <select id="degree" name="degree">
            <option value="" disabled>Select degree</option>
            <option>High school</option>
            <option>Bachelor's degree</option>
            <option>Master's degree</option>
            <option>Doctorate</option>
          </select>
        </label>
      </form>
    `;

    const fields = extractFormFields(document);
    expect(fields).toHaveLength(1);
    expect(fields[0].label).toBe("Highest degree");

    const cls = classifyFieldsDeterministic(fields);
    const profile: UserProfile = {
      id: "default",
      personal: { fullName: "", email: "", phone: "", country: "" },
      education: [
        { id: "ed1", institution: "Uni", degree: "Associate", field: "IT" },
      ],
      skills: [],
      experience: [],
      projects: [],
      certifications: [],
      documents: [],
    };

    const withoutLearned = matchAllFields(fields, cls, profile);
    expect(withoutLearned[0].status).toBe("needs_review");
    expect(withoutLearned[0].value).toBeNull();

    const learned = new Map([
      [
        "highest degree",
        {
          id: "global.fillom::highest degree",
          hostname: "global.fillom",
          normalizedLabel: "highest degree",
          value: "Bachelor's degree",
          updatedAt: new Date().toISOString(),
        },
      ],
    ]);
    const withLearned = matchAllFields(fields, cls, profile, learned);
    expect(withLearned[0].status).toBe("matched");
    expect(withLearned[0].value).toBe("Bachelor's degree");
    expect(withLearned[0].approved).toBe(true);
  });

  it("formats education/experience dates and blocks prose from date, month, time, and number fields", async () => {
    document.body.innerHTML = `
      <form>
        <label for="grad_month">Graduation month</label>
        <input id="grad_month" type="month" />

        <label for="grad_year">Graduation year</label>
        <input id="grad_year" type="number" />

        <label for="emp_start">Start date</label>
        <input id="emp_start" type="date" />

        <label for="emp_end">End date</label>
        <input id="emp_end" type="date" />

        <label for="interview_time">Preferred interview time</label>
        <input id="interview_time" type="time" />
      </form>
    `;

    const fields = extractFormFields(document);
    const cls = fields.map((f) => {
      if (f.label.includes("Graduation")) {
        return { fieldId: f.id, category: "education" as const, expectedFormat: "text", confidence: 0.9 };
      }
      if (f.label.includes("Start") || f.label.includes("End")) {
        return { fieldId: f.id, category: "experience" as const, expectedFormat: "text", confidence: 0.9 };
      }
      return { fieldId: f.id, category: "unknown" as const, expectedFormat: "text", confidence: 0.25 };
    });

    const profile: UserProfile = {
      id: "default",
      personal: { fullName: "Ada", email: "a@b.com", phone: "123", country: "Kenya" },
      education: [
        {
          id: "ed1",
          institution: "SOS School",
          degree: "High School",
          field: "",
          endDate: "June 2021",
        },
      ],
      skills: [],
      experience: [
        {
          id: "ex1",
          organization: "Stats Co",
          position: "Volunteer",
          description: "Survey work",
          startDate: "2022-03-10",
          endDate: "Present",
        },
      ],
      projects: [],
      certifications: [],
      documents: [],
    };

    const matches = matchAllFields(fields, cls, profile);
    const byLabel = (sub: string) => {
      const f = fields.find((x) => x.label.toLowerCase().includes(sub.toLowerCase()))!;
      return matches.find((m) => m.fieldId === f.id)!;
    };

    expect(byLabel("Graduation month").value).toBe("2021-06");
    expect(byLabel("Graduation year").value).toBe("2021");
    expect(byLabel("Start date").value).toBe("2022-03-10");
    // "Present" cannot go into <input type="date">, so End date must stay missing/unapproved
    expect(byLabel("End date").value).toBeNull();
    expect(byLabel("End date").approved).toBe(false);
    expect(byLabel("Preferred interview time").value).toBeNull();

    const result = await autofillFields(matches, fields, {});
    expect(result.failed).toBe(0);
    expect((document.getElementById("grad_month") as HTMLInputElement).value).toBe("2021-06");
    expect((document.getElementById("grad_year") as HTMLInputElement).value).toBe("2021");
    expect((document.getElementById("emp_start") as HTMLInputElement).value).toBe("2022-03-10");
  });

  it("extracts radio group title from fieldset non-option <label> and fills sibling-labeled radios (Ashby-style)", async () => {
    document.body.innerHTML = `
      <div data-field-path="cc0ae658-b1bf-4b0a-9bf7-bd9231647574">
        <fieldset class="ashby-application-form-input-radio-group">
          <label class="ashby-application-form-question-title" for="cc0ae658-b1bf-4b0a-9bf7-bd9231647574">What is your level in English</label>
          <div>
            <span>
              <input type="radio" id="radio-0" name="2e0eb489_cc0ae658" />
            </span>
            <label for="radio-0">Beginner</label>
          </div>
          <div>
            <span>
              <input type="radio" id="radio-1" name="2e0eb489_cc0ae658" />
            </span>
            <label for="radio-1">Intermediate</label>
          </div>
          <div>
            <span>
              <input type="radio" id="radio-2" name="2e0eb489_cc0ae658" />
            </span>
            <label for="radio-2">Fluent/Native</label>
          </div>
        </fieldset>
      </div>
    `;

    const fields = extractFormFields(document);
    expect(fields).toHaveLength(1);
    expect(fields[0].label).toBe("What is your level in English");
    expect(fields[0].options).toEqual(["Beginner", "Intermediate", "Fluent/Native"]);

    const result = await autofillFields(
      [
        {
          fieldId: fields[0].id,
          value: "Intermediate",
          source: "Manual edit",
          confidence: 0.95,
          status: "matched",
          approved: true,
        },
      ],
      fields
    );
    expect(result.failed).toBe(0);
    expect((document.getElementById("radio-1") as HTMLInputElement).checked).toBe(true);
  });

  it("does not classify number inputs phrased as questions as application_question", () => {
    const cls = classifyFieldsDeterministic([
      {
        id: "f_sal",
        tagName: "input",
        inputType: "number",
        label: "What is the minimum salary that you would accept in British £ ONLY and per month?",
        required: true,
      },
    ]);
    expect(cls[0].category).toBe("unknown");
    expect(cls[0].expectedFormat).toBe("number");
  });

  it("uses personal.phoneCountryCode for phone country dropdowns without overwriting with phone number", () => {
    const cls = [
      { fieldId: "f_code", category: "phone" as const, expectedFormat: "phone", confidence: 0.9 },
      { fieldId: "f_num", category: "phone" as const, expectedFormat: "phone", confidence: 0.9 },
    ];
    const fields = [
      {
        id: "f_code",
        tagName: "div",
        inputType: "custom-select",
        label: "Country",
        name: "phone_country",
        required: false,
      },
      {
        id: "f_num",
        tagName: "input",
        inputType: "tel",
        label: "Phone",
        name: "phone",
        required: true,
      },
    ];
    const profile: UserProfile = {
      id: "default",
      personal: {
        fullName: "Ada",
        email: "a@b.com",
        phoneCountryCode: "+254",
        phone: "0978545555",
        country: "Kenya",
      },
      education: [],
      skills: [],
      experience: [],
      projects: [],
      certifications: [],
      documents: [],
    };

    const matches = matchAllFields(fields, cls, profile);
    expect(matches[0].value).toBe("+254");
    expect(matches[0].source).toBe("personal.phoneCountryCode");
    expect(matches[1].value).toBe("0978545555");
  });
});
