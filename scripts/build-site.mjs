import { cp, mkdir } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const frontendRoot = resolve(projectRoot, "frontend");
const sharedRoot = resolve(projectRoot, "shared");
const siteRoot = resolve(projectRoot, "site");
const distRoot = resolve(siteRoot, "dist");

if (!distRoot.startsWith(`${siteRoot}${sep}`)) {
  throw new Error("Build output must remain inside the Site project folder.");
}

await mkdir(distRoot, { recursive: true });
await cp(frontendRoot, distRoot, { recursive: true, force: true });
await cp(sharedRoot, resolve(distRoot, "shared"), { recursive: true, force: true });
process.stdout.write(`Copied the frontend into ${distRoot}\n`);

