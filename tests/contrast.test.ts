import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

function luminance(hex: string) {
  const channels = hex.slice(1).match(/.{2}/g)!.map((channel) => parseInt(channel, 16) / 255).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722;
}

function contrast(foreground: string, background: string) {
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0]! + 0.05) / (values[1]! + 0.05);
}

describe("light theme contrast", () => {
  it("keeps normal copy, muted copy, placeholders, and feedback above WCAG AA", () => {
    const pairs: Array<[string, string, string]> = [
      ["body text", "#0f172a", "#f8fafc"],
      ["muted slate text", "#475569", "#ffffff"],
      ["muted slate text on page background", "#475569", "#f8fafc"],
      ["placeholder text", "#475569", "#ffffff"],
      ["indigo link", "#4338ca", "#ffffff"],
      ["indigo link on tint", "#4338ca", "#eef2ff"],
      ["error text", "#b91c1c", "#ffffff"],
      ["success text", "#047857", "#ffffff"],
      ["amber notice text", "#78350f", "#fffbeb"],
      ["rose notice text", "#881337", "#fff1f2"],
      ["white button text", "#ffffff", "#4338ca"],
      ["white button text on green action", "#ffffff", "#047857"],
    ];
    for (const [label, foreground, background] of pairs) assert.ok(contrast(foreground, background) >= 4.5, `${label}: ${contrast(foreground, background).toFixed(2)}:1`);
  });

  it("forces light controls with dark input text, visible borders, and readable placeholders", () => {
    const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
    assert.match(css, /color-scheme:\s*light/);
    assert.doesNotMatch(css, /prefers-color-scheme:\s*dark/);
    assert.match(css, /color:\s*#0f172a/);
    assert.match(css, /border:\s*1px solid #64748b/);
    assert.match(css, /color:\s*#475569;\s*opacity:\s*1/);
  });
});
