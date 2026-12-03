import { extractTextFromPdf } from "./pdf.parser";
import { extractTextFromDocx } from "./docx.parser";

/**
 * Extracts plain text from a supported resume file (PDF, DOCX, or TXT).
 */
export async function extractDocumentText(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  if (file.type === "application/pdf" || lower.endsWith(".pdf")) {
    return extractTextFromPdf(file);
  }
  if (
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lower.endsWith(".docx")
  ) {
    return extractTextFromDocx(file);
  }
  if (file.type.startsWith("text/") || lower.endsWith(".txt")) {
    return (await file.text()).trim();
  }
  throw new Error(
    `Unsupported file format "${file.name}". Please upload a PDF, DOCX, or TXT file.`
  );
}
