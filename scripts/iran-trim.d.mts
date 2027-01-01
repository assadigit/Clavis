/** The typed surface of scripts/iran-trim.mjs (the white-space trim — UX
 *  Round 17 D3) for the vitest pin; the module itself is plain ESM. */

export interface Coverage {
  readonly w: number;
  readonly h: number;
}

export interface DecodedPng {
  readonly width: number;
  readonly height: number;
  /** RGBA, 8 bits a channel, row-major. */
  readonly data: Uint8Array;
}

export interface TrimPass {
  readonly mode: "passthrough" | "trimmed" | "unchanged";
  readonly png: Uint8Array | null;
  readonly before: Coverage;
  readonly after: Coverage;
  readonly width: number;
  readonly height: number;
}

export const TRIM: Readonly<{
  alpha: number;
  luma: number;
  margin: number;
  canvas: number;
  fullBleed: number;
  coverageMin: number;
}>;

export function decodePng(buffer: Uint8Array): DecodedPng;
export function encodePng(width: number, height: number, rgba: Uint8Array): Uint8Array;
export function isWhitespace(r: number, g: number, b: number, a: number): boolean;
export function clearPaper(data: Uint8Array): number;
export function opaquePaperCount(data: Uint8Array): number;
export function contentBox(img: DecodedPng): { x0: number; y0: number; x1: number; y1: number; w: number; h: number } | null;
export function coverageOf(img: DecodedPng): Coverage;
export function isFullBleed(cov: Coverage): boolean;
export function trimRaster(buffer: Uint8Array): TrimPass;
export function coverageLine(slug: string, cov: Coverage): string;
