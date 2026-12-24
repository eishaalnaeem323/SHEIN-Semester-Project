const test=require('node:test');
const assert=require('node:assert/strict');
const createApp=require('../server');
const {once}=require('node:events');
test('Register, access profile, sign out, duplicate email, password checks and sign back in',async t=>{
  const server=createApp().listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.close();server.closeAllConnections();});
  const origin='http://127.0.0.1:'+server.address().port;
  const post=(path,data,cookie='')=>fetch(origin+'/'+path,{method:'POST',headers:{origin,cookie},
    body:new URLSearchParams(data),redirect:'manual'});
  const profile=cookie=>fetch(origin+'/account.html',{headers:{cookie},redirect:'manual'});
  const data={fullName:'Test Student',email:'trial@example.com',password:'SamplePractice12',confirm:'SamplePractice12'};
  assert.equal((await profile('')).status,302);
  assert.equal((await post('register.html',{...data,confirm:'mismatch'})).status,400);
  const created=await post('register.html',data);
  assert.equal(created.status,303);
  const cookie=created.headers.get('set-cookie').split(';')[0];
  const html=await (await profile(cookie)).text();
  assert.match(html,/Welcome, Test Student/);
  assert.ok(!html.includes(data.password));
  assert.equal((await post('logout',{},cookie)).status,303);
  assert.equal((await profile(cookie)).status,302);
  assert.equal((await post('register.html',{...data,email:data.email.toUpperCase()})).status,409);
  assert.equal((await post('login.html',{...data,password:'wrongpass'})).status,401);
  assert.equal((await post('login.html',data)).status,303);
});
