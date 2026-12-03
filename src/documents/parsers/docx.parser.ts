import mammoth from "mammoth";

/**
 * Extracts raw plain text from a DOCX File or Blob using Mammoth.
 */
export async function extractTextFromDocx(file: Blob): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value.trim();
}
