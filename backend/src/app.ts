import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { health } from "./routes/health.js";

export function createApp() {
  const app = new Hono();

  app.use(secureHeaders());
  app.route("/api/health", health);

  app.notFound((c) => c.json({ error: "Not found" }, 404));
  app.onError((err, c) => {
    console.error(err);
    return c.json({ error: "Something went wrong" }, 500);
  });

  return app;
}
