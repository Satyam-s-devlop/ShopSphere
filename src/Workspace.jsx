import React,{useEffect,useRef,useState} from 'react'
import {api,Brand} from './shared'
import {categories,designs,lines} from '../rules'
import Art from './Art'
import Receipt,{money} from './Receipt'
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
  const unavailable=Object.keys(cart).filter(id=>cart[id]&&!products.some(p=>p._id===id))
  function history(){
    run(async()=>show({type:'history',orders:await api('orders')}))
  }
  function refresh(){
    run(async()=>{
      const [p,c]=await Promise.all([api('products'),api('cart')])
      list(p);setCart(c);show({type:'cart'})
    })
  }
  function checkout(){
    run(async()=>show({type:'review',quote:await api('checkout')}))
  }
  function place(){
    run(async()=>{
      const order=await api('orders','POST',{key:modal.quote.key})
      setCart(await api('cart').catch(()=>({})))
      show({type:'confirmed',order})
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
  return <><div className="demo">Local portfolio demo · No payment or shipment</div><header><Brand/><div className="actions">
    {user.admin&&<button className="light" onClick={()=>show({type:'edit',item:{}})}>New product</button>}
    <button disabled={busy} className="light" onClick={history}>My orders</button>
    <button disabled={busy} className="quiet" onClick={logout}>Sign out</button>
    <button disabled={busy} onClick={()=>show({type:'cart'})}>Cart ({Object.values(cart).reduce((n,q)=>n+q,0)})</button></div></header>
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
      <div className="row mb-3"><h2>{({cart:'Your cart',edit:'Product editor',review:'Review demo order',confirmed:'Demo order confirmed',history:'My orders'})[modal.type]||item?.name}</h2>
      <button disabled={busy} className="light" onClick={()=>show(null)}>Close</button></div>
      {alert}
      {error&&<button className="light" disabled={busy} onClick={refresh}>Refresh cart</button>}
      {modal.type==='review'&&<>
        <Receipt order={modal.quote}/>
        <p>Local simulation only. No money will be collected and nothing will be delivered.</p>
        <div className="checkout-actions">
          <button disabled={busy} onClick={place}>{busy?'Saving…':'Place demo COD order'}</button>
          <button className="light" disabled={busy} onClick={refresh}>Back to cart</button>
        </div></>}
      {modal.type==='confirmed'&&<>
        <p role="status">Saved locally for this account. No payment or delivery will take place.</p>
        <Receipt order={modal.order}/>
        <button disabled={busy} onClick={history}>View order history</button></>}
      {modal.type==='history'&&<>
        <p>Local demo orders only. No payments or deliveries.</p>
        {!modal.orders.length&&<p>No orders yet.</p>}
        {modal.orders.map(order=><Receipt key={order.id} order={order}/>)}</>}
      {modal.type==='detail'&&<><Art design={item.design}/><p>{item.description}</p><div className="row"><b>{money(item.price)}</b>{add(item)}</div></>}
      {modal.type==='cart'&&<>
        {unavailable.map(id=><div className="row" key={id}>Unavailable item
          <button className="quiet danger" disabled={busy} onClick={()=>change(id,0)}>Remove</button></div>)}
        {!rows.length&&!unavailable.length&&<p>Your cart is empty.</p>}
        {rows.map(r=><section className="py-4 border-b border-stone-200" key={r._id}>
        <div className="row"><b>{r.name}</b>{money(r.amount)}</div>
        <div className="flex items-center gap-3 mt-2">
        <button disabled={busy||r.qty===1} className="light" aria-label="Decrease quantity" onClick={()=>change(r._id,r.qty-1)}>−</button>{r.qty}
        <button disabled={busy||r.qty===99} className="light" aria-label="Increase quantity" onClick={()=>change(r._id,r.qty+1)}>+</button>
        <button disabled={busy} className="quiet danger" onClick={()=>change(r._id,0)}>Remove</button></div></section>)}
        <div className="row my-6 font-bold">Subtotal <span>{money(rows.reduce((n,r)=>n+r.amount,0))}</span></div>
        <div className="checkout-actions">
          <button disabled={busy||!rows.length||!!unavailable.length} onClick={checkout}>Review COD checkout</button>
          <button className="light" disabled={busy} onClick={()=>show(null)}>Continue shopping</button>
        </div></>}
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
