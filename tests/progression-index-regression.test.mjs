import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const src=await readFile(new URL("../scripts/progression-packs.mjs",import.meta.url),"utf8");
assert.match(src,/getIndex\(\{fields:\["type","system.classIdentifier"\]\}\)/);
assert.doesNotMatch(src,/getIndex\([^\n]*system\.source\.rules/);
assert.match(src,/if\(!c\.readablePacks\|\|\(!c\.features\.size&&!c\.subclasses\.size\)\)/);
assert.ok(src.indexOf("No usable 2014 progression sources were read")<src.indexOf("await writePack(pack,rows[i])"));
