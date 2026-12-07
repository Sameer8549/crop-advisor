import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const budget = 350 * 1024;
const assets = join(process.cwd(), "dist", "assets");
const files = (await readdir(assets)).filter((file) => file.endsWith(".js"));
const sizes = await Promise.all(
  files.map(async (file) => [file, (await stat(join(assets, file))).size]),
);
const largest = sizes.sort((a, b) => b[1] - a[1])[0];
if (largest && largest[1] > budget)
  throw new Error(`JavaScript bundle budget exceeded: ${largest[0]}`);
console.log(`JavaScript bundle budget: ${largest?.[1] ?? 0}/${budget} bytes`);
