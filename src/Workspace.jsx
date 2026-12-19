import React,{useEffect,useRef,useState} from 'react'
import {api,Brand} from './shared'
import {categories,designs,lines} from '../rules'
import Art from './Art'
const money=n=>'₹'+n.toLocaleString('en-IN')
export default function Workspace({user,logout}){
  const [products,list]=useState([])
  const [cart,setCart]=useState({})
  const [modal,show]=useState(null)
  const [cat,choose]=useState('All')
  const [q,search]=useState('')
  const [busy,wait]=useState(true)
  const [error,fail]=useState('')
  const ref=useRef()
  useEffect(()=>{Promise.all([api('products'),api('cart')]).then(([p,c])=>{list(p);setCart(c)})
    .catch(e=>fail(e.message)).finally(()=>wait(false))},[])
  useEffect(()=>{if(modal)ref.current.showModal()},[modal])
  const rows=lines(products,cart)
  const visible=products.filter(p=>(cat==='All'||p.category===cat)&&
    [p.name,p.description,p.category,p.design].join(' ').toLowerCase().includes(q.toLowerCase().trim()))
  async function run(task){
    wait(true);fail('')
    try{await task()}catch(e){fail(e.message)}finally{wait(false)}
  }
  function change(id,qty){
    run(async()=>{
      await api('cart/'+id,qty?'PUT':'DELETE',{qty})
      setCart({...cart,[id]:qty})
      show({type:'cart'})
    })
  }
  function save(event,remove=false){
    event.preventDefault()
    if(remove&&!confirm('Remove this product from the store?'))return
    const id=modal.item._id
    const data=remove?{}:Object.fromEntries(new FormData(event.target))
    run(async()=>{
      const row=await api(id?'products/'+id:'products',remove?'DELETE':id?'PUT':'POST',remove?undefined:{...data,price:Number(data.price)})
      const rest=products.filter(p=>p._id!==id)
      list(remove?rest:[row,...rest]);choose('All');search('');show(null)
    })
  }
  const item=modal?.item
  const alert=error&&<p role="alert">{error}</p>
  const add=p=><button disabled={busy||cart[p._id]>=99} onClick={()=>change(p._id,(cart[p._id]||0)+1)}>{cart[p._id]>=99?'Limit reached':'Add to cart'}</button>
  return <><header><Brand/><div className="actions">
    {user.admin&&<button className="light" onClick={()=>show({type:'edit',item:{}})}>New product</button>}
    <button className="quiet" onClick={logout}>Sign out</button>
    <button onClick={()=>show({type:'cart'})}>Cart ({rows.reduce((n,r)=>n+r.qty,0)})</button></div></header>
    <main><div className="row mb-6"><h1>Everyday essentials</h1>
    <input type="search" aria-label="Search products" placeholder="Search the collection" value={q} onChange={e=>search(e.target.value)}/></div>
    <div className="flex flex-wrap gap-2 mb-8">{['All',...categories].map(c=><button key={c} className={cat===c?'':'light'} aria-pressed={cat===c} onClick={()=>choose(c)}>{c}</button>)}</div>
    {!modal&&alert}
    {!visible.length&&<p>{busy?'Loading…':'No products found.'}</p>}
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
    {visible.map(p=><article key={p._id}>
      <button className="product" onClick={()=>show({type:'detail',item:p})}><Art design={p.design}/>
      <span className="mt-4 flex justify-between gap-2 text-lg"><b className="break-all">{p.name}</b>{money(p.price)}</span></button>
      <div className="row mt-2"><small>{p.category}</small>
      {user.admin&&<button className="quiet" onClick={()=>show({type:'edit',item:p})}>Edit</button>}{add(p)}</div>
    </article>)}</section>
    {modal&&<dialog ref={ref} onCancel={e=>busy?e.preventDefault():show(null)}>
      <div className="row mb-3"><h2>{modal.type==='cart'?'Your cart':modal.type==='edit'?'Product editor':item.name}</h2>
      <button disabled={busy} className="light" onClick={()=>show(null)}>Close</button></div>
      {alert}
      {modal.type==='detail'&&<><Art design={item.design}/><p>{item.description}</p><div className="row"><b>{money(item.price)}</b>{add(item)}</div></>}
      {modal.type==='cart'&&<>
        {!rows.length&&<p>Your cart is empty.</p>}
        {rows.map(r=><section className="py-4 border-b border-stone-200" key={r._id}>
        <div className="row"><b>{r.name}</b>{money(r.amount)}</div>
        <div className="flex items-center gap-3 mt-2">
        <button disabled={busy||r.qty===1} className="light" aria-label="Decrease quantity" onClick={()=>change(r._id,r.qty-1)}>−</button>{r.qty}
        <button disabled={busy||r.qty===99} className="light" aria-label="Increase quantity" onClick={()=>change(r._id,r.qty+1)}>+</button>
        <button disabled={busy} className="quiet danger" onClick={()=>change(r._id,0)}>Remove</button></div></section>)}
        <div className="row my-6 font-bold">Subtotal <span>{money(rows.reduce((n,r)=>n+r.amount,0))}</span></div>
        <button disabled={busy} onClick={()=>show(null)}>Continue shopping</button></>}
      {modal.type==='edit'&&<form onSubmit={save}>
        <label>Name<input name="name" required maxLength="80" defaultValue={item.name}/></label>
        <label>Description<textarea name="description" required maxLength="700" defaultValue={item.description}/></label>
        <label>Price (₹)<input type="number" required min="1" max="1000000" name="price" defaultValue={item.price}/></label>
        <label>Category<select name="category" defaultValue={item.category}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Artwork<select name="design" defaultValue={item.design}>{designs.map(d=><option key={d}>{d}</option>)}</select></label>
        <button disabled={busy}>Save product</button>
        {item._id&&<button disabled={busy} type="button" className="quiet danger" onClick={e=>save(e,true)}>Remove product</button>}
      </form>}
    </dialog>}</main></>
}
