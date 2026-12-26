/**
 * CLAVIS — D1 pins (the design-system program's desktop semantic-token
 * round, 2026-12-27): the dark rework + the semantic contract layer.
 *
 * Source pins follow the §138 convention (CRLF-proof reads of the repo
 * files — jsdom cannot compute CSS, so the color wiring is pinned where it
 * lives). The gates themselves (check-contrast, 81 pairs) own the measured
 * ratios; these pins own the SHAPE of the rework: the deep #175DDC-family
 * fills, the layered slate ramp, the restrained emerald, the byte-preserved
 * light theme, and the alias layer over the legacy names.
 */
import { describe, expect, it } from "vitest";

/** Read a repo file from the vitest root (frontend/). */
async function read(rel: string): Promise<string> {
  const fs = await import("fs");
  return fs.readFileSync(rel, "utf8");
}

/** §138's CRLF self-proof: the pin must match a Windows-shaped copy too. */
function crlfProof(source: string): string {
  return source.replace(/\r?\n/g, "\r\n");
}

async function tokens(): Promise<{ src: string; solid: string }> {
  const src = await read("src/design-tokens.css");
  const solid = src.split("html.solid {")[1] ?? "";
  return { src, solid };
}

describe("D1 — the dark blue is the #175DDC family's deep fills", () => {
  it("the primary family + the selected construction are re-pointed; the BW light-blue constructions are gone", async () => {
    const { solid } = await tokens();
    for (const s of [solid, crlfProof(solid)] as const) {
      /* The signature blue itself fills the dark CTAs (white on it 5.8:1);
         hover deepens to brand-700's value — the same motion as light. */
      expect(s).toMatch(/--color-primary:\s*#175DDC;/);
      expect(s).toMatch(/--color-primary-strong:\s*#1A41AC;/);
      expect(s).toMatch(/--text-on-primary:\s*#FFFFFF;/);
      /* The selected row: the DEEP brand fill + the brand-300 bar (4.4:1
         against the fill). */
      expect(s).toMatch(/--glass-bg-selected:\s*#1E3A65;/);
      expect(s).toMatch(/--selected-bar:\s*#79A1E9;/);
      /* The accessible brand foreground: a light tint of the family. */
      expect(s).toMatch(/--color-accent-text:\s*#8FB6F5;/);
      /* The retired BW constructions may not creep back as VALUES. */
      expect(s).not.toMatch(/--color-primary:\s*#65ABFF/);
      expect(s).not.toMatch(/--glass-bg-selected:\s*#2A3A52/);
      expect(s).not.toMatch(/--selected-bar:\s*#65ABFF/);
      expect(s).not.toMatch(/--text-on-primary:\s*#121A27/);
    }
  });

  it("the ON-chip family is the deep brand-blue family, one step brighter than the selected fill", async () => {
    const { solid } = await tokens();
    for (const s of [solid, crlfProof(solid)] as const) {
      expect(s).toMatch(/--color-active-soft:\s*#24457C;/);
      expect(s).toMatch(/--color-active-soft-strong:\s*#2C4F8C;/);
      expect(s).toMatch(/--text-on-active:\s*#D3E2FC;/);
      expect(s).toMatch(/--text-on-active-strong:\s*#DDE9FF;/);
      expect(s).toMatch(/--color-active-icon:\s*#79A1E9;/);
    }
  });

  it("the danger fills deepen so white on-text carries every filled CTA family in dark", async () => {
    const { solid } = await tokens();
    for (const s of [solid, crlfProof(solid)] as const) {
      /* red-600/red-700's values — the same deep reds as light (white
         5.4:1 / 8.5:1); the lightened #E05468/#E56E7F pair retired with
         the dark on-text. */
      expect(s).toMatch(/--color-danger-fill:\s*#CB263A;/);
      expect(s).toMatch(/--color-danger-fill-strong:\s*#951B2A;/);
      expect(s).not.toMatch(/--color-danger-fill:\s*#E05468/);
      expect(s).not.toMatch(/--color-danger-fill-strong:\s*#E56E7F/);
    }
  });
});

describe("D1 — the dark success family is the restrained emerald", () => {
  it("the text tier is a measured emerald; the fills are the SAME greens as light with white on-text", async () => {
    const { solid } = await tokens();
    for (const s of [solid, crlfProof(solid)] as const) {
      expect(s).toMatch(/--color-success-text:\s*#4CC98D;/);
      expect(s).toMatch(/--color-success-fill:\s*#00873C;/);
      expect(s).toMatch(/--color-success-fill-strong:\s*#00732F;/);
      expect(s).toMatch(/--text-on-success:\s*#FFFFFF;/);
      /* The switch: the same emerald track + the WHITE knob (4.63:1
         non-text, the exact light pairing). */
      expect(s).toMatch(/--color-switch-on:\s*#00873C;/);
      expect(s).toMatch(/--color-switch-knob:\s*#FFFFFF;/);
      /* The fluorescent family may not creep back as VALUES. */
      expect(s).not.toMatch(/--color-success-text:\s*#6BF178/);
      expect(s).not.toMatch(/--color-success-fill:\s*#6BF178/);
      expect(s).not.toMatch(/--color-success-fill-strong:\s*#89F493/);
      expect(s).not.toMatch(/--color-switch-on:\s*#6BF178/);
      expect(s).not.toMatch(/--color-switch-knob:\s*#121A27/);
    }
  });
});

describe("D1 — the layered cool-slate ramp", () => {
  it("canvas → panel → raised with real separation, plus the well, the faded editor fill and the line family", async () => {
    const { solid } = await tokens();
    for (const s of [solid, crlfProof(solid)] as const) {
      expect(s).toMatch(/--backdrop-base:\s*#0F141C;/);
      expect(s).toMatch(/--surface-card:\s*#1B232F;/);
      expect(s).toMatch(/--solid-surface-raised:\s*#252F3D;/);
      expect(s).toMatch(/--well-bg:\s*#141B26;/);
      expect(s).toMatch(/--surface-editor-faded:\s*#171F2B;/);
      expect(s).toMatch(/--glass-border:\s*#394556;/);
      expect(s).toMatch(/--glass-border-strong:\s*#4C5A6E;/);
      /* 455.png (DECISIONS §192): the dark hairline stepped down to a
         whisper — the light theme's own panel relationship, restored. */
      expect(s).toMatch(/--divider:\s*#222C3A;/);
      expect(s).not.toMatch(/--divider:\s*#2A3444;/);
      /* The blue-tinted input-family frame, one clear blue step off the
         neutral line. */
      expect(s).toMatch(/--editor-border:\s*#31405F;/);
      /* The retired BW slate may not creep back. */
      expect(s).not.toMatch(/--backdrop-base:\s*#121A27/);
      expect(s).not.toMatch(/--surface-card:\s*#202733/);
      expect(s).not.toMatch(/--well-bg:\s*#1A222E/);
    }
  });
});

describe("D1 — the light theme is preserved (byte-identical core)", () => {
  it("the light brand blue, canvas, card, greens and key families are untouched", async () => {
    const { src } = await tokens();
    for (const s of [src, crlfProof(src)] as const) {
      /* The pinned signature: brand-600 IS the light primary, and the
         §161 greens keep their exact bytes. */
      expect(s).toMatch(/--brand-600:\s*#175DDC;/);
      expect(s).toMatch(/--color-primary:\s*var\(--brand-600\);/);
      expect(s).toMatch(/--green-600:\s*#00873C;/);
      expect(s).toMatch(/--green-700:\s*#00732F;/);
      expect(s).toMatch(/--color-success-fill:\s*var\(--green-600\);/);
      expect(s).toMatch(/--color-success-fill-strong:\s*var\(--green-700\);/);
      /* The light surfaces + text pairs. */
      expect(s).toMatch(/--backdrop-base:\s*#F3F6F9;/);
      expect(s).toMatch(/--surface-card:\s*#FCFCFD;/);
      expect(s).toMatch(/--glass-bg-selected:\s*var\(--brand-100\);/);
      expect(s).toMatch(/--text:\s*#1B2029;/);
      expect(s).toMatch(/--text-muted:\s*#57647F;/);
      expect(s).toMatch(/--editor-border:\s*#CFDFF7;/);
      /* D4 (§189) re-pins the light ring to the measured alpha: 0.25→0.75
         (the change-of-appearance ≥3.05:1 on every real surface). */
      expect(s).toMatch(/--focus-ring:\s*0 0 0 3px rgba\(23, 93, 220, 0\.75\);/);
      expect(s).toMatch(/--glass-bg-hover:\s*rgba\(26, 65, 172, 0\.08\);/);
      expect(s).toMatch(/--color-danger-fill:\s*var\(--red-600\);/);
    }
  });
});

describe("D1 — the semantic token contract (the alias layer)", () => {
  it("every family carries its documented aliases over the legacy names", async () => {
    const { src } = await tokens();
    for (const s of [src, crlfProof(src)] as const) {
      /* Brand. */
      expect(s).toMatch(/--brand-primary:\s*var\(--color-primary\);/);
      expect(s).toMatch(/--brand-primary-hover:\s*var\(--color-primary-strong\);/);
      expect(s).toMatch(/--brand-subtle:\s*var\(--glass-bg-selected\);/);
      expect(s).toMatch(/--brand-foreground:\s*var\(--color-accent-text\);/);
      /* Surface. */
      expect(s).toMatch(/--surface-app:\s*var\(--backdrop-base\);/);
      expect(s).toMatch(/--surface-elevated:\s*var\(--solid-surface-raised\);/);
      expect(s).toMatch(/--surface-inset:\s*var\(--well-bg\);/);
      expect(s).toMatch(/--surface-selected:\s*var\(--glass-bg-selected\);/);
      /* Text + border. */
      expect(s).toMatch(/--content-primary:\s*var\(--text\);/);
      expect(s).toMatch(/--content-inverse:\s*var\(--text-on-primary\);/);
      expect(s).toMatch(/--border-default:\s*var\(--glass-border\);/);
      expect(s).toMatch(/--border-accent:\s*var\(--editor-border\);/);
      /* Status + control + state. */
      expect(s).toMatch(/--status-success-fg:\s*var\(--color-success-text\);/);
      expect(s).toMatch(/--status-danger-subtle-bg:\s*var\(--danger-soft-bg\);/);
      expect(s).toMatch(/--status-info-fg:\s*var\(--color-accent-text\);/);
      expect(s).toMatch(/--control-track-on:\s*var\(--color-switch-on\);/);
      expect(s).toMatch(/--control-selection-bar:\s*var\(--selected-bar\);/);
      expect(s).toMatch(/--state-selected:\s*var\(--glass-bg-selected\);/);
      expect(s).toMatch(/--state-focus-visible:\s*var\(--focus-ring\);/);
    }
  });

  it("the status-subtle trio carries real values in BOTH blocks (the parser's standalone rule)", async () => {
    const { src, solid } = await tokens();
    for (const s of [src, crlfProof(src)] as const) {
      expect(s).toMatch(/--status-success-subtle-bg:\s*#E4F5EB;/);
      expect(s).toMatch(/--status-warning-subtle-bg:\s*#FDF3D8;/);
      expect(s).toMatch(/--status-info-subtle-bg:\s*var\(--brand-50\);/);
    }
    for (const s of [solid, crlfProof(solid)] as const) {
      expect(s).toMatch(/--status-success-subtle-bg:\s*#12241C;/);
      expect(s).toMatch(/--status-warning-subtle-bg:\s*#2C2415;/);
      expect(s).toMatch(/--status-info-subtle-bg:\s*#16233C;/);
    }
  });

  it("the :root block defines every custom property exactly once (no shadowed duplicates)", async () => {
    const { src } = await tokens();
    const root = src.split(":root {")[1]?.split("\n}")[0] ?? "";
    const names = [...root.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)].map((m) => m[1]);
    const dupes = names.filter((n, i) => names.indexOf(n) !== i);
    expect(dupes).toEqual([]);
  });
});

describe("D1 — the contrast gate owns every new surface", () => {
  it("the 20 D1 pairs ride check-contrast (61 → 81)", async () => {
    const src = await read("scripts/check-contrast.mjs");
    for (const s of [src, crlfProof(src)] as const) {
      /* The D0-audit coverage gaps, closed: the well, the faded editor
         fill, the raised surface — plus the subtle status trio both
         themes. */
      expect(s).toMatch(/bg:\s*"--well-bg"/);
      expect(s).toMatch(/bg:\s*"--surface-editor-faded"/);
      expect(s).toMatch(/bg:\s*"--solid-surface-raised"/);
      expect(s).toMatch(/bg:\s*"--status-success-subtle-bg"/);
      expect(s).toMatch(/bg:\s*"--status-warning-subtle-bg"/);
      expect(s).toMatch(/bg:\s*"--status-info-subtle-bg"/);
    }
  });
});
