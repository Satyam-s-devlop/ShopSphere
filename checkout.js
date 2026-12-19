import {createHash,randomUUID} from 'node:crypto'
import {check,product,quantity} from './rules.js'

// A review key identifies the exact cart revision and catalog snapshot shown.
export function quote(state,catalog){
  const entries=Object.entries(state.cart)
  check(entries.length>0,'Your cart is empty.')
  const active=new Map(catalog.filter(p=>p.active===true).map(p=>[p._id,p]))
  let total=0
  const items=entries.map(([pid,value])=>{
    const row=active.get(pid)
    check(row,'An item is unavailable. Refresh and remove unavailable items.')
    const {name,price}=product(row)
    const qty=quantity(value)
    const amount=price*qty
    total+=amount
    check(Number.isSafeInteger(total),'Invalid order total')
    return {pid,name,qty,price,amount}
  })
  const key=createHash('sha256').update(JSON.stringify([state._id,state.revision,items])).digest('hex')
  return {key,items,total,currency:'INR',method:'COD'}
}

export function registerCheckout(api,db,products,legacy){
  const accounts=db.collection('shopping')
  async function load(owner){
    const current=await accounts.findOne({_id:owner})
    if(current)return current
    // Import the original per-line cart once, without touching the old records.
    const rows=await legacy.find({owner}).toArray()
    const cart=Object.fromEntries(rows.map(r=>[r.pid,r.qty]))
    await accounts.updateOne({_id:owner},{$setOnInsert:{cart,revision:randomUUID(),orders:[]}},{upsert:true})
    return accounts.findOne({_id:owner})
  }
  async function review(state){
    return quote(state,await products.find({active:true}).toArray())
  }
  // A single compare-and-set commits cart and order history on standalone MongoDB.
  async function commit(state,fields,res){
    const updated=await accounts.findOneAndUpdate(
      {_id:state._id,revision:state.revision},
      {$set:{...fields,revision:randomUUID()}},{returnDocument:'after'})
    if(!updated)res.status(409).json({error:'Cart changed. Refresh and check your orders.'})
    return !!updated
  }
  api.get('/cart',async(req,res)=>res.json((await load(req.user.id)).cart))
  for(const method of ['put','delete']){
    api[method]('/cart/:id',async(req,res)=>{
      const state=await load(req.user.id)
      const pid=req.params.id
      const cart={...state.cart}
      let qty=0
      if(method==='put'){
        qty=quantity(req.body?.qty)
        if(!await products.findOne({_id:pid,active:true}))
          return res.status(404).json({error:'Product unavailable. Refresh the catalog.'})
        cart[pid]=qty
      }else delete cart[pid]
      if(await commit(state,{cart},res))res.json({qty})
    })
  }
  api.get('/checkout',async(req,res)=>res.json(await review(await load(req.user.id))))
  api.get('/orders',async(req,res)=>res.json((await load(req.user.id)).orders))
  api.post('/orders',async(req,res)=>{
    const key=req.body?.key
    check(typeof key==='string' && /^[a-f0-9]{64}$/.test(key) && Object.keys(req.body).length===1,
      'Submit only the review key.')
    const state=await load(req.user.id)
    const previous=state.orders.find(order=>order.key===key)
    if(previous)return res.json(previous)
    const snapshot=await review(state)
    if(snapshot.key!==key)return res.status(409).json({error:'Items or prices changed. Review the cart again.'})
    const order={...snapshot,id:randomUUID(),createdAt:new Date().toISOString(),
      paymentStatus:'pending',demo:true}
    if(await commit(state,{cart:{},orders:[order,...state.orders]},res))res.status(201).json(order)
  })
}
