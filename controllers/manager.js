const {Product,Cart,Wishlist,Order}=require('../models');
const {randomUUID,randomInt}=require('node:crypto');
const options={
  categories:['dresses','tops','bottoms','outerwear','shoes'],
  colors:['black','white','pink','blue','green','yellow','gray','beige'],
  sizes:['XS','S','M','L','XL'],
  photos:require('../data/products.json').map(p=>({image:p.image,label:p.name,color:p.color}))
};
function requireValue(valid,message){
  if(!valid)throw Object.assign(Error(message),{display:true});
}
function validate(body){
  const name=typeof body.name==='string'?body.name.trim():'';
  requireValue(/^[A-Za-z0-9][A-Za-z0-9 .,'()-]{0,119}$/.test(name),'Start the name with a letter or number. Use simple English text.');
  requireValue(options.categories.includes(body.category) && options.colors.includes(body.color),'Choose a category and color.');
  requireValue(options.photos.some(p=>p.image===body.image),'Select a photo.');
  const sizes=[...new Set([body.sizes].flat())];
  requireValue(sizes.length && sizes.every(s=>options.sizes.includes(s)),'Choose at least one size.');
  function amount(raw){
    requireValue(typeof raw==='string' && /^\d{1,5}(\.\d{1,2})?$/.test(raw) && Number(raw)>0,'Use a positive price with up to two decimal places.');
    return Number(raw);
  }
  const price=amount(body.price),was=body.was ? amount(body.was):price;
  requireValue(was>=price,'Original price must equal or exceed the selling price.');
  requireValue(typeof body.stock==='string' && /^\d{1,5}$/.test(body.stock),'Enter a whole stock quantity from 0 to 99999.');
  return {name,price,was,stock:Number(body.stock),image:body.image,category:body.category,
    color:body.color,sizes,new:body.new==='on'};
}
async function change(shop,atlas,body){
  const action=body.action;
  if(action==='create'){
    const record={...validate(body),id:randomInt(100000,1000000000)};
    if(atlas) await Product.create(record);
    else {
      requireValue(!shop.inventory.some(p=>p.id===record.id),'Try adding this product again.');
      shop.inventory.push({...record,_id:randomUUID(),__v:0});
    }
    return 'created';
  }
  requireValue(['edit','delete'].includes(action) && /^\d+$/.test(body.id),'Choose an existing product.');
  const id=Number(body.id);
  const p=atlas?await Product.findOne({id}).lean():shop.inventory.find(p=>p.id===id);
  const stale='Product changed. Return to the list and reopen it.';
  requireValue(p && String(p._id)===body.key && String(p.__v??0)===body.version && String(p.stock)===body.previousStock,stale);
  const filter={_id:p._id,stock:p.stock,__v:p.__v??null};
  if(action==='edit'){
    const data=validate(body);
    if(atlas){
      const result=await Product.updateOne(filter,{$set:data,$inc:{__v:1}},{runValidators:true});
      requireValue(result.matchedCount,stale);
    }else Object.assign(p,data,{__v:(p.__v||0)+1});
    return 'updated';
  }
  requireValue(body.confirm==='yes','Check the deletion confirmation box.');
  const used=atlas ? await Cart.exists({'items.productId':p._id}) ||
    await Wishlist.exists({productIds:p._id}) || await Order.exists({'items.productId':p._id}) : shop.referenced(p._id);
  requireValue(!used,'This product is in a bag, wishlist or order. Set its stock to 0 to stop sales.');
  if(atlas) requireValue((await Product.deleteOne(filter)).deletedCount,stale);
  else shop.inventory.splice(shop.inventory.indexOf(p),1);
  return 'deleted';
}
module.exports={options,change,validate};
