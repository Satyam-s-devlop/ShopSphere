import React from 'react'
export const money=n=>'₹'+n.toLocaleString('en-IN')
export default function Receipt({order}){
  return <section className="receipt">
    {order.id&&<><strong>Order #{order.id.slice(0,8).toUpperCase()}</strong>
      <small>{new Date(order.createdAt).toLocaleString('en-IN')}</small></>}
    {order.items.map(line=><div className="row" key={line.pid}>
      <div>{line.name}<small>{line.qty} × {money(line.price)}</small></div>
      <b>{money(line.amount)}</b></div>)}
    <div className="row total"><strong>Total</strong><strong>{money(order.total)}</strong></div>
    <span>Cash on delivery (COD){order.paymentStatus&&' · Payment pending'}</span>
  </section>
}
