import React,{useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import Workspace from './Workspace'
import './style.css'

import {Brand,api} from './shared'
function App(){
  const [user,setUser]=useState(undefined)
  const [signup,toggle]=useState(false)
  const [error,fail]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    api('me').then(setUser).catch(e=>fail(e.message))
    const reset=()=>setUser(null)
    window.addEventListener('expired',reset)
    return ()=>window.removeEventListener('expired',reset)
  },[])
  async function submit(e){
    e.preventDefault()
    setBusy(true)
    fail('')
    try{setUser(await api(signup?'register':'login','POST',Object.fromEntries(new FormData(e.target))))}
    catch(err){fail(err.message)}finally{setBusy(false)}
  }
  if(user===undefined) return <main>{error||'Loading…'}</main>
  if(user) return <Workspace user={user} logout={async()=>{
    try{await api('logout','POST');toggle(false);setUser(null)}catch(e){alert(e.message)}
  }}/>
  return <main className="welcome"><section><Brand/><h1>Useful objects,<br/>thoughtfully chosen.</h1><p>Sign in to browse the collection and save your cart.</p></section>
  <form className="panel" onSubmit={submit}><h2>{signup?'Create your account':'Welcome back'}</h2>
  {signup&&<label>Name<input required name="name" maxLength="60"/></label>}
  <label>Email<input required type="email" name="email" maxLength="150"/></label>
  <label>Password<input required type="password" name="password" minLength="8" maxLength="128" placeholder="At least 8 characters"/></label>
  {error&&<p role="alert">{error}</p>}
  <button disabled={busy}>{signup?'Create account':'Sign in'}</button>
  <button type="button" className="quiet" onClick={()=>{toggle(!signup);fail('')}}>{signup?'Already registered? Sign in':'New here? Create an account'}</button></form></main>
}
createRoot(document.getElementById('root')).render(<App/>)
