/**
 * Stable, human-friendly JSON formatting for files in /content.
 *
 * Mirrors the hand-written style of the content files so edits made in the admin area
 * produce small, readable git diffs: short arrays of plain values, records inside lists and
 * very short objects stay on one line; everything else is indented with two spaces.
 */

const MAX_LINE = 140;
const SHORT_OBJECT = 50;

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

function isPlain(value: Json): boolean {
  return value === null || typeof value !== "object";
}

function inline(value: Json): string {
  if (Array.isArray(value)) return value.length ? `[${value.map(inline).join(", ")}]` : "[]";
  if (value && typeof value === "object") {
    const entries = Object.entries(value);
    return entries.length ? `{ ${entries.map(([k, v]) => `${JSON.stringify(k)}: ${inline(v)}`).join(", ")} }` : "{}";
  }
  return JSON.stringify(value);
}

function format(value: Json, indent: number, prefixLength: number, inArray: boolean): string {
  if (isPlain(value)) return JSON.stringify(value);
  const pad = " ".repeat(indent + 2);
  const close = " ".repeat(indent);

  if (Array.isArray(value)) {
    if (!value.length) return "[]";
    const oneLine = inline(value);
    if (value.every(isPlain) && indent + prefixLength + oneLine.length <= MAX_LINE) return oneLine;
    const items = value.map((v) => `${pad}${format(v, indent + 2, 0, true)}`);
    return `[\n${items.join(",\n")}\n${close}]`;
  }

  const entries = Object.entries(value as Record<string, Json>);
  if (!entries.length) return "{}";
  if (entries.every(([, v]) => isPlain(v))) {
    const oneLine = inline(value);
    // Records in a list ({ "title", "body" } pairs) read best one per line; small objects stay compact.
    if (inArray || oneLine.length <= SHORT_OBJECT) return oneLine;
  }
  const lines = entries.map(([k, v]) => {
    const key = `${JSON.stringify(k)}: `;
    return `${pad}${key}${format(v, indent + 2, key.length, false)}`;
  });
  return `{\n${lines.join(",\n")}\n${close}}`;
}

export function formatContentJson(value: unknown): string {
  return `${format(JSON.parse(JSON.stringify(value)) as Json, 0, 0, false)}\n`;
}
