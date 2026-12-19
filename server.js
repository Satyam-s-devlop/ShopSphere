import express from 'express'
import { MongoClient } from 'mongodb'
import jwt from 'jsonwebtoken'
import { randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { register } from './routes.js'
import { check, str } from './rules.js'

const port = Number(process.env.PORT || 4200)
const secret = process.env.JWT_SECRET || ''
if (secret.length < 32) throw Error('Set JWT_SECRET in .env (32+ characters)')
const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/shopsphere')
await client.connect()
const db = client.db()
const users = db.collection('users')
await users.createIndex({email:1},{unique:true})
const app = express()
const api = express.Router()
app.use('/api', api)
api.use(express.json({limit:'16kb'}))
api.use((req,res,next)=>{
  res.set('Cache-Control','no-store')
  if(req.method !== 'GET' && req.get('X-App') !== 'ShopSphere') return res.sendStatus(403)
  next()
})
const cookie = 'shopsphere_session'
const options = {httpOnly:true, sameSite:'strict', path:'/', secure:process.env.SECURE_COOKIE==='true'}
const hash = promisify(scrypt)
function profile(user){
  return {name:user.name, email:user.email, admin:user.admin===true}
}
for(const mode of ['register','login']){
  api.post('/'+mode, async(req,res)=>{
    const email = str(req.body.email,150).toLowerCase()
    const {password} = req.body
    check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email),'Enter a valid email')
    check(typeof password==='string' && password.length>=8 && password.length<=128,'Use 8–128 characters')
    let user
    if(mode==='register'){
      const salt=randomUUID()
      user={_id:randomUUID(),name:str(req.body.name,60),email,salt,
        digest:(await hash(password,salt,64)).toString('hex')}
      await users.insertOne(user)
    }else{
      user=await users.findOne({email})
      if(!user || !timingSafeEqual(await hash(password,user.salt,64),Buffer.from(user.digest,'hex')))
        return res.status(401).json({error:'Check your email and password'})
    }
    const token=jwt.sign({sub:user._id},secret,{expiresIn:'8h',audience:cookie})
    res.cookie(cookie,token,{...options,maxAge:28800000}).json(profile(user))
  })
}
api.post('/logout',(req,res)=>res.clearCookie(cookie,options).json({}))
api.use(async(req,res,next)=>{
  const token=req.headers.cookie?.split('; ').find(c=>c.startsWith(cookie+'='))?.slice(cookie.length+1)
  let id
  try { id=jwt.verify(token,secret,{audience:cookie,algorithms:['HS256']}).sub } catch {}
  const user=id && await users.findOne({_id:id})
  req.user=user ? {id,...profile(user)} : null
  next()
})
api.get('/me',(req,res)=>res.json(req.user))
function auth(req,res,next){
  if(!req.user) return res.status(401).json({error:'Please sign in again'})
  next()
}
await register(api,db,auth)
api.use((req,res)=>res.status(404).json({error:'Not found'}))
api.use((err,req,res,next)=>{
  if(err.code===11000) return res.status(409).json({error:'Already exists. Try signing in or refreshing.'})
  if(err.status===400 || err.status===413) return res.status(err.status).json({error:err.exposeMessage || 'Invalid input'})
  console.error(err)
  res.status(500).json({error:'Server error. Try again.'})
})
if(process.argv.includes('--dev')){
  const {createServer}=await import('vite')
  const vite=await createServer({server:{middlewareMode:true,hmr:{port:port+10000},fs:{deny:['**/.env*','**/.git/**','**/*.pem']}}})
  app.use(vite.middlewares)
}else{
  app.use(express.static('dist'))
  app.get('/{*path}',(req,res)=>res.sendFile('dist/index.html',{root:process.cwd()}))
}
app.listen(port,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+port))
