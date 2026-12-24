// Use real Mongoose casting and schema validation with an in-memory collection adapter.
// No credentials or external MongoDB server are needed.
const test=require('node:test');
const assert=require('node:assert/strict');
const mongoose=require('mongoose');
const {Cart,Wishlist,Product,Order,Contact}=require('../models');
const shop=require('../controllers/shop')('Atlas');
test('Atlas model fields, ObjectId mapping, stock and totals using simulated collections',async t=>{
  const userId=String(new mongoose.Types.ObjectId());
  const item={...require('../data/products.json')[0],stock:5,_id:new mongoose.Types.ObjectId()};
  const orders=[],letters=[];
  let cart=null,list=null;
  const fake=(target,key,fn)=>t.mock.method(target,key,fn);
  fake(mongoose.connection,'transaction',fn=>fn({}));
  fake(Product.collection,'find',()=>({toArray:async()=>[item]}));
  fake(Cart.collection,'findOne',async()=>cart);
  fake(Wishlist.collection,'findOne',async()=>list);
  fake(Cart.collection,'updateOne',async(filter,update)=>{
    cart={_id:new mongoose.Types.ObjectId(),userId:filter.userId||cart?.userId,...update.$set};
    return {matchedCount:1};
  });
  fake(Wishlist.collection,'updateOne',async(filter,update)=>{
    list={userId:filter.userId,...update.$set};
    return {matchedCount:1};
  });
  fake(Order.collection,'find',()=>({toArray:async()=>orders}));
  fake(Order.collection,'insertOne',async doc=>{orders.push(doc);return {insertedId:doc._id};});
  fake(Contact.collection,'insertOne',async doc=>{letters.push(doc);return {insertedId:doc._id};});
  fake(Product.collection,'updateOne',async(filter,update)=>{
    item.stock+=update.$inc.stock;
    return {matchedCount:1};
  });
  const {revision}=await shop.save(userId,{bag:[{i:0,qty:1,size:'M'}],version:''},true);
  assert.equal(String(cart.items[0].productId),String(item._id));
  await shop.save(userId,{saved:[0],version:''},false);
  assert.deepEqual((await shop.state(userId)).saved,[0]);
  const who={fullName:'Sample Student',email:'demo@example.com'};
  await shop.checkout(userId,{...who,address:'Sample Lane',city:'Lahore',version:revision,totalCents:2198});
  assert.equal(item.stock,4);
  assert.equal(cart.items.length,0);
  assert.equal(orders[0].delivery.city,'Lahore');
  assert.equal(String(orders[0].userId),userId);
  assert.equal((await shop.state(userId,true)).orders[0].total,21.98);
  await shop.contact(userId,{...who,subject:'Sample',message:'A message for testing.'});
  assert.equal(String(letters[0].userId),userId);
});
