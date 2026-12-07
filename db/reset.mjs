import { rmSync, existsSync } from "node:fs";
import path from "node:path";

const target = process.env.DATABASE_PATH
  ? path.resolve(process.cwd(), process.env.DATABASE_PATH)
  : path.join(process.cwd(), "db", "portfolio.db");

for (const suffix of ["", "-wal", "-shm", "-journal"]) {
  const file = `${target}${suffix}`;
  if (existsSync(file)) {
    rmSync(file);
    console.log(`removed ${path.relative(process.cwd(), file)}`);
  }
}

console.log("Database reset. The next request will rebuild and seed it.");
