import fs from "node:fs";
import path from "node:path";
import { ts } from "ts-morph";

const BLOCKED_DIR_NAMES = new Set(["node_modules", ".git", "dist", "build"]);

/**
 * Resolve and validate the directory the user wants to analyze.
 *
 * only accept an explicit directory path, resolve it to an
 * absolute path, and verify it exists. We never follow user input into
 * shell commands or dynamic code execution.
 */
export function resolveTarget(inputPath: string): string {
  const resolved = path.resolve(process.cwd(), inputPath);

  if (!fs.existsSync(resolved)) {
    throw new Error(`Target path does not exist: ${inputPath}`);
  }

  const stat = fs.statSync(resolved);
  if (!stat.isDirectory()) {
    throw new Error(`Target path is not a directory: ${inputPath}`);
  }

  const dirName = path.basename(resolved);
  if (BLOCKED_DIR_NAMES.has(dirName)) {
    throw new Error(
      `Refusing to analyze "${dirName}" directly. Point at your source folder (e.g. ./src).`
    );
  }

  return resolved;
}

/**
 * Human-readable project label for CLI and viewer.
 * Prefers package.json "name" at the analyzed root; falls back to folder basename.
 */
export function resolveProjectName(targetDir: string): string {
  const packageJsonPath = path.join(targetDir, "package.json");

  if (fs.existsSync(packageJsonPath)) {
    try {
      const raw = fs.readFileSync(packageJsonPath, "utf8");
      const pkg = JSON.parse(raw) as { name?: unknown };
      if (typeof pkg.name === "string" && pkg.name.trim()) {
        return pkg.name.trim();
      }
    } catch {
      // fall through to basename
    }
  }

  return path.basename(targetDir);
}

type ParsedTsConfig = {
  files?: unknown;
  include?: unknown;
  compilerOptions?: { paths?: unknown };
  references?: Array<{ path?: unknown }>;
};

function readTsConfigJson(configPath: string): ParsedTsConfig | null {
  try {
    const result = ts.readConfigFile(configPath, (p) =>
      fs.readFileSync(p, "utf8")
    );
    if (result.error || !result.config || typeof result.config !== "object") {
      return null;
    }
    return result.config as ParsedTsConfig;
  } catch {
    return null;
  }
}

function resolveReferenceFile(baseDir: string, refPath: string): string | null {
  const candidate = path.resolve(baseDir, refPath);
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }
  const nested = path.join(candidate, "tsconfig.json");
  if (fs.existsSync(nested) && fs.statSync(nested).isFile()) {
    return nested;
  }
  return null;
}

/**
 * Follow Vite/TS solution-style `tsconfig.json` (`files: []`, `references: [...]`)
 * to the referenced app config so path aliases (`@/*`) resolve cleanly.
 */
function resolveReferencedAppTsConfig(tsConfigPath: string): string {
  const parsed = readTsConfigJson(tsConfigPath);
  if (!parsed) return tsConfigPath;

  if (parsed.compilerOptions?.paths) return tsConfigPath;
  if (!Array.isArray(parsed.references) || parsed.references.length === 0) {
    return tsConfigPath;
  }

  const isSolutionConfig =
    (Array.isArray(parsed.files) && parsed.files.length === 0) ||
    (!parsed.include && !parsed.compilerOptions?.paths);
  if (!isSolutionConfig) return tsConfigPath;

  const baseDir = path.dirname(tsConfigPath);
  const candidates = parsed.references
    .map((ref) => (typeof ref?.path === "string" ? ref.path : null))
    .filter((refPath): refPath is string => Boolean(refPath))
    .map((refPath) => resolveReferenceFile(baseDir, refPath))
    .filter((file): file is string => Boolean(file))
    .map((file) => {
      const lower = path.basename(file).toLowerCase();
      const refParsed = readTsConfigJson(file);
      const hasPaths = Boolean(refParsed?.compilerOptions?.paths);
      const isAppLike = /(?:^|\.)(app|web|client)(?:\.|$)/.test(lower);
      const isNonApp = /(?:^|\.)(node|vitest|jest|eslint|build)(?:\.|$)/.test(
        lower
      );

      let score = 0;
      if (hasPaths && !isNonApp) score += 4;
      else if (hasPaths) score += 2;
      if (isAppLike) score += 3;
      if (isNonApp) score -= 2;

      return { file, hasPaths, isAppLike, score };
    });

  if (candidates.length === 0) return tsConfigPath;

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0]!;
  return best.hasPaths || best.isAppLike ? best.file : tsConfigPath;
}

/**
 * Find the nearest tsconfig.json starting from the target directory.
 * TypeScript uses this for module resolution — not for running code.
 */
export function findTsConfig(targetDir: string): string | undefined {
  let current = targetDir;

  for (let depth = 0; depth < 6; depth++) {
    const candidate = path.join(current, "tsconfig.json");
    if (fs.existsSync(candidate)) {
      return resolveReferencedAppTsConfig(candidate);
    }

    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }

  return undefined;
}
