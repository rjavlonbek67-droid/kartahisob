import { spawn } from "node:child_process";
import "dotenv/config";

function run(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      shell: true,
      env: process.env,
    });
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

if (process.env.DATABASE_URL) {
  const migrateCode = await run("npx", ["prisma", "migrate", "deploy"]);
  if (migrateCode !== 0) {
    process.exit(migrateCode);
  }
} else {
  console.warn(
    "DATABASE_URL is missing. Starting KartaHisob in localStorage fallback mode.",
  );
}

const startCode = await run("npx", ["next", "start"]);
process.exit(startCode);
