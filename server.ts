import Fastify from "fastify";
import { readFileSync } from "node:fs";
import { monitor } from "./core.ts";
const targets = JSON.parse(
  process.env.TARGETS || readFileSync("targets.json", "utf8"),
);
const app = Fastify();
const m = await monitor(targets, "./data", async (content) => {
  const hook = process.env.DISCORD_WEBHOOK;
  if (!hook) return console.log(content);
  const r = await fetch(hook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw Error("Discord");
});
app.get("/status", () => m.report());
app.get("/", (_, res) =>
  res.type("text/html").send(readFileSync("index.html", "utf8")),
);
await app.listen({ port: 3001, host: process.env.HOST || "127.0.0.1" });
const run = () => m.tick().catch(console.error);
setInterval(run, 60000);
await run();
