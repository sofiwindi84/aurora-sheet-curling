// Aurora Sheet — Lantern Curling: hand-in entrypoint.
// Copies the static game and its screenshots to the output directory and
// writes the dossier the judge reads, using the kit's vendored library.

import { cpSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

function copyTree(name: string): number {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
  return readdirSync(from, { recursive: true }).length;
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  const gameFiles = copyTree("game");
  const shotFiles = copyTree("screenshots");
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(
    `Aurora Sheet handed in: ${gameFiles} game entries, ${shotFiles} screenshots, ` +
      `dossier ${dossier.length} bytes -> ${outputDir}`,
  );
}

main();
