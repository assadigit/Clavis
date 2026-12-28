/**
 * CLAVIS — the binary seam for .cvx files (the at-rest round, S2 /
 * DECISIONS §201+§202): a CLAVIS-ENC1 file is an ASCII magic line over
 * REAL BINARY (GCM ciphertext) — reading it through a text lens
 * (File.text() / a lossy UTF-8 decode) mangles the bytes before Go ever
 * sees them, and the GCM tag fails. Every .cvx read goes through here:
 * raw bytes in, base64 out — binary never rides a JSON/string argument.
 */

/** The ASCII magic every CLAVIS-ENC1 file starts with (internal/
 *  backupcrypto's Magic — "CLAVIS-ENC1"). */
const CLAVIS_ENC1_MAGIC = "CLAVIS-ENC1";

/** True when the raw bytes open with the CLAVIS-ENC1 magic (the sniff
 *  happens on BYTES, before any decode — the §202 discipline). */
export function hasClavisEnc1Magic(bytes: Uint8Array): boolean {
  if (bytes.length < CLAVIS_ENC1_MAGIC.length) return false;
  for (let i = 0; i < CLAVIS_ENC1_MAGIC.length; i++) {
    if (bytes[i] !== CLAVIS_ENC1_MAGIC.charCodeAt(i)) return false;
  }
  return true;
}

/** Base64 for the raw bytes (chunked btoa — spread-call limits make the
 *  one-shot form throw on real backup sizes). The Go bindings decode
 *  this straight back to bytes; this is the ONLY shape a .cvx file's
 *  content crosses the boundary in (DECISIONS §201). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

/** Read a File as raw bytes — the front of every binary-safe read. */
export async function readFileBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}
