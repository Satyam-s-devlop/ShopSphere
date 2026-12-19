import test from 'node:test'
import assert from 'node:assert/strict'
import {register} from '../routes.js'

// Small test double for the MongoDB operations used by these handlers.
function collection(){
  const rows=[]
  const match=q=>row=>Object.entries(q).every(([k,v])=>row[k]===v)
  return {
    createIndex(){},
    insertOne:r=>rows.push(r),
    findOne:q=>structuredClone(rows.find(match(q))),
    find(q){return {sort(){return this},toArray:()=>rows.filter(match(q))}},
    findOneAndUpdate(q,u){
      const row=rows.find(match(q))
      return row&&Object.assign(row,u.$set)
    },
    updateOne(q,u){
      const row=rows.find(match(q))
      if(row) Object.assign(row,u.$set)
      else rows.push({...q,...u.$setOnInsert,...u.$set})
    },
    deleteOne(q){
      const i=rows.findIndex(match(q))
      if(i>=0)rows.splice(i,1)
      return {deletedCount:Number(i>=0)}
    }
  }
}
async function setup(){
  const routes={},api={use(){}}
  for(const method of ['get','post','put','delete'])
    api[method]=(path,...handlers)=>routes[method+' '+path]=handlers
  await register(api,{collection},()=>{})
  return async (route,user,body,id)=>{
    const req={user,body,params:{id}}
    const res={code:200,status(n){this.code=n;return this},json(data){this.data=data}}
    const queue=[...routes[route]]
    const next=()=>queue.shift()(req,res,next)
    await next()
    return res
  }
}
const a={id:'a'},b={id:'b'}
test('cart isolation, changes, removal and unknown products',async()=>{
  const call=await setup()
  assert.equal((await call('get /products',a)).data.length,6)
  assert.equal((await call('put /cart/:id',a,{qty:1},'missing')).code,404)
  await call('put /cart/:id',a,{qty:2},'Bag')
  await call('put /cart/:id',a,{qty:3},'Bag')
  assert.deepEqual((await call('get /cart',b)).data,{})
  await call('delete /cart/:id',b,null,'Bag')
  assert.deepEqual((await call('get /cart',a)).data,{Bag:3})
  await call('delete /cart/:id',a,null,'Bag')
  assert.deepEqual((await call('get /cart',a)).data,{})
})
test('admin product lifecycle',async()=>{
  const call=await setup(),admin={id:'c',admin:true}
  const p=(await call('get /products',a)).data[0]
  assert.equal((await call('post /products',a,p)).code,403)
  const id=(await call('post /products',admin,p)).data._id
  assert.equal((await call('put /products/:id',admin,{...p,price:100},id)).data.price,100)
  assert.equal((await call('delete /products/:id',a,null,id)).code,403)
  await call('delete /products/:id',admin,null,id)
  assert.equal((await call('get /products',a)).data.length,6)
})

async function basket(){
  const call=await setup()
  await call('put /cart/:id',a,{qty:2},'Bag')
  await call('put /cart/:id',a,{qty:1},'Lamp')
  const {key,total}= (await call('get /checkout',a)).data
  assert.equal(total,9030)
  return {call,key}
}
test('server priced COD order clears only the owner cart and saves a snapshot',async()=>{
  const {call,key}=await basket()
  await call('put /cart/:id',b,{qty:1},'Bag')
  const result=await call('post /orders',a,{key})
  assert.equal(result.code,201)
  const order=result.data
  assert.equal(order.total,9030)
  assert.equal(order.currency,'INR')
  assert.equal(order.method,'COD')
  assert.equal(order.paymentStatus,'pending')
  assert.equal(order.demo,true)
  assert.equal(order.items.find(i=>i.pid==='Bag').amount,6580)
  assert.deepEqual((await call('get /cart',a)).data,{})
  assert.deepEqual((await call('get /cart',b)).data,{Bag:1})
  assert.deepEqual((await call('get /orders',b)).data,[])
  await call('delete /products/:id',{admin:true},null,'Bag')
  assert.deepEqual((await call('get /orders',a)).data,[order])
})
test('empty cart and client-supplied fields cannot create an order',async()=>{
  const {call,key}=await basket()
  await assert.rejects(call('get /checkout',b),/empty/)
  for(const data of [undefined,{}, {key,total:1},{key,items:[]},{key,owner:'b'},{key,paymentStatus:'paid'},{key,method:'card'}])
    await assert.rejects(call('post /orders',a,data),/review key/)
  assert.deepEqual((await call('get /orders',a)).data,[])
})
test('another account cannot reuse the same review',async()=>{
  const {call,key}=await basket()
  await call('put /cart/:id',b,{qty:2},'Bag')
  await call('put /cart/:id',b,{qty:1},'Lamp')
  assert.equal((await call('post /orders',b,{key})).code,409)
})
test('reprice between review and placement requires fresh review',async()=>{
  const {call,key}=await basket()
  const bag=(await call('get /products',a)).data.find(p=>p._id==='Bag')
  await call('put /products/:id',{admin:true},{...bag,price:4000},'Bag')
  assert.equal((await call('post /orders',a,{key})).code,409)
  assert.equal((await call('get /checkout',a)).data.total,10450)
  assert.deepEqual((await call('get /orders',a)).data,[])
})
test('archived items prevent partial orders and remain removable',async()=>{
  const {call,key}=await basket()
  await call('delete /products/:id',{admin:true},null,'Bag')
  await assert.rejects(call('post /orders',a,{key}),/unavailable/)
  assert.deepEqual((await call('get /cart',a)).data,{Bag:2,Lamp:1})
  await call('delete /cart/:id',a,null,'Bag')
  assert.equal((await call('get /checkout',a)).data.total,2450)
})
test('stale cart and duplicate requests leave one order per review',async()=>{
  const {call,key}=await basket()
  await call('put /cart/:id',a,{qty:3},'Lamp')
  assert.equal((await call('post /orders',a,{key})).code,409)
  const review=(await call('get /checkout',a)).data
  const submit=()=>call('post /orders',a,{key:review.key})
  const results=await Promise.all([submit(),submit()])
  assert.equal(results.filter(r=>r.code===201).length,1)
  assert.equal((await call('get /orders',a)).data.length,1)
  await call('put /cart/:id',a,{qty:1},'Clock')
  const retry=await submit()
  assert.equal(retry.code,200)
  assert.deepEqual((await call('get /cart',a)).data,{Clock:1})
  const next=(await call('get /checkout',a)).data
  const newest=(await call('post /orders',a,{key:next.key})).data
  assert.deepEqual((await call('get /orders',a)).data,[newest,retry.data])
})
