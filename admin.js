import {MongoClient} from 'mongodb'
const email=process.argv[2]?.toLowerCase()
if(!email)throw Error('Provide an existing account email')
const client=new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/shopsphere')
try{
  const result=await client.db().collection('users').updateOne({email},{$set:{admin:true}})
  if(!result.matchedCount)throw Error('Register this account first')
  console.log('Admin enabled. Reload the store.')
}finally{await client.close()}
