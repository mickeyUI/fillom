import { documentRepository } from "../database/document.repository";
import { DEFAULT_PROFILE_ID } from "../database/profile.repository";
import type {
  DocumentCategory,
  DocumentMetadata,
  DocumentRecord,
} from "../shared/types";
import type { SerializedFilePayload } from "../shared/messaging/messages";

/**
 * Converts an ArrayBuffer to a base64 string for extension message transport.
 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Service managing document uploads, metadata queries, previews, and serialization.
 */
export const documentService = {
  /**
   * Uploads and persists a File into IndexedDB under the specified category.
   */
  async uploadDocument(
    file: File,
    category: DocumentCategory,
    profileId = DEFAULT_PROFILE_ID
  ): Promise<DocumentRecord> {
    return documentRepository.saveDocument(profileId, {
      name: file.name,
      category,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      blob: file,
    });
  },

  /**
   * Lists metadata for all documents belonging to the active profile.
   */
  async listDocuments(
    profileId = DEFAULT_PROFILE_ID
  ): Promise<DocumentMetadata[]> {
    return documentRepository.listMetadataByProfile(profileId);
  },

  /**
   * Retrieves documents filtered by category (including their Blob payloads).
   */
  async getDocumentsByCategory(
    category: DocumentCategory,
    profileId = DEFAULT_PROFILE_ID
  ): Promise<DocumentRecord[]> {
    return documentRepository.getByCategory(profileId, category);
  },

  /**
   * Retrieves a single document record including its Blob by ID.
   */
  async getDocument(id: string): Promise<DocumentRecord | undefined> {
    return documentRepository.getById(id);
  },

  /**
   * Renames a document in IndexedDB.
   */
  async renameDocument(id: string, name: string): Promise<void> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Document name cannot be empty.");
    await documentRepository.updateMetadata(id, { name: trimmed });
  },

  /**
   * Reassigns a document's category in IndexedDB.
   */
  async updateCategory(
    id: string,
    category: DocumentCategory
  ): Promise<void> {
    await documentRepository.updateMetadata(id, { category });
  },

  /**
   * Permanently removes a document and its binary blob from IndexedDB.
   */
  async deleteDocument(id: string): Promise<void> {
    await documentRepository.deleteDocument(id);
  },

  /**
   * Serializes a stored document into base64 for transfer to a webpage content script.
   */
  async serializeForContentScript(
    documentId: string
  ): Promise<SerializedFilePayload | null> {
    const doc = await documentRepository.getById(documentId);
    if (!doc) return null;
    const buffer = await doc.blob.arrayBuffer();
    return {
      documentId: doc.id,
      name: doc.name,
      mimeType: doc.mimeType,
      base64Data: arrayBufferToBase64(buffer),
    };
  },
};
