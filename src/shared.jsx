import React from 'react'
export async function api(path,method='GET',body){
  const response=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json','X-App':'ShopSphere'},body:JSON.stringify(body)})
  const data=await response.json()
  if(!response.ok){
    if(response.status===401 && path!=='login') window.dispatchEvent(new Event('expired'))
    throw Error(data.error)
  }
  return data
}
export function Brand(){return <strong className="brand"><i>◒</i> ShopSphere</strong>}
