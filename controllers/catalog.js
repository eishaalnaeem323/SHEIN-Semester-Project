const {Product}=require('../models');
const sample=require('../data/products.json');

// Only expose the fields used by this storefront. The current cards use limited text formats.
function card(p){
  if(!Number.isSafeInteger(p.id) || p.id<0 || !/^[a-zA-Z0-9 .,'()-]{1,120}$/.test(p.name)
     || !/^images\/[0-9]+\.webp$/.test(p.image) || !/^[a-z-]+$/.test(p.category)
     || !/^[a-z-]+$/.test(p.color) || !Array.isArray(p.sizes) || !p.sizes.length
     || !p.sizes.every(s=>['XS','S','M','L','XL'].includes(s))
     || !Number.isFinite(p.price) || !Number.isFinite(p.was)) throw Error('Invalid catalog data');
  return {id:p.id,name:p.name,image:p.image,price:p.price,was:p.was,
    category:p.category,color:p.color,sizes:p.sizes,new:p.new===true,stock:p.stock??100};
}
async function load(source,inventory=sample){
  const rows=source==='Atlas'
    ? await Product.find({}).sort({id:1}).lean().exec()
    : inventory;
  return rows.map(card);
}
async function list(req,res){
  const source=req.app.locals.source;
  let products=await load(source,req.app.locals.shop.inventory);
  const query=String(req.query.q||'').trim().toLowerCase();
  if(query) products=products.filter(p=>p.name.toLowerCase().includes(query));
  if(req.query.category) products=products.filter(p=>p.category===req.query.category);
  if(req.query.sort==='price') products.sort((a,b)=>a.price-b.price);
  res.json({source,count:products.length,products});
}
async function detail(req,res){
  const products=await load(req.app.locals.source,req.app.locals.shop.inventory);
  const product=products.find(p=>String(p.id)===req.params.id);
  if(!product) return res.status(404).json({message:'Product unavailable'});
  res.json(product);
}
module.exports={load,list,detail};
