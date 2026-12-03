import { z } from "zod";

/**
 * Zod schema validating structured CV extraction output from the LLM.
 */
export const ExtractedCVSchema = z.object({
  personal: z.object({
    fullName: z.string().default(""),
    email: z.string().default(""),
    phone: z.string().default(""),
    country: z.string().default(""),
    address: z.string().optional(),
    dateOfBirth: z.string().optional(),
    linkedin: z.string().optional(),
    github: z.string().optional(),
    portfolio: z.string().optional(),
  }),
  education: z
    .array(
      z.object({
        institution: z.string().min(1),
        degree: z.string().default(""),
        field: z.string().default(""),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        gpa: z.string().optional(),
        description: z.string().optional(),
      })
    )
    .default([]),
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
          .default("technical"),
      })
    )
    .default([]),
  experience: z
    .array(
      z.object({
        organization: z.string().min(1),
        position: z.string().default(""),
        description: z.string().default(""),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      })
    )
    .default([]),
  projects: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().default(""),
        technologies: z.array(z.string()).default([]),
        url: z.string().optional(),
      })
    )
    .default([]),
  certifications: z
    .array(
      z.object({
        name: z.string().min(1),
        issuer: z.string().optional(),
        issueDate: z.string().optional(),
      })
    )
    .default([]),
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
      expectedFormat: z.string().default("text"),
      confidence: z.number().min(0).max(1),
      suggestedProfileSource: z.string().optional(),
    })
  ),
});

/**
 * Zod schema validating LLM-generated open-ended application answers.
 */
export const GeneratedAnswerSchema = z.object({
  answer: z.string().min(1),
});
