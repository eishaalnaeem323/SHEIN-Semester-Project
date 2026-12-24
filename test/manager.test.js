const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {randomBytes}=require('node:crypto');
const createApp=require('../server');
const {change}=require('../controllers/manager');
const demo={action:'create',name:'Demo Sweater',price:'15.00',was:'20.00',stock:'5',
  image:'images/0.webp',category:'tops',color:'gray',sizes:'M'};
test('Manager session, forms, inventory changes, reference checks and lock',async t=>{
  const code=randomBytes(6).toString('hex');
  const server=createApp('Local',code).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.close();server.closeAllConnections();});
  const origin='http://127.0.0.1:'+server.address().port;
  let cookie='';
  const submit=(values,path='/manager.html')=>fetch(origin+path,{method:'POST',redirect:'manual',
    headers:{origin,cookie},body:new URLSearchParams(values)});
  async function page(query=''){
    const r=await fetch(origin+'/manager.html'+query,{headers:{cookie}});
    assert.equal(r.status,200);
    assert.equal(r.headers.get('referrer-policy'),'same-origin');
    return r.text();
  }
  const get=async()=> (await (await fetch(origin+'/api/products')).json()).products;
  const pw='MyClassDemo123';
  const session=await submit({fullName:'Demo Student',email:'demo@example.com',password:pw,confirm:pw},'/register.html');
  cookie=session.headers.get('set-cookie').split(';')[0];
  assert.equal((await submit(demo)).status,403);
  assert.ok(!(await page()).includes(code));
  await submit({action:'unlock',code});
  assert.match(await page(),/Add product/);
  assert.match(await page('?add=1'),/Create product/);
  await submit({...demo,stock:'-5'});
  assert.equal((await get()).length,12);
  await submit(demo);
  assert.match(await page(),/Product created/);
  const product=(await get()).find(p=>p.name===demo.name);
  const hidden=html=>Object.fromEntries([...html.matchAll(/type="hidden" name="(\w+)" value="([^"]*)"/g)].map(m=>[m[1],m[2]]));
  const fields=hidden(await page('?edit='+product.id));
  assert.equal(fields.id,String(product.id));
  await submit({...demo,...fields,action:'edit',price:'12.00'});
  assert.match(await page(),/Product updated/);
  assert.equal((await get()).find(p=>p.id===product.id).price,12);
  const remove={action:'delete',confirm:'yes'};
  await submit({...remove,...fields});
  assert.match(await page(),/Product changed/);
  await submit({...remove,...hidden(await page('?remove='+product.id))});
  assert.match(await page(),/Product deleted/);
  assert.equal((await get()).length,12);
  const member=(await page()).match(/data-member="([^"]+)"/)[1];
  const saved=await fetch(origin+'/api/shop/wishlist',{method:'PUT',headers:{cookie,origin,
    'Content-Type':'application/json','X-Shop-Member':member},body:JSON.stringify({saved:[0],version:''})});
  assert.equal(saved.status,200);
  await submit({...remove,...hidden(await page('?remove=0'))});
  assert.match(await page(),/stop sales/);
  await submit({action:'lock'});
  assert.equal((await submit(demo)).status,403);
});
test('Atlas model casts new product, edits a record without __v and removes an unused product using simulated collections',async t=>{
  const {Product,Cart,Wishlist,Order}=require('../models');
  let doc;
  t.mock.method(Product.collection,'insertOne',async d=>{doc=d;return {insertedId:d._id};});
  t.mock.method(Product.collection,'findOne',async()=>doc);
  for(const model of [Cart,Wishlist,Order])t.mock.method(model.collection,'findOne',async()=>null);
  t.mock.method(Product.collection,'updateOne',async (filter,update)=>{
    assert.equal(filter.__v,null);assert.equal(update.$inc.__v,1);
    assert.equal(update.$set.stock,7);
    return {matchedCount:1};
  });
  t.mock.method(Product.collection,'deleteOne',async f=>({deletedCount:f.id===undefined && String(f._id)===String(doc._id)?1:0}));
  await change(null,true,demo);
  assert.equal(doc.price,15);
  delete doc.__v;
  const fields={...demo,key:String(doc._id),id:String(doc.id),previousStock:'5',version:'0'};
  assert.equal(await change(null,true,{...fields,stock:'7',action:'edit'}),'updated');
  assert.equal(await change(null,true,{...fields,action:'delete',confirm:'yes'}),'deleted');
});
