import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { monitor, probe, transition } from "./core.ts";
for (const [n, ok, count, event] of [
  [0, false, 1, ""],
  [1, false, 2, ""],
  [2, false, 3, "DOWN"],
  [3, false, 4, ""],
  [2, true, 0, ""],
  [4, true, 0, "UP"],
  [0, true, 0, ""],
] as const)
  test("streak " + n + " then " + ok, () =>
    assert.deepEqual(transition(n, ok), { count, event }),
  );
test("five accelerated HTTP outage drills", async (t) => {
  let code = 200;
  const server = createServer((req, res) => {
    if (req.url != "/slow") {
      res.writeHead(code);
      res.end();
    }
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + (server.address() as any).port;
  const events: string[] = [];
  const m = await monitor({ demo: url }, "memory://", async (s) => {
    events.push(s);
  });
  t.after(async () => {
    server.closeAllConnections();
    server.close();
    await m.db.close();
  });
  assert.equal((await probe(url + "/slow", 50)).status, 0);
  const first = m.tick();
  assert.equal(await m.tick(), false);
  await first;
  for (let i = 0; i < 5; i++) {
    for (code of [503, 503, 503, 503, 200]) await m.tick();
    assert.deepEqual(events.splice(0), ["demo • DOWN", "demo • UP"]);
  }
  const [r] = await m.report();
  assert.equal(r.checks.length, 26);
  assert.equal(r.incidents.length, 5);
  assert.ok(r.incidents.every((v: any) => v.resolved));
});
