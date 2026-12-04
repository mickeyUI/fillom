import { z } from "zod";

/**
 * Coerces null or undefined LLM string fields into an empty string.
 */
const nullableString = z
  .string()
  .nullish()
  .transform((v) => v ?? "");

/**
 * Coerces null, undefined, or blank LLM string fields into undefined.
 */
const optionalNullableString = z
  .string()
  .nullish()
  .transform((v) => (v && v.trim() ? v.trim() : undefined));

/**
 * Zod schema validating structured CV extraction output from the LLM,
 * normalizing null fields commonly emitted by JSON-mode models.
 */
export const ExtractedCVSchema = z.object({
  personal: z.object({
    fullName: nullableString,
    email: nullableString,
    phone: nullableString,
    country: nullableString,
    address: optionalNullableString,
    dateOfBirth: optionalNullableString,
    linkedin: optionalNullableString,
    github: optionalNullableString,
    portfolio: optionalNullableString,
  }),
  education: z
    .array(
      z.object({
        institution: z.string().min(1),
        degree: nullableString,
        field: nullableString,
        startDate: optionalNullableString,
        endDate: optionalNullableString,
        gpa: optionalNullableString,
        description: optionalNullableString,
      })
    )
    .nullish()
    .transform((v) => v ?? []),
  skills: z
    .array(
      z.object({
        name: z.string().min(1),
        category: z
          .enum([
            "programming",
            "framework",
            "database",
            "tool",
            "technical",
            "soft",
          ])
          .catch("technical"),
      })
    )
    .nullish()
    .transform((v) => v ?? []),
  experience: z
    .array(
      z.object({
        organization: z.string().min(1),
        position: nullableString,
        description: nullableString,
        startDate: optionalNullableString,
        endDate: optionalNullableString,
      })
    )
    .nullish()
    .transform((v) => v ?? []),
  projects: z
    .array(
      z.object({
        name: z.string().min(1),
        description: nullableString,
        technologies: z
          .array(z.string())
          .nullish()
          .transform((v) => v ?? []),
        url: optionalNullableString,
      })
    )
    .nullish()
    .transform((v) => v ?? []),
  certifications: z
    .array(
      z.object({
        name: z.string().min(1),
        issuer: optionalNullableString,
        issueDate: optionalNullableString,
      })
    )
    .nullish()
    .transform((v) => v ?? []),
});

export type ExtractedCVPayload = z.infer<typeof ExtractedCVSchema>;

/**
 * Zod schema validating LLM field classification responses.
 */
export const ClassifiedFieldListSchema = z.object({
  fields: z.array(
    z.object({
      fieldId: z.string(),
      category: z.enum([
        "full_name",
        "email",
        "phone",
        "address",
        "date_of_birth",
        "education",
        "skills",
        "experience",
        "projects",
        "certifications",
        "social_links",
        "document_upload",
        "application_question",
        "consent",
        "unknown",
      ]),
      expectedFormat: z
        .string()
        .nullish()
        .transform((v) => v ?? "text"),
      confidence: z.number().min(0).max(1),
      suggestedProfileSource: optionalNullableString,
    })
  ),
});

/**
 * Zod schema validating LLM-generated open-ended application answers.
 */
export const GeneratedAnswerSchema = z.object({
  answer: z.string().min(1),
});
