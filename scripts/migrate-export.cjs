// Exports one instance's store data (popups, claims, events, orders) as gzip+base64 to a file.
// Run inside the source app container; prints only row counts.
const { PrismaClient } = require("@prisma/client");
const zlib = require("node:zlib");
const fs = require("node:fs");
const db = new PrismaClient();
(async () => {
  const data = {
    popup: await db.popup.findMany(),
    claim: await db.claim.findMany(),
    event: await db.event.findMany(),
    attributedOrder: await db.attributedOrder.findMany(),
  };
  fs.writeFileSync("/tmp/kodra-export.b64", zlib.gzipSync(JSON.stringify(data)).toString("base64"));
  console.log("exported", Object.entries(data).map(([k, v]) => `${k}=${v.length}`).join(" "));
  await db.$disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
