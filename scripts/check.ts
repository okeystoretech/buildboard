import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

const DIR = "scripts/checks";
const arquivos = readdirSync(DIR)
  .filter((f) => f.endsWith(".ts"))
  .sort();

if (arquivos.length === 0) {
  console.error(`${DIR}: nenhuma checagem — o portão estaria passando vazio.`);
  process.exit(1);
}

for (const arquivo of arquivos) {
  // Um processo por checagem: cada script chama process.exit, e num processo
  // único o primeiro exit mataria os outros — inclusive um exit(0) de sucesso.
  // --env-file-if-exists: o npm run nao carrega .env e o portao do banco
  // precisa do DATABASE_URL. Em CI nao ha .env e a variavel vem do ambiente.
  const r = spawnSync("npx", ["tsx", "--env-file-if-exists=.env", `${DIR}/${arquivo}`], { stdio: "inherit", shell: true });
  if (r.status !== 0) {
    console.error(`\nFALHOU: ${arquivo}`);
    process.exit(1);
  }
}
console.log(`\n${arquivos.length} checagens passaram.`);
