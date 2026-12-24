const test=require('node:test');
const assert=require('node:assert/strict');
const createApp=require('../server');
const {once}=require('node:events');
test('Signed-in basket, wishlist, checkout, contacts and independent accounts',async t=>{
  const server=createApp().listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.close();server.closeAllConnections();});
  const origin='http://127.0.0.1:'+server.address().port;
  const fullName='Test Student',email='student@example.com',password='SampleForClass123';
  const buyer={fullName,email,address:'1 Sample Road',city:'Lahore'};
  let cookie='',member='guest';
  async function sign(path,email) {
    if(cookie){
      const logout=await fetch(origin+"/logout",{method:"POST",headers:{origin,cookie},body:new URLSearchParams(),redirect:"manual"});
      assert.equal(logout.status,303);
      cookie="";
    }
    const r=await fetch(origin+'/'+path+'.html',{method:'POST',headers:{origin,cookie},
      body:new URLSearchParams({fullName,email,password,confirm:password}),redirect:'manual'});
    assert.equal(r.status,303);
    cookie=r.headers.get('set-cookie').split(';')[0];
    const html=await (await fetch(origin+'/account.html',{headers:{cookie}})).text();
    member=html.match(/data-member="([^"]+)"/)[1];
  }
  async function api(route='',body,expected=200) {
    const method=!body?'GET':['bag','wishlist'].includes(route)?'PUT':'POST';
    const r=await fetch(origin+'/api/shop/'+route,{method,body:JSON.stringify(body),
      headers:{cookie,origin,'content-type':'application/json','X-Shop-Member':member}});
    const result=await r.json();
    assert.equal(r.status,expected,JSON.stringify(result));
    return result;
  }
  await api('',undefined,401);
  await sign('register',email);
  const item={i:0,size:'M',qty:1,price:0};
  await api('bag',{version:'',bag:[{...item,size:'BAD'}]},400);
  await api('bag',{version:'',bag:[{...item,qty:-1}]},400);
  await api('bag',{version:'',bag:[{...item,qty:70},{...item,qty:70,size:'S'}]},400);
  const first=await api('bag',{version:'',bag:[item]});
  await api('bag',{version:'',bag:[]},409);
  const second=await api('bag',{version:first.revision,bag:[{...item,qty:2}]});
  const list=await api('wishlist',{version:'',saved:[1,1]});
  assert.deepEqual((await api()).saved,[1]);
  await api('wishlist',{version:list.revision,saved:[]});
  assert.deepEqual((await api()).saved,[]);
  const order={...buyer,version:second.revision,totalCents:3897};
  await api('checkout',{...order,totalCents:1},409);
  assert.equal((await api()).bag[0].qty,2);
  await api('checkout',order,201);
  await api('checkout',order,409);
  const state=await api();
  assert.equal(state.orders.length,1);
  assert.equal(state.orders[0].total,38.97);
  assert.equal(state.bag.length,0);
  const next=await api('bag',{version:state.cartVersion,bag:[{...item,qty:3}]});
  await api('checkout',{...buyer,version:next.revision,totalCents:5097},201);
  assert.equal((await api()).orders[0].shipping,0);
  const html=await (await fetch(origin+'/orders.html',{headers:{cookie}})).text();
  assert.ok(html.includes('Chunky Knit Sweater') && !html.includes(buyer.address));
  await api('contact',{...buyer,subject:'Order',message:'Short'},400);
  await api('contact',{...buyer,subject:'Order',message:'A classroom message'},201);
  await sign('register','other@example.com');
  assert.equal((await api()).orders.length,0);
  await sign('login',email);
  assert.equal((await api()).orders.length,2);
});
