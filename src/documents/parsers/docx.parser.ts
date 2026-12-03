/**
 * Extracts raw plain text from a DOCX File or Blob using lazy-loaded Mammoth
 * so the initial popup bundle stays lightweight.
 */
export async function extractTextFromDocx(file: Blob): Promise<string> {
  const mammoth = await import("mammoth");
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value.trim();
}
