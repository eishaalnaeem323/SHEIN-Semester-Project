const test=require('node:test');
const assert=require('node:assert/strict');
const createApp=require('../server');
const {once}=require('node:events');
test('Pages, live search, sorted category and detail',async t=>{
  const server=createApp().listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const get=path=>fetch('http://127.0.0.1:'+server.address().port+path);
  for (const name of ['index','about','product','item','contact','register','login','cart','orders','wishlist','checkout']) {
    const response=await get('/'+name+'.html');
    assert.equal(response.status,200,name);
    assert.match(await response.text(),/Local · 12 products/);
  }
  const result=await (await get('/api/products?category=tops&sort=price')).json();
  assert.deepEqual(result.products.map(p=>p.price),[8.99,12.5,16.99]);
  assert.equal((await (await get('/api/products?q=Dress')).json()).count,3);
  assert.equal((await (await get('/api/products/4')).json()).name,'Ribbed Knit Dress');
  assert.equal((await get('/api/products/999')).status,404);
});
