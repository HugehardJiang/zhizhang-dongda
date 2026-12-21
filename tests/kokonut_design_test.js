const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const rootDir = path.join(__dirname, "..");
const css = fs.readFileSync(path.join(rootDir, "dashboard.css"), "utf8");
const js = fs.readFileSync(path.join(rootDir, "dashboard.js"), "utf8");
const html = fs.readFileSync(path.join(rootDir, "dashboard.html"), "utf8");
const colorsLight = fs.readFileSync(path.join(rootDir, "android/app/src/main/res/values/colors.xml"), "utf8");
const colorsNight = fs.readFileSync(path.join(rootDir, "android/app/src/main/res/values-night/colors.xml"), "utf8");
const mainActivity = fs.readFileSync(path.join(rootDir, "android/app/src/main/java/cn/neu/zhizhangdongda/MainActivity.java"), "utf8");

// 1. Zero legacy blue chrome leaks across web + Android UI files
const legacyBluePattern = /#(?:f5f8ff|fbfcff|eef4ff|e2e9f5|326edc|2e3d5d|0066cc|356d9d|1d4ed8|2563eb|3b82f6|eff6ff|dbeafe|bfdbfe|1e3a8a)\b/gi;
for (const [label, content] of [
  ["dashboard.css", css],
  ["dashboard.js", js],
  ["dashboard.html", html],
  ["values/colors.xml", colorsLight],
  ["values-night/colors.xml", colorsNight],
  ["MainActivity.java", mainActivity]
]) {
  const matches = content.match(legacyBluePattern) || [];
  assert.equal(matches.length, 0, `${label} must not contain legacy blue chrome hexes (found: ${matches.join(", ")})`);
}

// 2. CSS brace balance & KokonutUI Zinc Light/Dark tokens
let depth = 0;
for (const ch of css) {
  if (ch === "{") depth++;
  else if (ch === "}") {
    depth--;
    assert.ok(depth >= 0, "dashboard.css has unmatched closing brace");
  }
}
assert.equal(depth, 0, "dashboard.css has unbalanced braces");

for (const token of [
  "--bg-app: #FAFAFA;",
  "--surface: #FFFFFF;",
  "--surface-subtle: #F4F4F5;",
  "--text-primary: #18181B;",
  "--text-secondary: #71717A;",
  "--brand: #18181B;",
  "--on-brand: #FAFAFA;",
  "--accent: #F97316;",
  "--motion-ease-out: cubic-bezier(0.23, 1, 0.32, 1);",
  "--bg-app: #09090B;",
  "--surface: #18181B;",
  "--surface-elevated: #111113;",
  "--surface-subtle: #27272A;",
  "--brand: #FAFAFA;",
  "--on-brand: #09090B;"
]) {
  assert.ok(css.includes(token), `dashboard.css missing KokonutUI token: ${token}`);
}

for (const rule of [
  "@media screen and (prefers-color-scheme: dark)",
  "@media screen and (prefers-reduced-transparency: reduce)",
  "@media (prefers-reduced-motion: reduce)",
  ".kokonut-tray",
  ".kokonut-segmented",
  ".kokonut-segmented[data-seg-ready=\"1\"]::before",
  ".kokonut-stagger",
  ".sheet-handle",
  ".android-session-slot"
]) {
  assert.ok(css.includes(rule), `dashboard.css missing required KokonutUI rule: ${rule}`);
}

// 3. HTML theme-color meta tags match KokonutUI Zinc canvas
assert.ok(html.includes('media="(prefers-color-scheme: light)" content="#fafafa"'), "dashboard.html light theme-color must be #fafafa");
assert.ok(html.includes('media="(prefers-color-scheme: dark)" content="#09090b"'), "dashboard.html dark theme-color must be #09090b");

// 4. JS contracts for segmented tabs, bottom sheet handles, and stagger reveal
assert.ok(js.includes("kokonut-segmented"), "dashboard.js must apply .kokonut-segmented");
assert.ok(js.includes("sheet-handle"), "dashboard.js must render .sheet-handle on bottom sheets");
assert.ok(js.includes("kokonut-stagger"), "dashboard.js must apply .kokonut-stagger");
assert.ok(js.includes("syncSegmentedControls"), "dashboard.js must define syncSegmentedControls");

// 5. Android Zinc Light/Dark resources & contrast parity
assert.ok(colorsLight.includes("<color name=\"native_background\">#FAFAFA</color>"));
assert.ok(colorsLight.includes("<color name=\"native_brand\">#18181B</color>"));
assert.ok(colorsLight.includes("<color name=\"native_on_brand\">#FFFFFF</color>"));
assert.ok(colorsNight.includes("<color name=\"native_background\">#09090B</color>"));
assert.ok(colorsNight.includes("<color name=\"native_surface\">#18181B</color>"));
assert.ok(colorsNight.includes("<color name=\"native_brand\">#FAFAFA</color>"));
assert.ok(colorsNight.includes("<color name=\"native_on_brand\">#09090B</color>"));

console.log("kokonut design tests: PASS");
