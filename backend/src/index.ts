import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";

const env = loadEnv();

serve({ fetch: createApp().fetch, port: env.PORT }, (info) => {
  console.log(`Samesay backend on http://localhost:${String(info.port)}`);
});
