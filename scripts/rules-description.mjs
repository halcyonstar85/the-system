const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const smallWords=new Set(["a","an","and","as","at","by","for","from","in","of","on","or","the","to","with"]);
export function titleSpellNames(s){return String(s??"").replace(/(^|[,;]\s*)([^,;]+)/g,(_,sep,name)=>sep+name.replace(/\b[A-Za-z][A-Za-z’'-]*/g,(word,offset)=>offset>0&&smallWords.has(word.toLowerCase())?word.toLowerCase():word.charAt(0).toUpperCase()+word.slice(1)));}
const humanName=s=>String(s??"").replace(/[-_]/g," ").replace(/([a-z])([A-Z])/g,"$1 $2").trim();
export function cleanFoundryReferences(text){
 return String(text??"")
 .replace(/&(?:Reference|Condition|Status|Rule|Skill|Ability)\[([^\]]*)\](?:\{([^{}]*)\})?/gi,(_,ref,label)=>label||humanName(ref))
 .replace(/@UUID\[([^\]]*)\]\{([^{}]*)\}/gi,(_,id,label)=>/spell/i.test(id)?titleSpellNames(label):label)
 .replace(/@(?:item|system|actor|classes|spell|spellcasting|casting|target|source|flags|resources|level|scales)(?:\.[\w-]+)*/gi,ref=>{
  const parts=ref.slice(1).split("."),last=parts.at(-1);
  if(/(?:^|\.)mod$/.test(ref))return "ability modifier";
  if(last==="level"||last==="levels"||parts[0]==="level")return parts[0]==="classes"?(humanName(parts[1])+" level"):"level";
  if(last==="dc")return "save DC";
  if(last==="prof")return "proficiency bonus";
  return humanName(parts.slice(1).join(" "))||humanName(parts[0]);
 })
 .replace(/\[\[\s*\/lookup\s+([^\]]+)\]\](?:\{([^{}]*)\})?/gi,(_,ref,label)=>label||humanName(ref))
 .replace(/\b(?:ceil|floor|round)\(\s*([^()]+?)\s*\)/gi,(_,expr)=>"("+expr+")")
 .replace(/\s*\+\s*(?=(?:ability|proficiency|Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) modifier)/g," + ");
}
const permitted=new Set(["p","h1","h2","h3","h4","h5","h6","ul","ol","li","table","thead","tbody","tfoot","tr","th","td","strong","b","em","i","u","blockquote","br","hr","div","span","dl","dt","dd","caption","sup","sub"]);
const omit=new Set(["script","style","iframe","object","embed","svg","math","img","video","audio","input","button","template","noscript"]);
export function formatRulesHTML(raw,readable){
 if(!raw)return "";
 const parsed=new DOMParser().parseFromString(String(raw),"text/html");
 parsed.querySelectorAll(".secret,[data-visibility='gm'],[data-visibility='owner']").forEach(n=>n.remove());
 // Preserve actual table structure. Capitalize spell names only in the spell-name column.
 const spellCells=new WeakSet();
 for(const table of parsed.querySelectorAll("table")){
  const rows=[...table.rows],header=rows.find(r=>[...r.cells].some(c=>/^spells?(?: known| list)?$/i.test(c.textContent.trim())));
  if(!header)continue;const col=[...header.cells].findIndex(c=>/^spells?(?: known| list)?$/i.test(c.textContent.trim()));
  for(const row of rows.slice(rows.indexOf(header)+1))if(row.cells[col])spellCells.add(row.cells[col]);
 }
 function walk(node,spell=false){
  if(node.nodeType===3){let s=readable(cleanFoundryReferences(node.nodeValue));return esc(spell?titleSpellNames(s):s);}
  if(node.nodeType!==1)return "";
  const tag=node.tagName.toLowerCase();if(omit.has(tag))return "";
  const inside=spell||spellCells.has(node);
  const content=[...node.childNodes].map(n=>walk(n,inside)).join("");
  if(!permitted.has(tag))return content;
  if(tag==="br"||tag==="hr")return "<"+tag+">";
  const safeTag=/^h[1-6]$/.test(tag)?"h4":tag;
  const attrs=["td","th"].includes(tag)?["colspan","rowspan"].map(k=>{const n=Number(node.getAttribute(k));return Number.isInteger(n)&&n>1&&n<=20?' '+k+'="'+n+'"':"";}).join(""):"";
  return "<"+safeTag+attrs+">"+content+"</"+safeTag+">";
 }
 return [...parsed.body.childNodes].map(n=>walk(n)).join("");
}
