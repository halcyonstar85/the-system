import {BACKGROUND_TRAINING,backgroundTrainingText} from "./background-training.mjs";
// Tower Saga campaign backgrounds. Each entry has an independent occupational feature.
const records=[
  [
    "Fresh Start",
    "Unwritten Potential",
    "You voluntarily relinquished the autobiographical memories of your former life through S.I.D.E. Memory Erasure. Your essential knowledge and cognitive abilities remain intact, but your previous identity is no longer known to you.",
    "Choose one additional feat from Actor, Dungeon Delver, Keen Mind, Linguist, Observant or Skilled. This replaces one tool or language proficiency and grants no additional occupational perk.",
    "fingerprint"
  ],
  [
    "Mining Corps Worker",
    "Extraction Specialist",
    "You have worked alongside the crews that recover crystallized magic from cleared portals.",
    "You know extraction procedures, excavation techniques and common mining hazards. Mining Corps contacts can help you obtain practical advice and information about extraction operations.",
    "pickaxe"
  ],
  [
    "Royal Scout",
    "Reconnaissance Training",
    "You served among the scouts who investigate portal destinations before diver expeditions.",
    "You understand reconnaissance procedures, military signals and scouting reports. Former colleagues may share information or help you interpret field observations when permitted.",
    "spyglass"
  ],
  [
    "Tower Guard",
    "Watchman's Authority",
    "You served among the guards responsible for protecting Lavstead and its tower.",
    "You know watch procedures, security protocols and the organization of the guard. Former colleagues may offer assistance or information within their authority.",
    "shield"
  ],
  [
    "Guild Retainer",
    "Guild Connections",
    "You worked in the support network of a portal-diver guild.",
    "You know how guilds organize supplies, records and expeditions. Your contacts among guild staff may arrange introductions or provide ordinary institutional assistance.",
    "banner"
  ],
  [
    "Acolyte",
    "Shelter of the Light",
    "You were raised within or served a religious community devoted to the Shining One.",
    "You can seek ordinary shelter, religious services and assistance from sympathetic members of the Church of Light, subject to your standing with the Church.",
    "angel"
  ],
  [
    "Artisan",
    "Trade Connections",
    "You learned a craft through apprenticeship or work in a workshop.",
    "You can locate suitable craftsmen, suppliers and workshops. Fellow artisans may offer advice, introductions or access to ordinary facilities.",
    "hammer"
  ],
  [
    "Merchant",
    "Eye for Value",
    "You grew up around commerce or worked in the trade of goods.",
    "You know how to find buyers, identify established trade routes and inquire about local market conditions. Merchant contacts may help arrange introductions.",
    "coins"
  ],
  [
    "Noble",
    "Privilege of Birth",
    "You were raised among the aristocratic families of Orenthis.",
    "Your upbringing provides familiarity with formal etiquette and aristocratic society. Your family standing may secure introductions or requests for audiences.",
    "crown"
  ],
  [
    "Scholar",
    "Academic Resources",
    "You devoted part of your upbringing to learning, research or study.",
    "You know where to seek records, libraries and knowledgeable researchers. Academic contacts may help you locate information or gain permission to consult archives.",
    "book"
  ],
  [
    "Criminal",
    "Underground Connections",
    "You lived among people who operated outside the law.",
    "You know how to seek fences, illicit markets and criminal contacts. These connections may provide information or introductions, although their help is not guaranteed.",
    "hood"
  ],
  [
    "Street Urchin",
    "Unseen Routes",
    "You grew up navigating the streets and overlooked corners of a settlement.",
    "You know how to investigate shortcuts, informal gathering places and neglected areas of towns and cities. Street contacts may help you find local information.",
    "footsteps"
  ],
  [
    "Farmer",
    "Rural Hospitality",
    "You grew up working the land or tending livestock.",
    "You understand common crops, livestock and rural routines. Agricultural communities may offer practical advice or modest hospitality when approached respectfully.",
    "wheat"
  ],
  [
    "Entertainer",
    "Familiar Face",
    "You learned to perform for audiences or grew up among traveling performers.",
    "You can seek opportunities to perform in exchange for meals, lodging or ordinary information. You understand how to approach local entertainers and venues.",
    "music"
  ],
  [
    "Laborer",
    "Working-Class Solidarity",
    "You earned your living through manual work or grew up in a working household.",
    "You know how to find informal work and approach ordinary workers. Fellow laborers may share local knowledge or help you contact relevant tradespeople.",
    "anvil"
  ],
  [
    "Extraplanar Immigrant",
    "Otherworldly Knowledge",
    "You came to Orenthis from another universe, or grew up with direct knowledge of your family's world of origin.",
    "You retain knowledge of the customs, history and everyday life of your world of origin. That knowledge may help you recognize familiar practices or objects.",
    "portal"
  ],
  [
    "Ordinary Upbringing",
    "Community Ties",
    "You spent your early years among an ordinary household and local community.",
    "Your family, neighbors and childhood acquaintances form a network from which you may seek ordinary hospitality, introductions and local information.",
    "house"
  ],
  [
    "Orphan",
    "Self-Reliance",
    "You grew up without the reliable support of your parents.",
    "You know how to locate charitable institutions, shelters and places to seek basic necessities. People familiar with those networks may offer guidance.",
    "heart"
  ],
  [
    "Apprentice",
    "Mentor's Guidance",
    "You began learning a trade under the guidance of a mentor before your attunement manifested.",
    "Your mentor or their associates may provide advice, introductions and access to ordinary facilities related to your apprenticeship.",
    "hammer"
  ],
  [
    "Wanderer",
    "Roadwise",
    "You spent much of your early life traveling between settlements.",
    "You know how to seek reliable routes, local guides and roadside accommodations. Travelers may share practical information about the roads ahead.",
    "compass"
  ],
  [
    "Student",
    "Fellow Pupils",
    "You received a formal education or studied alongside other pupils.",
    "Former classmates and educators may offer advice, introductions and access to ordinary educational resources.",
    "book"
  ]
];
export const towerBackgrounds=records.map(([name,feature,description,benefit,icon])=>({
 name,feature,description,benefit,img:"modules/the-system/assets/backgrounds/"+name.toLowerCase().replace(/[^a-z0-9]+/g,"-")+".svg",id:name.toLowerCase().replace(/[^a-z0-9]+/g,"-"),training:BACKGROUND_TRAINING[name.toLowerCase().replace(/[^a-z0-9]+/g,"-")]
}));
export function backgroundData(entry){
 return {name:entry.name,type:"background",img:entry.img,system:{identifier:entry.id,source:{rules:"2014",custom:"The Tower Saga"},description:{value:"<p>"+entry.description+"</p><h3>"+entry.feature+"</h3><p>"+entry.benefit+"</p><h3>Occupational Training</h3><p>"+backgroundTrainingText(entry.id)+"</p>"},advancement:{}},flags:{"the-system":{backgroundId:entry.id}}};
}
export function backgroundFeature(entry){
 return {name:entry.feature,type:"feat",img:entry.img,system:{description:{value:"<p>"+entry.benefit+"</p><h3>Occupational Training</h3><p>"+backgroundTrainingText(entry.id)+"</p>"},source:{rules:"2014",custom:"The Tower Saga"},type:{value:"background",subtype:""},identifier:entry.id+"-feature"},flags:{"the-system":{backgroundId:entry.id}}};
}
