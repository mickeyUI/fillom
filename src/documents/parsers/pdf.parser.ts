import * as pdfjsLib from "pdfjs-dist";

let workerConfigured = false;

/**
 * Configures PDF.js to use the bundled local worker inside the Chrome extension.
 */
function ensurePdfWorker(): void {
  if (workerConfigured) return;
  if (typeof chrome !== "undefined" && chrome.runtime?.getURL) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL(
      "pdf.worker.min.mjs"
    );
  }
  workerConfigured = true;
}

/**
 * Extracts plain text from a PDF File or Blob page by page.
 */
export async function extractTextFromPdf(file: Blob): Promise<string> {
  ensurePdfWorker();
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .filter(Boolean);
    pages.push(strings.join(" "));
  }
  return pages.join("\n\n").trim();
}
