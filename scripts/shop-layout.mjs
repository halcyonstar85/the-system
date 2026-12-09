// Percent-based bounds keep each storefront layout independent of viewport size.
export const SHOP_PANELS=Object.freeze({title:"Shop title",funds:"Funds",categories:"Categories",barter:"Barter",sell:"Sell items"});
export const DEFAULT_SHOP_LAYOUT=Object.freeze({title:{x:2,y:2,w:53,h:14},funds:{x:65,y:16,w:33,h:12},categories:{x:65,y:30,w:33,h:50},barter:{x:65,y:82,w:33,h:8},sell:{x:65,y:91,w:33,h:7}});
const minimum={title:[18,8],funds:[18,9],categories:[18,15],barter:[16,6],sell:[16,6]};
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const number=(v,f)=>v!==null&&v!==undefined&&Number.isFinite(Number(v))?Number(v):f;
const round=v=>Math.round(v*10)/10;
export function shopPanelBounds(key,value={}){
 const d=DEFAULT_SHOP_LAYOUT[key];if(!d)throw Error("Unknown shop panel");
 const [mw,mh]=minimum[key],w=clamp(number(value.w,d.w),mw,100),h=clamp(number(value.h,d.h),mh,100);
 return {x:round(clamp(number(value.x,d.x),0,100-w)),y:round(clamp(number(value.y,d.y),0,100-h)),w:round(w),h:round(h)};
}
export function shopLayout(raw={}){
 return Object.fromEntries(Object.keys(SHOP_PANELS).map(key=>[key,shopPanelBounds(key,raw?.[key])]));
}
export function dragShopPanel(key,initial,dx,dy,resize=false){
 const {x,y,w,h}=shopPanelBounds(key,initial),[mw,mh]=minimum[key];
 return resize?shopPanelBounds(key,{x,y,w:clamp(w+dx,mw,100-x),h:clamp(h+dy,mh,100-y)}):shopPanelBounds(key,{x:x+dx,y:y+dy,w,h});
}
