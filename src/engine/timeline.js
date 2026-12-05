// RNCWEB
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const smooth=t=>t*t*(3-2*t);
export function estado(pos,values){const p=clamp(pos,0,values.length-1),i=Math.floor(p);return values[i]+(values[Math.min(i+1,values.length-1)]-values[i])*smooth(p-i)}
export function progresso(y,offsets){let i=0;while(i<offsets.length-1&&y>=offsets[i+1])i++;return i+clamp((y-offsets[i])/Math.max(1,(offsets[i+1]??offsets[i]+1)-offsets[i]))}
export const abertura=p=>estado(p,[0,1,1,0,0]);
