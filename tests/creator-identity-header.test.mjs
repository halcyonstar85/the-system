import test from "node:test";
import assert from "node:assert/strict";
import {identityHeader} from "../scripts/creator-registry.mjs";
test("identity header keeps name editable only on identity page",()=>{const s={name:"<Ada>",race:{name:"Elf"},class:{name:"Wizard"},background:{name:"Student"}};const edit=identityHeader(s,{editable:true}),read=identityHeader(s);assert.match(edit,/id="ts-name"/);assert.match(edit,/&lt;Ada&gt;/);assert.doesNotMatch(read,/<input/);for(const v of ["Elf","Wizard","Student","&lt;Ada&gt;"])assert.ok(read.includes(v));});
