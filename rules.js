export function check(ok,message){
  if(!ok) throw Object.assign(Error(message),{status:400,exposeMessage:message})
}
export function str(value,max){
  check(typeof value==='string' && value.trim() && value.trim().length<=max,'Required text missing or too long')
  return value.trim()
}
export const categories=['Audio','Desk','Travel']
export const designs=['Headphones','Speaker','Lamp','Clock','Bottle','Bag']
export function product({name,description,category,design,price}){
  check(categories.includes(category)&&designs.includes(design),'Choose a category and artwork')
  check(Number.isInteger(price)&&price>=1&&price<=1000000,'Use a whole rupee price between 1 and 1,000,000')
  return {name:str(name,80),description:str(description,700),category,design,price}
}
export function quantity(n){
  check(Number.isInteger(n)&&n>=1&&n<=99,'Choose 1–99 units')
  return n
}
export function lines(products,cart){
  return products.filter(p=>cart[p._id]).map(p=>({...p,qty:cart[p._id],amount:p.price*cart[p._id]}))
}
