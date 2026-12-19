import {randomUUID} from 'node:crypto'
import {product,quantity} from './rules.js'
const stock=[
  ['Arc One','Audio','Headphones',5490,'Over-ear headphones with soft cushions and a folding headband for everyday listening.'],
  ['Halo Mini','Desk','Lamp',2450,'A compact reading lamp with a warm diffuser and three brightness levels.'],
  ['Trail 650','Travel','Bottle',1190,'A double-wall stainless steel bottle with a screw cap and a 650 ml capacity.'],
  ['Tempo','Desk','Clock',1590,'A quiet analogue clock with a matte face and high-contrast hands.'],
  ['Weekender','Travel','Bag',3290,'A canvas carryall with reinforced handles and a wide zip opening.'],
  ['Echo Box','Audio','Speaker',3890,'A compact wireless speaker with tactile controls and a rechargeable battery.']
]
export async function register(api,db,auth){
  const items=db.collection('products'), carts=db.collection('carts')
  await carts.createIndex({owner:1,pid:1},{unique:true})
  for(const [name,category,design,price,description] of stock){
    await items.updateOne({_id:design},{$setOnInsert:{name,category,design,price,description,active:true}},{upsert:true})
  }
  api.use(auth)
  const admin=(req,res,next)=>req.user.admin?next():res.status(403).json({error:'Admin access required'})
  api.get('/products',async(req,res)=>res.json(await items.find({active:true}).toArray()))
  api.post('/products',admin,async(req,res)=>{
    const row={...product(req.body),_id:randomUUID(),active:true}
    await items.insertOne(row)
    res.status(201).json(row)
  })
  for(const method of ['put','delete']){
    api[method]('/products/:id',admin,async(req,res)=>{
      const fields=method==='put'?product(req.body):{active:false}
      const row=await items.findOneAndUpdate({_id:req.params.id,active:true},{$set:fields},{returnDocument:'after'})
      if(!row) return res.status(404).json({error:'Product unavailable'})
      res.json(row)
    })
  }
  api.get('/cart',async(req,res)=>{
    const rows=await carts.find({owner:req.user.id}).toArray()
    res.json(Object.fromEntries(rows.map(r=>[r.pid,r.qty])))
  })
  api.put('/cart/:id',async(req,res)=>{
    const pid=req.params.id,qty=quantity(req.body.qty)
    if(!await items.findOne({_id:pid,active:true})) return res.status(404).json({error:'Product unavailable. Refresh the catalog.'})
    await carts.updateOne({owner:req.user.id,pid},{$set:{qty}},{upsert:true})
    res.json({qty})
  })
  api.delete('/cart/:id',async(req,res)=>{
    await carts.deleteOne({owner:req.user.id,pid:req.params.id})
    res.json({qty:0})
  })
}
