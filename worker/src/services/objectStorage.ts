/**
 * Object Storage service — Supabase Storage uploads.
 *
 * Worker port of the Node `server/services/objectStorage.ts` for the base64
 * upload path used by `mcp/tools/documents.ts`. Uses the request-scoped
 * Supabase service-role client from `db.ts`.
 */
import { supabaseAdmin } from "../db";

const DEFAULT_BUCKET = "files";

export interface UploadResult {
  success: boolean;
  error?: string;
}

/**
 * Upload bytes to the Supabase Storage `files` bucket at `path`.
 *
 * Returns `{ success: true }` on success, or `{ success: false, error }`
 * when the Storage API reports an error or throws.
 */
export async function uploadFile(
  path: string,
  data: Uint8Array | ArrayBuffer,
  opts?: { contentType?: string },
): Promise<UploadResult> {
  try {
    const { error } = await supabaseAdmin()
      .storage.from(DEFAULT_BUCKET)
      .upload(path, data, {
        contentType: opts?.contentType ?? "application/octet-stream",
        upsert: false,
      });

    if (error) {
      console.error("[Storage] Upload error:", error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    console.error("[Storage] Upload error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Upload failed",
    };
  }
}
