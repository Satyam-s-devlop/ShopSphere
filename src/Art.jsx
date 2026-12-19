import React from 'react'

const art={
  Headphones:['#c2cde6',<><path d="M65 111V91a65 65 0 0 1 130 0v20" fill="none" strokeWidth="15"/>{[52,170].map(x=><rect key={x} x={x} y="88" width="38" height="69" rx="17"/>)}</>],
  Lamp:['#ffddad',<><path d="M130 76v77m-37 0h74" strokeWidth="11"/><path d="M66 94a64 64 0 0 1 128 0Z" fill="#ed6a38"/><path d="M161 96v23"/></>],
  Bottle:['#bbd9cd',<><rect x="111" y="21" width="38" height="33" rx="6"/><path d="M110 45h40q0 10 13 20v87q0 10-10 10h-46q-10 0-10-10V65q13-10 13-20Z" fill="#437463"/><path d="M109 76v63" stroke="#b3ded0"/></>],
  Clock:['#e7c2bb',<><circle cx="130" cy="92" r="68"/><circle cx="130" cy="92" r="61" fill="#fff4dc"/><path d="M103 74l27 18 28-34" fill="none" strokeWidth="6"/><path d="M130 92v47" stroke="#e55731"/></>],
  Bag:['#d5d1ad',<><rect x="43" y="66" width="174" height="91" rx="24" fill="#bc794c"/><path d="M99 151V61a31 31 0 0 1 62 0v90" fill="none" strokeWidth="10"/></>],
  Speaker:['#cfc3de',<><rect x="78" y="22" width="104" height="144" rx="17"/>{[60,125].map(y=><g key={y}><circle cx="130" cy={y} r="30" fill="#545858"/><circle cx="130" cy={y} r="17"/></g>)}</>]
}
export default function Art({design}){
  const [color,shape]=art[design]
  return <svg aria-hidden="true" viewBox="0 0 260 190" className="w-full rounded-2xl" style={{background:color}}>
    <ellipse cx="130" cy="164" rx="77" ry="7" fill="#1112"/>
    <g stroke="#242927" fill="#242927" strokeWidth="3" strokeLinecap="round">{shape}</g></svg>
}
