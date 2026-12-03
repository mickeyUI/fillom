import React, { useEffect, useState } from "react";
import { Upload, Trash2, Eye, Edit2, Check, X, File } from "lucide-react";
import { documentService } from "../../documents/document.service";
import { extractTextFromDocx } from "../../documents/parsers/docx.parser";
import type { DocumentCategory, DocumentMetadata } from "../../shared/types";

const CATEGORIES: DocumentCategory[] = [
  "resume",
  "profile_picture",
  "transcript",
  "certificate",
  "recommendation",
  "other",
];

/**
 * Formats byte counts into human-readable KB/MB strings.
 */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Document library screen for uploading, categorizing, previewing, renaming,
 * and deleting resumes, profile pictures, transcripts, and certificates.
 */
export function DocumentsPage(): React.ReactElement {
  const [docs, setDocs] = useState<DocumentMetadata[]>([]);
  const [uploadCategory, setUploadCategory] =
    useState<DocumentCategory>("resume");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>("");
  const [previewState, setPreviewState] = useState<{
    name: string;
    mimeType: string;
    objectUrl?: string;
    text?: string;
  } | null>(null);

  /**
   * Reloads document metadata from IndexedDB.
   */
  async function loadDocs(): Promise<void> {
    const list = await documentService.listDocuments();
    setDocs(list);
  }

  useEffect(() => {
    void loadDocs();
  }, []);

  /**
   * Cleans up any active object URL when closing the preview modal.
   */
  function closePreview(): void {
    if (previewState?.objectUrl) {
      URL.revokeObjectURL(previewState.objectUrl);
    }
    setPreviewState(null);
  }

  /**
   * Uploads one or more selected files under the chosen category.
   */
  async function handleUpload(
    e: React.ChangeEvent<HTMLInputElement>
  ): Promise<void> {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      await documentService.uploadDocument(file, uploadCategory);
    }
    e.target.value = "";
    await loadDocs();
  }

  /**
   * Opens a preview for images, PDFs (object URL), or DOCX (extracted text).
   */
  async function handlePreview(docMeta: DocumentMetadata): Promise<void> {
    const full = await documentService.getDocument(docMeta.id);
    if (!full) return;

    if (
      full.mimeType.startsWith("image/") ||
      full.mimeType === "application/pdf"
    ) {
      const objectUrl = URL.createObjectURL(full.blob);
      setPreviewState({
        name: full.name,
        mimeType: full.mimeType,
        objectUrl,
      });
      return;
    }

    if (full.name.toLowerCase().endsWith(".docx")) {
      const text = await extractTextFromDocx(full.blob);
      setPreviewState({
        name: full.name,
        mimeType: full.mimeType,
        text: text || "(Empty DOCX document)",
      });
      return;
    }

    const text = await full.blob.text().catch(() => "Preview unavailable.");
    setPreviewState({
      name: full.name,
      mimeType: full.mimeType,
      text: text.slice(0, 4000),
    });
  }

  const visibleDocs =
    filterCategory === "all"
      ? docs
      : docs.filter((d) => d.category === filterCategory);

  return (
    <div className="space-y-3">
      <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <select
            value={uploadCategory}
            onChange={(e) =>
              setUploadCategory(e.target.value as DocumentCategory)
            }
            className="flex-1 rounded border border-slate-300 px-2 py-1.5 text-xs bg-white"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                Category: {cat.replace("_", " ")}
              </option>
            ))}
          </select>

          <label className="cursor-pointer inline-flex items-center gap-1 px-3 py-1.5 rounded bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition">
            <Upload className="w-3.5 h-3.5" />
            <span>Upload</span>
            <input
              type="file"
              multiple
              accept="image/*,.pdf,.docx"
              onChange={handleUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700">
          Library ({visibleDocs.length})
        </span>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="rounded border border-slate-300 px-2 py-1 text-xs bg-white"
        >
          <option value="all">All categories</option>
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat.replace("_", " ")}
            </option>
          ))}
        </select>
      </div>

      {visibleDocs.length === 0 ? (
        <div className="text-xs text-slate-500 text-center py-8 border border-dashed border-slate-200 rounded-lg">
          No documents stored yet. Upload a resume, profile picture, or
          certificate.
        </div>
      ) : (
        <div className="space-y-2">
          {visibleDocs.map((doc) => (
            <div
              key={doc.id}
              className="border border-slate-200 rounded-md p-2.5 flex items-center justify-between gap-2 bg-white"
            >
              <div className="min-w-0 flex-1">
                {editingId === doc.id ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="flex-1 rounded border border-indigo-400 px-1.5 py-0.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await documentService.renameDocument(
                          doc.id,
                          editingName
                        );
                        setEditingId(null);
                        await loadDocs();
                      }}
                      className="p-1 text-emerald-600"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1 text-slate-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <File className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span className="text-xs font-medium text-slate-800 truncate">
                      {doc.name}
                    </span>
                  </div>
                )}

                <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                  <select
                    value={doc.category}
                    onChange={async (e) => {
                      await documentService.updateCategory(
                        doc.id,
                        e.target.value as DocumentCategory
                      );
                      await loadDocs();
                    }}
                    className="rounded border border-slate-200 px-1 py-0.5 text-[10px] bg-slate-50"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                  <span>{formatBytes(doc.size)}</span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handlePreview(doc)}
                  title="Preview"
                  className="p-1 text-slate-400 hover:text-indigo-600"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(doc.id);
                    setEditingName(doc.name);
                  }}
                  title="Rename"
                  className="p-1 text-slate-400 hover:text-indigo-600"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await documentService.deleteDocument(doc.id);
                    await loadDocs();
                  }}
                  title="Delete"
                  className="p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewState && (
        <div className="border border-indigo-200 rounded-lg p-3 bg-white shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800 truncate">
              Preview: {previewState.name}
            </span>
            <button
              type="button"
              onClick={closePreview}
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {previewState.objectUrl &&
            previewState.mimeType.startsWith("image/") && (
              <img
                src={previewState.objectUrl}
                alt={previewState.name}
                className="max-h-56 mx-auto rounded border border-slate-200 object-contain"
              />
            )}
          {previewState.objectUrl &&
            previewState.mimeType === "application/pdf" && (
              <iframe
                src={previewState.objectUrl}
                title={previewState.name}
                className="w-full h-56 rounded border border-slate-200"
              />
            )}
          {previewState.text && (
            <pre className="text-[11px] text-slate-700 bg-slate-50 p-2 rounded border border-slate-200 max-h-56 overflow-y-auto whitespace-pre-wrap">
              {previewState.text}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
