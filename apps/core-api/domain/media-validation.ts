import { layoutText } from "../../../packages/documents/layout";

const ascii = (bytes: Uint8Array, start: number, end: number) => new TextDecoder().decode(bytes.subarray(start, end));
const prefix = (bytes: Uint8Array, ...signature: number[]) => signature.every((value, index) => bytes[index] === value);

export const docxMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const maxMediaBytes = 5 * 1024 * 1024;

export function validMedia(bytes: Uint8Array, mime: string): boolean {
  if (!bytes.length || bytes.length > maxMediaBytes) return false;
  switch (mime) {
    case "image/png":
      return (
        prefix(bytes, 137, 80, 78, 71, 13, 10, 26, 10) &&
        ascii(bytes, 12, 16) === "IHDR" &&
        ascii(bytes, bytes.length - 8, bytes.length - 4) === "IEND"
      );
    case "image/jpeg":
      return prefix(bytes, 255, 216, 255) && bytes.at(-2) === 255 && bytes.at(-1) === 217;
    case "image/gif":
      return ["GIF87a", "GIF89a"].includes(ascii(bytes, 0, 6)) && bytes.at(-1) === 59;
    case "image/webp":
      return (
        bytes.length >= 16 &&
        ascii(bytes, 0, 4) === "RIFF" &&
        ascii(bytes, 8, 12) === "WEBP" &&
        new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true) + 8 === bytes.length
      );
    case "application/pdf":
      return (
        ascii(bytes, 0, 5) === "%PDF-" && /%%EOF\s*$/.test(ascii(bytes, Math.max(0, bytes.length - 1024), bytes.length))
      );
    case docxMime:
      try {
        if (!prefix(bytes, 80, 75, 3, 4)) return false;
        layoutText(bytes);
        return true;
      } catch {
        return false;
      }
    default:
      return false;
  }
}
