export const PDF_DOCUMENT_MIME_TYPE = "application/pdf";
export const DOCX_DOCUMENT_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const UNSUPPORTED_DOCUMENT_TYPE_ERROR =
  "Unsupported document type. Upload a PDF or DOCX file.";

function mimeTypeFromFilename(filename: string): string | null {
  const normalizedFilename = filename.trim().toLowerCase();
  if (normalizedFilename.endsWith(".pdf")) return PDF_DOCUMENT_MIME_TYPE;
  if (normalizedFilename.endsWith(".docx")) return DOCX_DOCUMENT_MIME_TYPE;
  return null;
}

/**
 * Resolve the exact MIME types supported by the production document parser.
 * A missing or blank browser MIME may be inferred from a PDF/DOCX filename.
 * Explicit unsupported MIME values and MIME/extension conflicts fail closed.
 */
export function resolveSupportedDocumentMimeType(
  filename: string,
  mimeType?: string | null,
): string | null {
  const filenameMimeType = mimeTypeFromFilename(filename);
  const normalizedMimeType = mimeType?.trim().toLowerCase() || null;

  if (!normalizedMimeType) return filenameMimeType;
  if (
    normalizedMimeType !== PDF_DOCUMENT_MIME_TYPE &&
    normalizedMimeType !== DOCX_DOCUMENT_MIME_TYPE
  ) {
    return null;
  }
  if (filenameMimeType && filenameMimeType !== normalizedMimeType) return null;
  return normalizedMimeType;
}

/**
 * Make a user-supplied filename safe for use inside a storage object path:
 * base name only, [A-Za-z0-9._-] only, no leading dot, at most 120 chars.
 */
export function safeStorageFilename(filename: string): string {
  const base = filename.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 120);
  return cleaned || "document";
}
