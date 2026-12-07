// 2014 condition summaries; avoid 2024 reference pages in the native configuration.
export const CONDITION_RULES={
 blinded:"Cannot see; automatically fails checks that require sight. Attacks against the creature have advantage, and its attacks have disadvantage.",
 charmed:"Cannot attack the charmer or target them with harmful abilities or magic. The charmer has advantage on social ability checks involving the creature.",
 deafened:"Cannot hear and automatically fails ability checks that require hearing.",
 frightened:"Disadvantage on ability checks and attack rolls while the source of fear is in sight. Cannot willingly move closer to that source.",
 grappled:"Speed becomes 0 and cannot benefit from speed bonuses. Ends if the grappler is incapacitated or the creature is moved beyond the grappler’s reach.",
 incapacitated:"Cannot take actions or reactions (and therefore cannot take bonus actions).",
 invisible:"Cannot be seen without magic or special senses. Counts as heavily obscured for hiding; noise or tracks can reveal its location. Its attacks have advantage, and attacks against it have disadvantage.",
 paralyzed:"Incapacitated; cannot move or speak. Automatically fails Strength and Dexterity saves. Attacks against it have advantage; a hit from within 5 feet is a critical hit.",
 petrified:"Transformed into a solid inanimate substance, including nonmagical worn or carried objects. Weight increases tenfold and aging stops. Incapacitated, unable to move or speak, unaware of surroundings. Automatically fails Strength and Dexterity saves. Attacks against it have advantage. Resistance to all damage; immune to poison and disease, with existing poison and disease suspended.",
 poisoned:"Disadvantage on attack rolls and ability checks.",
 prone:"Can only crawl unless it stands up. Its attacks have disadvantage. Attacks against it have advantage within 5 feet and disadvantage from farther away.",
 restrained:"Speed becomes 0 and cannot benefit from speed bonuses. Its attacks and Dexterity saves have disadvantage. Attacks against it have advantage.",
 stunned:"Incapacitated; cannot move and can speak only falteringly. Automatically fails Strength and Dexterity saves. Attacks against it have advantage.",
 unconscious:"Incapacitated; cannot move or speak and is unaware of surroundings. Drops held objects and falls prone. Automatically fails Strength and Dexterity saves. Attacks against it have advantage; hits from within 5 feet are critical hits.",
 dodging:"Until the start of its next turn, attacks from visible attackers have disadvantage and Dexterity saving throws have advantage. Ends if incapacitated or speed becomes 0.",
 dead:"The creature is dead.",
 exhaustion:"Exhaustion effects are cumulative. Level 1: disadvantage on ability checks. Level 2: speed halved. Level 3: disadvantage on attacks and saves. Level 4: maximum HP halved. Level 5: speed 0. Level 6: death."
};
export function conditionRule(id){return CONDITION_RULES[String(id??"").toLowerCase()]??"";}
