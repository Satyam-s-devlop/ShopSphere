import test from 'node:test'
import assert from 'node:assert/strict'
import {quantity,product,lines} from '../rules.js'
const p={name:'Bag',category:'Travel',design:'Bag',price:1250,description:'Canvas'}
test('product fields',()=>{
  assert.deepEqual(product({...p,admin:true}),p)
  for(const bad of [{price:-1},{price:1.5},{name:''},{category:'Other'},{design:'unknown'}])
    assert.throws(()=>product({...p,...bad}))
})
test('cart limits',()=>{
  for(const n of [0,-1,1.2,100,'5']) assert.throws(()=>quantity(n))
  assert.equal(quantity(99),99)
})
test('only listed products count at current prices',()=>{
  const rows=lines([{...p,_id:'a'}],{a:2,b:3})
  assert.equal(rows.length,1)
  assert.equal(rows[0].amount,2500)
})
