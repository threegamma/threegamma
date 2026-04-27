import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

interface PackageJson {
  name: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  scripts?: Record<string, string>;
}

interface DeadDependency {
  packageName: string;
  dependency: string;
  type: "dependencies" | "devDependencies" | "peerDependencies";
}

// Build tools and dev dependencies that are used via config files, not imports
const BUILD_TOOL_PATTERNS = [
  /^@tailwindcss\//,
  /^@vitejs\//,
  /^@tanstack\/router-plugin/,
  /^tailwindcss$/,
  /^typescript$/,
  /^vite$/,
  /^vite-plugin-/,
  /^eslint/,
  /^@eslint\//,
  /^prettier/,
  /^typescript-eslint$/,
  /^globals$/,
  /^tw-animate-css$/,
  /^dotenv/,
  /^vitest$/,
  /^npm-run-all$/,
  /^kysely-ctl$/,
  /^why-is-node-running$/,
  /^ts-morph$/,
  /^jiti$/,
];

// Runtime dependencies that are used indirectly or via framework integration
const RUNTIME_INDIRECT_PATTERNS = [
  /^@sentry\/profiling-node$/, // Sentry profiling is auto-loaded
  /^react-dom$/, // React ecosystem
];

const DEBUG = process.argv.includes("--debug");

function getPackageDirs(): string[] {
  const packagesDir = join(process.cwd(), "packages");
  return readdirSync(packagesDir)
    .map((name) => join(packagesDir, name))
    .filter((path) => {
      try {
        return statSync(path).isDirectory() && statSync(join(path, "package.json")).isFile();
      } catch {
        return false;
      }
    });
}

function readPackageJson(packageDir: string): PackageJson {
  const content = readFileSync(join(packageDir, "package.json"), "utf-8");
  return JSON.parse(content);
}

function isDependencyUsed(packageDir: string, dependency: string): boolean {
  // Search in multiple directories: src/, scripts/, and root level .ts files
  const searchDirs: string[] = [];

  if (existsSync(join(packageDir, "src"))) {
    searchDirs.push(join(packageDir, "src"));
  }
  if (existsSync(join(packageDir, "scripts"))) {
    searchDirs.push(join(packageDir, "scripts"));
  }

  // If no src/ dir, search the package root (but not node_modules)
  if (searchDirs.length === 0) {
    searchDirs.push(packageDir);
  }

  for (const searchDir of searchDirs) {
    try {
      const cmd = `grep -rE "['\\"]${dependency}['/\\"]" "${searchDir}" --include="*.ts" --include="*.tsx" --include="*.js" --include="*.jsx" 2>/dev/null`;

      if (DEBUG) {
        console.log(`  Checking: ${dependency} in ${searchDir}`);
        console.log(`  Command: ${cmd}`);
      }

      const result = execSync(cmd, {
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
      });

      if (DEBUG && result) {
        console.log(`  Found: ${result.split("\n")[0]}`);
      }

      return true;
    } catch {
      // grep returns exit code 1 when no matches found, continue to next dir
    }
  }

  if (DEBUG) {
    console.log(`  Not found in any directory`);
  }
  return false;
}

function isUsedInScripts(pkgJson: PackageJson, dependency: string): boolean {
  if (!pkgJson.scripts) return false;
  const depBaseName = dependency.split("/").pop() || dependency;
  return Object.values(pkgJson.scripts).some(
    (script) => script.includes(dependency) || script.includes(depBaseName),
  );
}

function isUsedInConfigFiles(packageDir: string, dependency: string): boolean {
  const configFiles = [
    "tsconfig.json",
    "vite.config.ts",
    "vite.config.js",
    "tailwind.config.js",
    "tailwind.config.mjs",
    "tailwind.config.ts",
    "biome.json",
    ".eslintrc.js",
    ".eslintrc.json",
    "eslint.config.js",
  ];

  for (const configFile of configFiles) {
    const configPath = join(packageDir, configFile);
    if (existsSync(configPath)) {
      try {
        const content = readFileSync(configPath, "utf-8");
        if (content.includes(dependency)) {
          return true;
        }
      } catch {
        // Ignore read errors
      }
    }
  }
  return false;
}

function isBuildToolDependency(dependency: string): boolean {
  return BUILD_TOOL_PATTERNS.some((pattern) => pattern.test(dependency));
}

function isIndirectRuntimeDependency(dependency: string): boolean {
  return RUNTIME_INDIRECT_PATTERNS.some((pattern) => pattern.test(dependency));
}

function isTypesPackageForExistingDep(dependency: string, pkgJson: PackageJson): boolean {
  if (!dependency.startsWith("@types/")) return false;
  const basePkg = dependency.replace("@types/", "").replace("__", "/");
  return !!(pkgJson.dependencies?.[basePkg] || pkgJson.devDependencies?.[basePkg]);
}

function shouldSkipDependency(
  dependency: string,
  depType: "dependencies" | "devDependencies" | "peerDependencies",
  pkgJson: PackageJson,
  packageDir: string,
): string | null {
  // Skip @fifth-door/config - always used for tsconfig extends
  if (dependency === "@fifth-door/config") {
    return "tsconfig extends";
  }

  // Skip type packages for existing dependencies
  if (isTypesPackageForExistingDep(dependency, pkgJson)) {
    return "types for existing dependency";
  }

  // Skip build tools in devDependencies
  if (depType === "devDependencies" && isBuildToolDependency(dependency)) {
    return "build tool";
  }

  // Skip dependencies used in scripts
  if (isUsedInScripts(pkgJson, dependency)) {
    return "used in scripts";
  }

  // Skip dependencies used in config files
  if (isUsedInConfigFiles(packageDir, dependency)) {
    return "used in config";
  }

  // Skip indirect runtime dependencies
  if (depType === "dependencies" && isIndirectRuntimeDependency(dependency)) {
    return "indirect runtime";
  }

  // Skip peer dependencies - they're expected to be provided by consumers
  if (depType === "peerDependencies") {
    return "peer dependency";
  }

  return null;
}

function findDeadDependencies(): DeadDependency[] {
  const packageDirs = getPackageDirs();
  const deadDeps: DeadDependency[] = [];

  for (const packageDir of packageDirs) {
    const pkgJson = readPackageJson(packageDir);

    if (DEBUG) {
      console.log(`\n📦 Checking ${pkgJson.name}`);
    }

    // Only check "dependencies" - devDependencies are for build/types/tests and don't cause runtime issues
    const deps = pkgJson.dependencies;
    if (!deps) continue;

    for (const dependency of Object.keys(deps)) {
      const skipReason = shouldSkipDependency(dependency, "dependencies", pkgJson, packageDir);
      if (skipReason) {
        if (DEBUG) {
          console.log(`  Skipping ${dependency}: ${skipReason}`);
        }
        continue;
      }

      const isUsed = isDependencyUsed(packageDir, dependency);
      if (!isUsed) {
        deadDeps.push({
          packageName: pkgJson.name,
          dependency,
          type: "dependencies",
        });
      }
    }
  }

  return deadDeps;
}

function main() {
  console.log("🔍 Scanning for dead dependencies (production only)...\n");
  console.log("Note: Only checking 'dependencies', not devDependencies or peerDependencies\n");

  const deadDeps = findDeadDependencies();

  if (deadDeps.length === 0) {
    console.log("✅ No dead dependencies found!");
    return;
  }

  console.log(`\n⚠️  Found ${deadDeps.length} potentially dead dependencies:\n`);

  // Separate internal (@fifth-door) from external dependencies
  const internalDead: DeadDependency[] = [];
  const externalDead: DeadDependency[] = [];

  for (const dep of deadDeps) {
    if (dep.dependency.startsWith("@fifth-door/")) {
      internalDead.push(dep);
    } else {
      externalDead.push(dep);
    }
  }

  if (internalDead.length > 0) {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🏠 INTERNAL (@fifth-door/*) - Higher confidence\n");

    const internalByPkg = new Map<string, DeadDependency[]>();
    for (const dep of internalDead) {
      const existing = internalByPkg.get(dep.packageName) || [];
      existing.push(dep);
      internalByPkg.set(dep.packageName, existing);
    }

    for (const [packageName, deps] of internalByPkg) {
      console.log(`📦 ${packageName}`);
      for (const dep of deps) {
        console.log(`   └─ ${dep.dependency} (${dep.type})`);
      }
      console.log();
    }
  }

  if (externalDead.length > 0) {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📦 EXTERNAL - May have indirect usage patterns\n");

    const externalByPkg = new Map<string, DeadDependency[]>();
    for (const dep of externalDead) {
      const existing = externalByPkg.get(dep.packageName) || [];
      existing.push(dep);
      externalByPkg.set(dep.packageName, existing);
    }

    for (const [packageName, deps] of externalByPkg) {
      console.log(`📦 ${packageName}`);
      for (const dep of deps) {
        console.log(`   └─ ${dep.dependency} (${dep.type})`);
      }
      console.log();
    }
  }

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("Summary:");
  console.log(`  Internal: ${internalDead.length} potentially dead`);
  console.log(`  External: ${externalDead.length} potentially dead`);
  console.log("\n⚠️  Verify each before removing - some may be used indirectly.");
}

main();
