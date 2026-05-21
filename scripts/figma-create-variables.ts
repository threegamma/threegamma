/**
 * Reads styles from a Figma file and creates matching Variables in a new collection.
 *
 * Usage:
 *   FIGMA_TOKEN=figd_xxx FILE_KEY=aI3A3KWCPoFH0RrNBlWS9p bunx tsx scripts/figma-create-variables.ts
 *
 * Requires scopes: File content (read) + Variables (read & write)
 */

const TOKEN = process.env.FIGMA_TOKEN;
const FILE_KEY = process.env.FILE_KEY ?? "aI3A3KWCPoFH0RrNBlWS9p";
const COLLECTION_NAME = "Design Tokens";

if (!TOKEN) {
  console.error("Set FIGMA_TOKEN env var");
  process.exit(1);
}

const headers = { "X-Figma-Token": TOKEN, "Content-Type": "application/json" };

async function figma(path: string, opts?: RequestInit) {
  const res = await fetch(`https://api.figma.com/v1${path}`, {
    ...opts,
    headers: { ...headers, ...(opts?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Figma API ${path} → ${res.status}: ${body}`);
  }
  return res.json();
}

// ── helpers ──────────────────────────────────────────────────────────────────

function toHex(r: number, g: number, b: number) {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.round(v * 255).toString(16).padStart(2, "0"))
      .join("")
  ).toUpperCase();
}

// ── 1. Fetch styles from file ─────────────────────────────────────────────────

console.log("Fetching file styles…");
const { styles: stylesMeta } = await figma(`/files/${FILE_KEY}/styles`);

if (!stylesMeta || Object.keys(stylesMeta).length === 0) {
  console.log("No styles found in file. Nothing to do.");
  process.exit(0);
}

// Collect node IDs of color styles only
const colorStyles = Object.values(stylesMeta as Record<string, { node_id: string; name: string; style_type: string }>)
  .filter((s) => s.style_type === "FILL");

console.log(`Found ${colorStyles.length} color style(s).`);

// ── 2. Fetch node details to get actual color values ─────────────────────────

const nodeIds = colorStyles.map((s) => s.node_id).join(",");
const { nodes } = await figma(`/files/${FILE_KEY}/nodes?ids=${encodeURIComponent(nodeIds)}`);

type ColorVar = { name: string; r: number; g: number; b: number; a: number };
const colorVars: ColorVar[] = [];

for (const style of colorStyles) {
  const node = nodes[style.node_id]?.document;
  if (!node) continue;
  const fill = node.fills?.[0];
  if (fill?.type !== "SOLID") continue;
  colorVars.push({
    name: style.name.replace(/\//g, "/"), // Figma uses / for grouping
    r: fill.color.r,
    g: fill.color.g,
    b: fill.color.b,
    a: fill.opacity ?? fill.color.a ?? 1,
  });
}

if (colorVars.length === 0) {
  console.log("No solid-color styles found. Nothing to create.");
  process.exit(0);
}

console.log(`\nColor variables to create:`);
colorVars.forEach((v) => console.log(`  ${v.name} → ${toHex(v.r, v.g, v.b)}`));

// ── 3. Check for existing variable collections ────────────────────────────────

console.log(`\nFetching existing variable collections…`);
const { meta } = await figma(`/files/${FILE_KEY}/variables/local`);
const existing = meta?.variableCollections ?? {};

let collectionId: string | undefined = Object.values(
  existing as Record<string, { name: string; id: string }>
).find((c) => c.name === COLLECTION_NAME)?.id;

// ── 4. POST variables via /v1/files/:key/variables ───────────────────────────

console.log(`\nCreating variables in collection "${COLLECTION_NAME}"…`);

const variableCollections = collectionId
  ? []
  : [{ action: "CREATE", id: "new-collection", name: COLLECTION_NAME, initialModeId: "new-mode" }];

const variables = colorVars.map((v, i) => ({
  action: "CREATE",
  id: `var-${i}`,
  name: v.name,
  variableCollectionId: collectionId ?? "new-collection",
  resolvedType: "COLOR",
}));

const variableModeValues = colorVars.map((v, i) => ({
  variableId: `var-${i}`,
  modeId: collectionId
    ? Object.values(existing as Record<string, { modes: { modeId: string }[] }>)
        .find((c: any) => c.id === collectionId)
        ?.modes[0]?.modeId ?? "new-mode"
    : "new-mode",
  value: { r: v.r, g: v.g, b: v.b, a: v.a },
}));

const payload = { variableCollections, variables, variableModeValues };

const result = await figma(`/files/${FILE_KEY}/variables`, {
  method: "POST",
  body: JSON.stringify(payload),
});

console.log("\nDone! Response:");
console.log(JSON.stringify(result, null, 2));
