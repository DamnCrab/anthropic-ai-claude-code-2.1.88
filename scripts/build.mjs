import fs from "node:fs/promises";
import path from "node:path";

const projectRoot = path.resolve(import.meta.dirname, "..");
const distRoot = path.join(projectRoot, "dist");
const distPackageRoot = path.join(distRoot, "package");
const entrypoint = path.join(projectRoot, "package", "cli.js");

await fs.rm(distRoot, { recursive: true, force: true });
await fs.mkdir(distPackageRoot, { recursive: true });

const buildResult = await Bun.build({
  entrypoints: [entrypoint],
  outdir: distPackageRoot,
  target: "bun",
  format: "esm",
  sourcemap: "linked",
  naming: "cli.js",
});

if (!buildResult.success) {
  for (const log of buildResult.logs) {
    console.error(log);
  }
  process.exit(1);
}

const generatedCliPath = path.join(distPackageRoot, "cli.js");
const generatedCli = await fs.readFile(generatedCliPath, "utf8");

if (!generatedCli.startsWith("#!/usr/bin/env node")) {
  await fs.writeFile(generatedCliPath, `#!/usr/bin/env node\n${generatedCli}`, "utf8");
}

for (const relativePath of ["package.json", "README.md", "LICENSE.md", "sdk-tools.d.ts", "bun.lock"]) {
  await fs.copyFile(path.join(projectRoot, "package", relativePath), path.join(distPackageRoot, relativePath));
}

await fs.cp(path.join(projectRoot, "package", "vendor"), path.join(distPackageRoot, "vendor"), { recursive: true });

console.log(`Built distributable package at ${path.relative(projectRoot, distPackageRoot)}.`);
