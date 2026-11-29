// Instant feedback in the browser. The server checks the file's real contents.
import type { ProblemCode } from "@/api/client";
import type { Limits } from "@/api/types";

const EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".docx", ".txt"];
const MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];

export const ACCEPT = [...EXTENSIONS, ...MIME_TYPES].join(",");

const MB = 1024 * 1024;

export function fileProblem(file: File, limits: Limits): ProblemCode | null {
  const name = file.name.toLowerCase();
  if (!EXTENSIONS.some((ext) => name.endsWith(ext)) && !MIME_TYPES.includes(file.type)) {
    return "UNSUPPORTED_TYPE";
  }
  if (file.size === 0) return "CORRUPT_FILE";
  if (file.size > limits.maxUploadMb * MB) return "FILE_TOO_LARGE";
  return null;
}

export function selectionProblem(files: File[], limits: Limits): ProblemCode | null {
  if (files.length > limits.maxFiles) return "TOO_MANY_FILES";
  const total = files.reduce((sum, file) => sum + file.size, 0);
  // Leave a little room for the form encoding around the files
  if (total > (limits.maxRequestMb - 1) * MB) return "FILE_TOO_LARGE";
  return null;
}

export function formatSize(bytes: number, lang: string): string {
  const [value, unit] =
    bytes >= MB ? [bytes / MB, "megabyte"] : [Math.max(bytes / 1024, 0.1), "kilobyte"];
  const options = { style: "unit", unit, maximumFractionDigits: 1 } as const;
  return new Intl.NumberFormat(lang, options).format(value);
}
