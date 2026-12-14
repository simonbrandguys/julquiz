// Krypterar mediafiler till mappen media/ så att bara värden kan öppna dem.
// Användning:  node tools/kryptera.mjs "<lösenord>" fil1 [fil2 ...]
// Kör igen med samma lösenord för att lägga till eller byta ut filer.
// Med --delad före filnamnen får filerna en egen nyckel som värden skickar till spelarnas mobiler under spelet
// (för bilder som ska visas på mobilerna, t.ex. "hitta katten"). Övriga filer kan bara värden öppna.
import { pbkdf2Sync, randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { basename, extname, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const [password, ...rest] = process.argv.slice(2);
const shared = rest.includes("--delad"), files = rest.filter((f) => f !== "--delad");
if (!password || !files.length) { console.error('Användning: node tools/kryptera.mjs "<lösenord>" fil1 [fil2 ...]'); process.exit(1); }
const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "media");
mkdirSync(dir, { recursive: true });
const manPath = join(dir, "manifest.json");
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav" };
const seal = (key, buf) => { const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key, iv); return Buffer.concat([iv, c.update(buf), c.final(), c.getAuthTag()]); };
const open = (key, buf) => { const d = createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12)); d.setAuthTag(buf.subarray(buf.length - 16)); return Buffer.concat([d.update(buf.subarray(12, buf.length - 16)), d.final()]); };

let man = existsSync(manPath) ? JSON.parse(readFileSync(manPath, "utf8")) : { v: 1, iter: 600000, salt: randomBytes(16).toString("base64") };
const key = pbkdf2Sync(password.normalize("NFKC"), Buffer.from(man.salt, "base64"), man.iter, 32, "sha256");
let index = {};
if (man.index) { try { index = JSON.parse(open(key, Buffer.from(man.index, "base64")).toString("utf8")); } catch (e) { console.error("Fel lösenord för det befintliga valvet."); process.exit(1); } }
for (const f of files) {
  const name = basename(f).toLowerCase(), mime = MIME[extname(name)] || "application/octet-stream";
  const id = (index[name] && index[name].f) || randomBytes(8).toString("hex") + ".bin";
  const own = shared ? randomBytes(32) : null;
  writeFileSync(join(dir, id), seal(own || key, readFileSync(f)));
  index[name] = own ? { f: id, mime, k: own.toString("base64") } : { f: id, mime };
  console.log("krypterad:", name, "->", "media/" + id);
}
man.index = seal(key, Buffer.from(JSON.stringify(index), "utf8")).toString("base64");
writeFileSync(manPath, JSON.stringify(man));
console.log("valvet innehåller nu", Object.keys(index).length, "filer");
