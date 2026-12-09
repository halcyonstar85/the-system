// Local, synthesized tactile clicks. No downloaded sounds, no audio on hover.
let context=null,noiseBuffer=null,last=-Infinity;
const installed=new WeakSet();
export function creatorCue(button){
 if(!button||button.disabled||button.getAttribute("aria-disabled")==="true")return null;
 if(button.classList.contains("ts-fingerprint"))return "scan";
 const d=button.dataset;
 if(d.extraAction==="confirm"||d.action==="next"||d.act==="next"||d.alloc==="next"||d.final==="create"||d.confirm==="yes")return "confirm";
 if(d.extraAction==="cancel"||d.extraAction==="browse"||["back","close","cancel"].includes(d.action)||["back","cancel"].includes(d.act)||["back","cancel"].includes(d.alloc)||d.final==="back"||d.final==="discard"||d.confirm==="no"||"attuneCancel" in d)return "back";
 return "select";
}
async function play(cue){
 try{
  if(!game.settings.get("the-system","creatorSounds"))return;
  const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;if(!Audio)return;
  if(!context||context.state==="closed"){context=new Audio();noiseBuffer=null;last=-Infinity;}
  if(context.state==="suspended")await context.resume();
  if(context.state!=="running")return;
  const now=context.currentTime;if(now-last<.025)return;last=now;
  if(!noiseBuffer){noiseBuffer=context.createBuffer(1,Math.ceil(context.sampleRate*.05),context.sampleRate);const samples=noiseBuffer.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;}
  const duration=cue==="confirm"?.085:.049,output=context.createGain();output.gain.value=.085;output.connect(context.destination);
  const noise=(at,hz,amp,life)=>{const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();source.buffer=noiseBuffer;filter.type="bandpass";filter.Q.value=1.25;filter.frequency.setValueAtTime(hz,at);filter.frequency.exponentialRampToValueAtTime(hz*.48,at+life);gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(amp,at+.003);gain.gain.exponentialRampToValueAtTime(.0001,at+life);source.connect(filter);filter.connect(gain);gain.connect(output);source.start(at);source.stop(at+life);};
  noise(now,cue==="back"?2700:1900,.66,.029);
  noise(now+.019,3500,.24,.022);
  const osc=context.createOscillator(),gain=context.createGain();osc.type="triangle";osc.frequency.setValueAtTime(cue==="confirm"?420:cue==="back"?230:310,now);osc.frequency.exponentialRampToValueAtTime(cue==="confirm"?610:125,now+duration);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.25,now+.004);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);osc.connect(gain);gain.connect(output);osc.start(now);osc.stop(now+duration);osc.onended=()=>output.disconnect();
 }catch{} // Audio never blocks character creation.
}
export function bindCreatorSounds(root){
 if(installed.has(root))return;installed.add(root);
 root.addEventListener("click",e=>{const button=e.target?.closest?.("button");if(!root.classList.contains("ts-creation-session")||!button)return;const cue=creatorCue(button);if(cue&&cue!=="scan")void play(cue);},true);
 // The fingerprint control uses hold-to-activate instead of a normal click.
 root.addEventListener("pointerdown",e=>{if(e.button===0&&root.classList.contains("ts-creation-session")&&creatorCue(e.target?.closest?.("button"))==="scan")void play("scan");},true);
 root.addEventListener("keydown",e=>{if(!e.repeat&&(e.key===" "||e.key==="Enter")&&root.classList.contains("ts-creation-session")&&creatorCue(e.target?.closest?.("button"))==="scan")void play("scan");},true);
}
