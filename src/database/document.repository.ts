import { db } from "./db";
import type {
  DocumentCategory,
  DocumentMetadata,
  DocumentRecord,
} from "../shared/types";
import { createId } from "../shared/utils/id";

/**
 * Converts a Blob into an ArrayBuffer with a FileReader fallback for jsdom test environments.
 */
async function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === "function") {
    return blob.arrayBuffer();
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * Repository for managing document metadata and binary blobs in separate IndexedDB tables.
 */
export const documentRepository = {
  /**
   * Stores a document's metadata and binary payload in an atomic IndexedDB transaction.
   */
  async saveDocument(
    profileId: string,
    doc: Omit<DocumentRecord, "id" | "profileId"> & { id?: string }
  ): Promise<DocumentRecord> {
    const id = doc.id || createId("doc");
    const createdAt = doc.createdAt || new Date().toISOString();
    const buffer = await blobToArrayBuffer(doc.blob);
    const metadata: DocumentMetadata & { profileId: string } = {
      id,
      name: doc.name,
      category: doc.category,
      mimeType: doc.mimeType,
      size: doc.size,
      createdAt,
      profileId,
    };

    await db.transaction("rw", [db.documents, db.documentBlobs], async () => {
      await db.documents.put(metadata);
      await db.documentBlobs.put({
        id,
        data: buffer,
        mimeType: doc.mimeType,
      });
    });

    return { ...metadata, blob: doc.blob };
  },

  /**
   * Lists document metadata for a profile without loading binary blobs.
   */
  async listMetadataByProfile(profileId: string): Promise<DocumentMetadata[]> {
    return db.documents.where("profileId").equals(profileId).toArray();
  },

  /**
   * Retrieves all full DocumentRecords (metadata + blob) for a profile.
   */
  async getAllByProfile(profileId: string): Promise<DocumentRecord[]> {
    const metas = await db.documents
      .where("profileId")
      .equals(profileId)
      .toArray();
    const blobs = await db.documentBlobs.bulkGet(metas.map((m) => m.id));
    const blobMap = new Map<string, Blob>();
    blobs.forEach((b) => {
      if (b) blobMap.set(b.id, new Blob([b.data], { type: b.mimeType }));
    });

    return metas
      .filter((m) => blobMap.has(m.id))
      .map((m) => ({
        ...m,
        blob: blobMap.get(m.id)!,
      }));
  },

  /**
   * Retrieves a single DocumentRecord including its Blob by document ID.
   */
  async getById(id: string): Promise<DocumentRecord | undefined> {
    const meta = await db.documents.get(id);
    if (!meta) return undefined;
    const blobRow = await db.documentBlobs.get(id);
    if (!blobRow) return undefined;
    return {
      ...meta,
      blob: new Blob([blobRow.data], { type: blobRow.mimeType }),
    };
  },

  /**
   * Retrieves documents filtered by profile and category.
   */
  async getByCategory(
    profileId: string,
    category: DocumentCategory
  ): Promise<DocumentRecord[]> {
    const metas = await db.documents
      .where("profileId")
      .equals(profileId)
      .filter((d) => d.category === category)
      .toArray();
    const blobs = await db.documentBlobs.bulkGet(metas.map((m) => m.id));
    const blobMap = new Map<string, Blob>();
    blobs.forEach((b) => {
      if (b) blobMap.set(b.id, new Blob([b.data], { type: b.mimeType }));
    });

    return metas
      .filter((m) => blobMap.has(m.id))
      .map((m) => ({
        ...m,
        blob: blobMap.get(m.id)!,
      }));
  },

  /**
   * Updates a document's display name or category without touching its Blob.
   */
  async updateMetadata(
    id: string,
    updates: Partial<Pick<DocumentMetadata, "name" | "category">>
  ): Promise<void> {
    await db.documents.update(id, updates);
  },

  /**
   * Deletes both the document metadata and its binary Blob from IndexedDB.
   */
  async deleteDocument(id: string): Promise<void> {
    await db.transaction("rw", [db.documents, db.documentBlobs], async () => {
      await db.documents.delete(id);
      await db.documentBlobs.delete(id);
    });
  },
};
