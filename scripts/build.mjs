import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const projectRoot = path.resolve(import.meta.dirname, "..");
const distRoot = path.join(projectRoot, "dist");
const distPackageRoot = path.join(distRoot, "package");
const sourcePackageRoot = path.join(projectRoot, "package");
const verifyOnly = process.argv.includes("--verify-only");

async function listFiles(rootPath) {
  const files = [];
  async function walk(currentPath) {
    const entries = await fs.readdir(currentPath, { withFileTypes: true });
    for (const entry of entries) {
      const absolutePath = path.join(currentPath, entry.name);
      if (entry.isDirectory()) {
        await walk(absolutePath);
        continue;
      }
      files.push(path.relative(rootPath, absolutePath).replaceAll("\\", "/"));
    }
  }
  await walk(rootPath);
  files.sort();
  return files;
}

async function sha256(filePath) {
  const data = await fs.readFile(filePath);
  return crypto.createHash("sha256").update(data).digest("hex");
}

async function verifyPackageEquality(leftRoot, rightRoot) {
  const [leftFiles, rightFiles] = await Promise.all([listFiles(leftRoot), listFiles(rightRoot)]);
  if (JSON.stringify(leftFiles) !== JSON.stringify(rightFiles)) {
    throw new Error("Package file lists differ between source package and built output.");
  }

  for (const relativePath of leftFiles) {
    const [leftHash, rightHash] = await Promise.all([
      sha256(path.join(leftRoot, relativePath)),
      sha256(path.join(rightRoot, relativePath)),
    ]);
    if (leftHash !== rightHash) {
      throw new Error(`Package file differs from original npm package: ${relativePath}`);
    }
  }
}

if (!verifyOnly) {
  await fs.rm(distRoot, { recursive: true, force: true });
  await fs.mkdir(distPackageRoot, { recursive: true });
  await fs.cp(sourcePackageRoot, distPackageRoot, { recursive: true });
}

await verifyPackageEquality(sourcePackageRoot, distPackageRoot);

if (verifyOnly) {
  console.log("Verified dist/package matches the original npm package exactly.");
} else {
  console.log(`Built distributable package at ${path.relative(projectRoot, distPackageRoot)} and verified it matches the original npm package exactly.`);
}
