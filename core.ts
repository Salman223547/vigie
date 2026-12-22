import { PGlite } from "@electric-sql/pglite";
export function transition(previous: number, ok: boolean) {
  const count = ok ? 0 : previous + 1;
  return {
    count,
    event: count === 3 ? "DOWN" : ok && previous >= 3 ? "UP" : "",
  };
}
export async function probe(url: string, timeout = 10000) {
  const start = performance.now();
  let status = 0;
  try {
    const r = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(timeout),
    });
    status = r.status;
    await r.body?.cancel();
  } catch {
    status = 0;
  }
  return {
    status,
    ms: Math.round(performance.now() - start),
    ok: status >= 200 && status < 300,
  };
}
export async function monitor(
  targets: Record<string, string>,
  path = "memory://",
  notify = async (text: string) => {
    console.log(text);
  },
) {
  const db = new PGlite(path);
  await db.exec(`create table if not exists checks(id serial primary key,name text,at_time timestamptz default now(),ok boolean,status int,ms int,streak int);
 create index if not exists recent on checks(name,id desc);
 create table if not exists incidents(id serial primary key,name text,opened timestamptz default now(),resolved timestamptz);`);
  let busy = false;
  async function tick() {
    if (busy) return false;
    busy = true;
    try {
      for (const [name, url] of Object.entries(targets)) {
        const { status, ms, ok } = await probe(url);
        const prev = await db.query<{ streak: number }>(
          "select streak from checks where name=$1 order by id desc limit 1",
          [name],
        );
        const { count, event } = transition(prev.rows[0]?.streak || 0, ok);
        await db.transaction(async (tx) => {
          await tx.query(
            "insert into checks(name,ok,status,ms,streak) values($1,$2,$3,$4,$5)",
            [name, ok, status, ms, count],
          );
          if (event === "DOWN")
            await tx.query("insert into incidents(name) values($1)", [name]);
          if (event === "UP")
            await tx.query(
              "update incidents set resolved=now() where name=$1 and resolved is null",
              [name],
            );
        });
        if (event)
          await notify(name + " • " + event).catch(() =>
            console.error("Alert failed"),
          );
      }
      return true;
    } finally {
      busy = false;
    }
  }
  async function report() {
    return Promise.all(
      Object.keys(targets).map(async (name) => ({
        name,
        checks: (
          await db.query(
            "select * from checks where name=$1 order by id desc limit 60",
            [name],
          )
        ).rows,
        incidents: (
          await db.query(
            "select * from incidents where name=$1 order by id desc limit 8",
            [name],
          )
        ).rows,
      })),
    );
  }
  return { tick, report, db };
}
