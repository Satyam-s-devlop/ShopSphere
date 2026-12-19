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
    findOne:q=>rows.find(match(q)),
    find(q){return {sort(){return this},toArray:()=>rows.filter(match(q))}},
    findOneAndUpdate(q,u){
      const row=this.findOne(q)
      return row&&Object.assign(row,u.$set)
    },
    updateOne(q,u){
      const row=this.findOne(q)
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
