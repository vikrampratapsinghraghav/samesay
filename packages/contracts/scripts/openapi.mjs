// Writes docs/api/openapi.json from the built contracts (run through `pnpm openapi`).
import { writeFileSync } from "node:fs";
import { buildOpenApi } from "../dist/openapi.js";

const target = new URL("../../../docs/api/openapi.json", import.meta.url);
writeFileSync(target, `${JSON.stringify(buildOpenApi(), null, 2)}\n`);
console.log(`wrote ${target.pathname}`);
