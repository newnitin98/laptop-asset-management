import { createHash } from "node:crypto";

export interface ImportWorkbookFile {
  buffer: Buffer;
  filename: string;
  workbookHash: string;
}

export function computeWorkbookHash(buffer: Buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

export async function readImportWorkbookFile(file: File): Promise<ImportWorkbookFile> {
  const buffer = Buffer.from(await file.arrayBuffer());

  return {
    buffer,
    filename: file.name,
    workbookHash: computeWorkbookHash(buffer)
  };
}
