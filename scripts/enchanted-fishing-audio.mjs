import {enchantedStyle} from "./enchanted-fishing-style.mjs";
// Separate spell sounds from physical fishing Foley. Each cue is dispatched
// once by the existing synchronized fishing lifecycle.
const phases={cast:"cast",bite:"bite",reel:"focus",splash:"success",miss:"fade",empty:"fade"};
export function enchantedFishingCue(style,action){
 return Object.hasOwn(phases,action)?"enchanted-fishing-"+enchantedStyle(style)+"-"+phases[action]:null;
}
// Original procedural spell audio. The injected tone and noise helpers use
// Web Audio envelopes; there are no recordings, downloads or looping sounds.
export function playEnchantedFishingCue(kind,now,tone,noise){
 const m=/^enchanted-fishing-(sorcerer|bard|warlock)-(cast|bite|focus|success|fade)$/.exec(kind);
 if(!m)return 0;
 const [,style,phase]=m;
 const t=(offset,duration,hz,amp,wave="sine",end=hz)=>tone(now+offset,duration,hz,amp,wave,end);
 const n=(offset,duration,hz,q,amp,filter="bandpass",end=hz)=>noise(now+offset,duration,hz,q,amp,filter,end);
 const chord=(notes,offset,spacing,length,amp,wave="sine")=>notes.forEach((hz,i)=>t(offset+i*spacing,length,hz,amp,wave));
 if(style==="sorcerer"){
  if(phase==="cast"){
   n(0,.72,850,.9,.16,"bandpass",3200);
   t(0,.76,196,.13,"sine",440);t(.05,.67,294,.08,"sine",660);
   chord([440,587.33,739.99,880,1174.66],.12,.09,.48,.105);
   t(.45,.48,1760,.045,"sine",2093);
  }else if(phase==="bite"){
   chord([659.25,987.77,1318.51],0,.09,.40,.13);
   n(0,.32,1900,1,.09,"bandpass",2900);
  }else if(phase==="focus"){
   t(0,.35,440,.105,"sine",659.25);t(.07,.31,880,.075,"sine",1174.66);
   n(0,.28,1100,.9,.065,"bandpass",2300);
  }else if(phase==="success"){
   n(0,.65,1000,.7,.17,"bandpass",4200);
   chord([392,587.33,783.99,987.77,1174.66,1567.98],0,.09,.65,.14);
   chord([523.25,659.25,783.99,1046.5],.48,.025,.76,.085);
   t(.52,.84,2093,.055,"sine",2349.32);
  }else{
   t(0,.58,880,.075,"sine",330);t(.04,.65,587.33,.08,"sine",196);
   n(0,.62,2200,.8,.085,"bandpass",380);
  }
 }else if(style==="bard"){
  // Small original plucked-note gestures, not sampled songs.
  const pluck=(o,hz,amp=.15,len=.38)=>{t(o,len,hz,amp,"triangle");t(o,.12,hz*2,amp*.26);t(o,.08,hz*3,amp*.09);};
  if(phase==="cast"){
   [293.66,440,587.33,659.25,880].forEach((hz,i)=>pluck(i*.12,hz));
   chord([293.66,369.99,440],.44,.04,.52,.055);
  }else if(phase==="bite"){
   pluck(0,587.33,.18);pluck(.16,880,.15);pluck(.29,1174.66,.09);
  }else if(phase==="focus"){
   pluck(0,440,.13,.28);pluck(.085,659.25,.12,.28);pluck(.17,880,.08,.24);
  }else if(phase==="success"){
   [392,493.88,587.33,783.99,880,987.77].forEach((hz,i)=>pluck(i*.095,hz,.16,.44));
   [392,493.88,587.33,783.99].forEach((hz,i)=>pluck(.55+i*.028,hz,.13,.72));
   t(.65,.65,1174.66,.055);
  }else{
   [587.33,440,293.66].forEach((hz,i)=>pluck(i*.15,hz,.12-i*.025,.4));
  }
 }else{
  if(phase==="cast"){
   n(0,.86,390,1.1,.23,"bandpass",1200);
   t(0,.82,61.74,.20,"triangle",92.5);t(.04,.80,65.41,.105,"sine",98);
   t(.16,.58,185,.105,"sawtooth",123.47);t(.38,.49,277.18,.07,"triangle",185);
  }else if(phase==="bite"){
   t(0,.38,82.41,.19,"triangle",110);t(.09,.44,164.81,.09,"sine",130.81);
   n(0,.45,560,1,.14,"bandpass",210);
  }else if(phase==="focus"){
   t(0,.36,92.5,.14,"triangle",138.59);t(.07,.32,185,.075,"sine",246.94);
   n(0,.34,400,1.2,.10,"bandpass",950);
  }else if(phase==="success"){
   n(0,.7,520,.8,.25,"lowpass",170);
   t(0,.92,55,.23,"triangle",82.41);t(0,.7,110,.11,"triangle",164.81);
   chord([82.41,123.47,164.81,207.65,246.94],.14,.085,.75,.10,"triangle");
   t(.47,.85,329.63,.08,"sine",246.94);t(.5,.72,61.74,.16,"sine",41.2);
  }else{
   n(0,.72,900,.9,.17,"bandpass",120);t(0,.66,164.81,.12,"triangle",55);
   t(.09,.58,82.41,.10,"sine",41.2);
  }
 }
 return phase==="success"?1550:phase==="cast"?1150:850;
}
