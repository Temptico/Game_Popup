// Imports the export from migrate-export.cjs (at /tmp/kodra-import.b64) into this app's database.
// Rows that already exist (same id) are left as they are, so running it twice is harmless.
// Prints only row counts.
const { PrismaClient, Prisma } = require("@prisma/client");
const zlib = require("node:zlib");
const fs = require("node:fs");
const db = new PrismaClient();
const MODELS = { popup: "Popup", claim: "Claim", event: "Event", attributedOrder: "AttributedOrder" };
(async () => {
  const data = JSON.parse(zlib.gunzipSync(Buffer.from(fs.readFileSync("/tmp/kodra-import.b64", "utf8").trim(), "base64")).toString());
  const out = [];
  for (const [key, model] of Object.entries(MODELS)) {
    const fields = Prisma.dmmf.datamodel.models.find((m) => m.name === model).fields;
    const dates = fields.filter((f) => f.type === "DateTime").map((f) => f.name);
    const known = new Set(fields.filter((f) => f.kind === "scalar").map((f) => f.name));
    const rows = (data[key] || []).map((r) => {
      const row = {};
      for (const [k, v] of Object.entries(r)) if (known.has(k)) row[k] = dates.includes(k) && v ? new Date(v) : v;
      return row;
    });
    const existing = new Set((await db[key].findMany({ where: { id: { in: rows.map((r) => r.id) } }, select: { id: true } })).map((r) => r.id));
    const fresh = rows.filter((r) => !existing.has(r.id));
    for (let i = 0; i < fresh.length; i += 500) await db[key].createMany({ data: fresh.slice(i, i + 500) });
    out.push(`${key}: ${fresh.length} imported, ${rows.length - fresh.length} already there`);
  }
  fs.unlinkSync("/tmp/kodra-import.b64");
  console.log(out.join(" | "));
  await db.$disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
