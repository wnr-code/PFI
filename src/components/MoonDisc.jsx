import React, {useId} from 'react';
import {moonPhaseShape} from '../lib/moonPhaseVisual.js';

// An illuminated disc, not an image of lunar terrain or local orientation.
export function MoonDisc({moon, label, className=''}) {
 const id=useId().replace(/:/g,''), shape=moonPhaseShape(moon?.illumination,moon?.angle);
 return <svg className={`moon-disc ${className}`} viewBox="-55 -55 110 110" role="img" aria-label={label}>
  <defs>
   <radialGradient id={`dark${id}`} cx="35%" cy="30%"><stop stopColor="#53635e"/><stop offset="1" stopColor="#172a30"/></radialGradient>
   <radialGradient id={`lit${id}`} cx="34%" cy="28%"><stop stopColor="#f6f1d5"/><stop offset=".68" stopColor="#d9d3ad"/><stop offset="1" stopColor="#a3aa90"/></radialGradient>
   <clipPath id={`clip${id}`}><circle r="50"/></clipPath>
  </defs>
  <circle r="50" fill={`url(#dark${id})`} stroke="#91a99a" strokeWidth=".7"/>
  {shape && <g clipPath={`url(#clip${id})`} transform={shape.waxing ? undefined : 'scale(-1 1)'}>
   {shape.kind==='full' && <circle r="50" fill={`url(#lit${id})`}/>}
   {shape.kind==='partial' && <path data-testid="moon-illuminated-shape" d={shape.path} fill={`url(#lit${id})`}/>}
   {shape.kind!=='dark' && <g fill="#5b6a59" opacity=".14"><circle cx="-18" cy="-19" r="9"/><circle cx="19" cy="-14" r="6"/><circle cx="8" cy="19" r="12"/><circle cx="-23" cy="16" r="5"/><circle cx="27" cy="12" r="4"/></g>}
  </g>}
 </svg>;
}
