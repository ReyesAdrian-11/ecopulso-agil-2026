import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const destino = resolve(raiz, "dist");
const paquete = JSON.parse(await readFile(resolve(raiz, "package.json"), "utf8"));

await rm(destino, { recursive: true, force: true });
await mkdir(destino, { recursive: true });

const archivos = [
  ["src/core.js", "core.js"],
  ["web/index.html", "index.html"],
  ["web/app.js", "app.js"],
  ["web/styles.css", "styles.css"],
  ["data/lecturas_ejemplo.csv", "lecturas_ejemplo.csv"],
];

for (const [origen, nombre] of archivos) {
  await copyFile(resolve(raiz, origen), resolve(destino, nombre));
}

const version = {
  nombre: paquete.name,
  version: paquete.version,
  generado: new Date().toISOString(),
};
await writeFile(resolve(destino, "version.json"), `${JSON.stringify(version, null, 2)}\n`, "utf8");
console.log(`EcoPulso ${paquete.version} compilado en dist/.`);
