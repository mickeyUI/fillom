let workerConfigured = false;

/**
 * Dynamically loads PDF.js and configures it to use the bundled local worker
 * inside the Chrome extension without inflating the initial popup bundle.
 */
async function loadPdfJs() {
  const pdfjsLib = await import("pdfjs-dist");
  if (!workerConfigured) {
    if (typeof chrome !== "undefined" && chrome.runtime?.getURL) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL(
        "pdf.worker.min.mjs"
      );
    }
    workerConfigured = true;
  }
  return pdfjsLib;
}

/**
 * Extracts plain text from a PDF File or Blob page by page using lazy-loaded PDF.js.
 */
export async function extractTextFromPdf(file: Blob): Promise<string> {
  const pdfjsLib = await loadPdfJs();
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
