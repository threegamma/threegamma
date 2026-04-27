#!/usr/bin/env tsx
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "yaml";

interface RenderService {
  name: string;
  rootDir?: string;
  buildFilter?: {
    paths?: string[];
    ignoredPaths?: string[];
  };
}

interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

const WORKSPACE_PREFIX = "@fifth-door/";
const CRITICAL_ROOT_FILES = ["bun.lock"];

function getWorkspacePath(packageName: string): string {
  // Convert @fifth-door/db -> packages/db
  return `packages/${packageName.replace(WORKSPACE_PREFIX, "")}`;
}

function getWorkspaceDependencies(packageJson: PackageJson): string[] {
  const allDeps = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  };

  return Object.keys(allDeps)
    .filter((dep) => dep.startsWith(WORKSPACE_PREFIX))
    .map((dep) => getWorkspacePath(dep));
}

function validateService(
  service: RenderService,
  fix: boolean,
): { valid: boolean; missing: string[]; service: RenderService } {
  if (!service.rootDir) {
    return { valid: true, missing: [], service };
  }

  // Read the service's package.json
  const packageJsonPath = join(process.cwd(), service.rootDir, "package.json");
  let packageJson: PackageJson;
  try {
    packageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8"));
  } catch (_error) {
    console.warn(`⚠️  Could not read ${packageJsonPath}, skipping validation for ${service.name}`);
    return { valid: true, missing: [], service };
  }

  // Get workspace dependencies
  const workspaceDeps = getWorkspaceDependencies(packageJson);

  // Get current paths from buildFilter
  const currentPaths = service.buildFilter?.paths || [];

  // Check what's missing
  const missing: string[] = [];

  // Check service's own rootDir
  const servicePathPattern = `${service.rootDir}/**`;
  if (!currentPaths.some((p) => p === servicePathPattern)) {
    missing.push(servicePathPattern);
  }

  // Check workspace dependencies
  for (const depPath of workspaceDeps) {
    const depPattern = `${depPath}/**`;
    if (!currentPaths.some((p) => p === depPattern)) {
      missing.push(depPattern);
    }
  }

  // Check critical root files
  for (const file of CRITICAL_ROOT_FILES) {
    if (!currentPaths.includes(file)) {
      missing.push(file);
    }
  }

  if (missing.length === 0) {
    return { valid: true, missing: [], service };
  }

  // If fix mode, add missing paths
  if (fix) {
    const updatedService = { ...service };
    if (!updatedService.buildFilter) {
      updatedService.buildFilter = {};
    }
    if (!updatedService.buildFilter.paths) {
      updatedService.buildFilter.paths = [];
    }

    // Add missing paths in a specific order: service dir, workspace deps (sorted), root files
    const newPaths = [...updatedService.buildFilter.paths];

    // Add service's own path first if missing
    if (missing.includes(servicePathPattern)) {
      newPaths.unshift(servicePathPattern);
    }

    // Add workspace dependencies (sorted)
    const missingWorkspaceDeps = missing
      .filter((p) => p.startsWith("packages/") && p.endsWith("/**"))
      .sort();
    newPaths.push(...missingWorkspaceDeps.filter((p) => !newPaths.includes(p)));

    // Add root files at the end
    const missingRootFiles = missing.filter((p) => CRITICAL_ROOT_FILES.includes(p));
    newPaths.push(...missingRootFiles.filter((p) => !newPaths.includes(p)));

    updatedService.buildFilter.paths = newPaths;

    console.log(`✅ Fixed ${service.name}: Added ${missing.length} missing path(s)`);
    return { valid: true, missing: [], service: updatedService };
  }

  return { valid: false, missing, service };
}

function main() {
  const args = process.argv.slice(2);
  const fix = args.includes("--fix");

  console.log("🔍 Validating render.yaml buildFilter paths...\n");

  // Read render.yaml - use parseDocument to preserve comments
  const renderYamlPath = join(process.cwd(), "render.yaml");
  const renderYamlContent = readFileSync(renderYamlPath, "utf-8");
  const renderYamlDoc = parseDocument(renderYamlContent);
  const renderYaml = renderYamlDoc.toJSON();

  const services: RenderService[] = renderYaml.services || [];
  let hasErrors = false;
  const updatedServices: RenderService[] = [];

  for (const service of services) {
    if (!service.rootDir) {
      updatedServices.push(service);
      continue;
    }

    const result = validateService(service, fix);
    updatedServices.push(result.service);

    if (!result.valid) {
      hasErrors = true;
      console.log(`❌ Service: ${service.name} (rootDir: ${service.rootDir})`);
      console.log(`   Missing paths for dependencies:`);
      for (const missing of result.missing) {
        console.log(`     - ${missing}`);
      }
      console.log();
    }
  }

  if (fix) {
    // Update the document while preserving comments
    renderYamlDoc.set("services", updatedServices);
    writeFileSync(renderYamlPath, renderYamlDoc.toString(), "utf-8");

    if (hasErrors) {
      console.log("\n✅ Updated render.yaml with missing paths\n");
      hasErrors = false; // Reset since we fixed them
    }
  }

  if (hasErrors) {
    console.log("\n❌ Render path validation failed!");
    console.log(
      "\nTo fix this, add the missing paths to render.yaml buildFilter.paths for each service.",
    );
    console.log("Or run: bun run validate:render --fix\n");
    process.exit(1);
  }

  if (!hasErrors && !fix) {
    console.log("✅ All render.yaml buildFilter paths are valid!\n");
  }
}

main();
