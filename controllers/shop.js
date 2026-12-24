const mongoose = require('mongoose');
const {randomUUID} = require('node:crypto');
const {Product,Cart,Wishlist,Order,Contact} = require('../models');

function check(ok, message, status=400) {
  if (!ok) throw Object.assign(new Error(message), {shopStatus:status});
}
function details(body, contact=false) {
  function text(key,min,max) {
    const value = typeof body[key]==='string' ? body[key].trim() : '';
    check(value.length>=min && value.length<=max, 'Check the '+key+' field.');
    return value;
  }
  const fullName=text('fullName',2,80), email=text('email',3,120);
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid email.');
  return contact ? {name:fullName,email,subject:text('subject',1,100),message:text('message',10,1000)}
    : {fullName,email,address:text('address',5,150),city:text('city',2,70)};
}

// Rebuild each line from the catalog. Prices, colors and stock come from the server.
function lines(bag,products) {
  check(Array.isArray(bag) && bag.length<=100,'Invalid bag.');
  const seen=new Set(), quantities=new Map();
  return bag.map(row=>{
    const p=products.find(p=>p.id===row?.i);
    check(p && p.sizes.includes(row.size) && Number.isSafeInteger(row.qty) && row.qty>0 && row.qty<=99,
      'Check the item, size and quantity.');
    const key=p.id+':'+row.size;
    check(!seen.has(key),'Duplicate size in bag.');
    seen.add(key);
    const qty=(quantities.get(p.id)||0)+row.qty;
    check(qty<=p.stock,'Only '+p.stock+' available for '+p.name+'.');
    quantities.set(p.id,qty);
    return {productId:p._id,catalogId:p.id,name:p.name,size:row.size,color:p.color,
      quantity:row.qty,unitPrice:p.price};
  });
}
function price(items) {
  const cents=items.reduce((sum,line)=>sum+Math.round(line.unitPrice*100)*line.quantity,0);
  const shipping=cents>=4900 || cents===0 ? 0 : 499;
  return {subtotal:cents/100,shipping:shipping/100,total:(cents+shipping)/100};
}
const conflict='Your bag or wishlist changed. Refresh this page.';
module.exports = function shop(source) {
  const atlas=source==='Atlas';
  const local={products:require('../data/products.json').map(p=>({...p,_id:String(p.id),stock:100})),
    carts:new Map(),lists:new Map(),orders:[],contacts:[]};
  const products=session=>atlas ? Product.find().session(session || null).lean() : local.products;
  const cartFor=(userId,session)=>atlas ? Cart.findOne({userId}).session(session || null).lean() : local.carts.get(userId);
  function rows(items,catalog) {
    return items.map(item=>({
      i:item.catalogId ?? catalog.find(p=>String(p._id)===String(item.productId))?.id,
      size:item.size,color:item.color,qty:item.quantity,name:item.name,unitPrice:item.unitPrice
    }));
  }
  async function state(userId,history=false) {
    const [catalog,cart,list,orders]=await Promise.all([
      products(),cartFor(userId),
      atlas ? Wishlist.findOne({userId}).lean() : local.lists.get(userId),
      !history ? [] : atlas ? Order.find({userId}).select('-delivery').sort({createdAt:-1}).lean()
        : local.orders.filter(o=>o.userId===userId)
    ]);
    const savedIds=new Set((list?.productIds||[]).map(String));
    return {bag:rows(cart?.items||[],catalog).filter(r=>r.i!==undefined),
      saved:catalog.filter(p=>savedIds.has(String(p._id))).map(p=>p.id),
      cartVersion:cart?.revision||'',listVersion:list?.revision||'',
      orders:orders.map(o=>({id:String(o._id),date:o.createdAt,status:o.status,items:rows(o.items,catalog),
        subtotal:o.subtotal,shipping:o.shipping,total:o.total}))};
  }
  // Version checks prevent an older tab from overwriting a newer bag.
  async function save(userId,body,isBag) {
    const catalog=await products();
    const revision=randomUUID();
    const data={revision,updatedAt:new Date()};
    if(isBag) data.items=lines(body.bag,catalog).map(({productId,size,color,quantity})=>({productId,size,color,quantity}));
    else {
      check(Array.isArray(body.saved) && body.saved.length<=catalog.length,'Invalid wishlist.');
      data.productIds=[...new Set(body.saved)].map(id=>{
        const product=catalog.find(p=>p.id===id);
        check(product,'Unknown product.');
        return product._id;
      });
    }
    check(typeof body.version==='string','Refresh the page.');
    if(atlas) {
      const model=isBag?Cart:Wishlist;
      const result=await model.updateOne({userId,revision:body.version||null},{$set:data},
        {upsert:!body.version,runValidators:true});
      check(result.matchedCount || result.upsertedCount,conflict,409);
    } else {
      const map=isBag?local.carts:local.lists;
      check((map.get(userId)?.revision||'')===body.version,conflict,409);
      map.set(userId,data);
    }
    return {revision};
  }
  async function checkout(userId,body) {
    const delivery=details(body);
    async function place(session) {
      const cart=await cartFor(userId,session);
      check(cart?.items.length && cart.revision && cart.revision===body.version,conflict,409);
      const catalog=await products(session);
      const items=lines(rows(cart.items,catalog),catalog);
      const totals=price(items);
      check(Math.round(totals.total*100)===body.totalCents,'Prices changed. Refresh before ordering.',409);
      const order={userId,delivery,items,...totals,status:'pending',createdAt:new Date()};
      const empty={items:[],revision:randomUUID(),updatedAt:new Date()};
      if(atlas) {
        const updated=await Cart.updateOne({_id:cart._id,revision:cart.revision},{$set:empty},{session});
        check(updated.matchedCount,conflict,409);
        for(const line of items) {
          const result=await Product.updateOne({_id:line.productId,stock:{$gte:line.quantity}},
            {$inc:{stock:-line.quantity}},{session});
          check(result.matchedCount,'Stock changed. Review your bag.',409);
        }
        const saved=await new Order(order).save({session});
        return {id:String(saved._id)};
      }
      check(local.carts.get(userId)===cart,conflict,409);
      for(const item of items) catalog.find(p=>p.id===item.catalogId).stock-=item.quantity;
      order._id=randomUUID();
      local.orders.unshift(order);
      local.carts.set(userId,empty);
      return {id:order._id};
    }
    return atlas ? mongoose.connection.transaction(place) : place(null);
  }
  async function contact(userId,body) {
    const record={...details(body,true),userId};
    if(atlas) await Contact.create(record);
    else local.contacts.push(record);
    return {ok:true};
  }
  function referenced(key) {
    return [...local.carts.values(),...local.orders].some(o=>o.items.some(i=>i.productId===key)) ||
      [...local.lists.values()].some(l=>l.productIds.includes(key));
  }
  return {state,save,checkout,contact,inventory:local.products,referenced};
};
