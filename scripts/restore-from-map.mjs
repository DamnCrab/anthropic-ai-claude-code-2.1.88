import fs from "node:fs";
import path from "node:path";

const projectRoot = path.resolve(import.meta.dirname, "..");
const mapPath = path.join(projectRoot, "package", "cli.js.map");
const includeNodeModules = process.argv.includes("--include-node-modules");

const map = JSON.parse(fs.readFileSync(mapPath, "utf8"));

if (!Array.isArray(map.sources) || !Array.isArray(map.sourcesContent) || map.sources.length !== map.sourcesContent.length) {
  throw new Error("Invalid source map: sources and sourcesContent must be present and have the same length.");
}

const written = [];

for (let i = 0; i < map.sources.length; i += 1) {
  const sourcePath = map.sources[i];
  const sourceContent = map.sourcesContent[i];

  if (typeof sourcePath !== "string" || typeof sourceContent !== "string") {
    continue;
  }

  if (!includeNodeModules && sourcePath.includes("/node_modules/")) {
    continue;
  }

  const outputPath = path.resolve(path.dirname(mapPath), sourcePath);

  if (!outputPath.startsWith(projectRoot + path.sep) && outputPath !== projectRoot) {
    throw new Error(`Refusing to write outside project root: ${sourcePath}`);
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, sourceContent, "utf8");
  written.push(path.relative(projectRoot, outputPath));
}

console.log(`Restored ${written.length} files from ${path.relative(projectRoot, mapPath)}.`);
