// Shared storefront helpers. Only public sample data and shopping choices go into local storage.
const el = id => document.getElementById(id);
const money = n => '$' + n.toFixed(2);
const params = new URLSearchParams(location.search);
const storageKey = 'csc324.' + document.body.dataset.source + (document.body.dataset.member === 'guest' ? '' : '.' + document.body.dataset.member);
const primary = 'inline-block rounded bg-black px-5 py-3 text-center text-sm font-semibold text-white hover:bg-rose-600';
const small = 'rounded border px-3 py-2 text-sm hover:border-black';
const searches = document.querySelectorAll('header input[name=q]');
const heart = el('saved').querySelector('svg').outerHTML;
const memberId=document.body.dataset.member;
const signedIn=memberId!=='guest';
let store, noticeTimer, saving=false;
async function shopRequest(url,method,body) {
  const response=await fetch('/api/shop/'+url,{method,headers:{
    'Content-Type':'application/json','X-Shop-Member':memberId
  },body:JSON.stringify(body),keepalive:true});
  const result=await response.json();
  if(!response.ok) throw Error(result.error || 'Refresh the page and try again.');
  return result;
}

function readStore() {
  if(signedIn){store=JSON.parse(document.body.dataset.shopping);return;}
  let data;
  try { data = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  store = {saved:[], bag:[], orders:[], ...data};
  store.saved = store.saved.filter(id=>byProductId(id));
  store.bag = store.bag.filter(row => byProductId(row.i));
}
function inform(message) {
  el('notice').textContent = message;
  el('notice').classList.remove('hidden');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => el('notice').classList.add('hidden'), 2400);
}
function updateHeader() {
  el('bagCount').textContent = store.bag.reduce((sum,row) => sum + row.qty,0);
  el('saved').querySelector('svg').classList.toggle('fill-rose-500',store.saved.length > 0);
  document.querySelectorAll('[data-heart]').forEach(btn => {
    btn.setAttribute('aria-pressed',String(store.saved.includes(Number(btn.dataset.heart))));
  });
}
async function changeStore(kind,mutate) {
  if(saving){inform('Please wait for the previous change.');return false;}
  const draft=structuredClone(store);
  mutate(draft);
  saving=true;
  try {
    if(signedIn){
      const key=kind==='bag'?'cartVersion':'listVersion';
      const result=await shopRequest(kind,'PUT',kind==='bag' ?
        {bag:draft.bag,version:store[key]} : {saved:draft.saved,version:store[key]});
      draft[key]=result.revision;
    }else localStorage.setItem(storageKey,JSON.stringify(draft));
    store=draft;
    updateHeader();
    return true;
  }catch(error){
    if(el('preview').open) el('preview').close();
    inform(error.message);
    return false;
  }finally{saving=false;}
}
async function saveItem(id) {
  const liked=store.saved.includes(id);
  if(!await changeStore('wishlist',draft=>{
    if(liked) draft.saved=draft.saved.filter(i=>i!==id);
    else draft.saved.push(id);
  }))return;
  inform(liked?'Removed from wishlist':'Saved to wishlist');
  if(el('wishlistPage')) renderWishlist();
}
function prices(p) {
  const original = p.was > p.price ? '<s class="ml-2 text-xs text-zinc-500">'+money(p.was)+'</s>' : '';
  return '<strong class="text-rose-600">'+money(p.price)+'</strong>'+original;
}
function heartButton(p) {
  return `<button data-heart="${p.id}" aria-label="Save ${p.name}" aria-pressed="${store.saved.includes(p.id)}"
    class="rounded-full border bg-white p-2 aria-pressed:text-rose-600 aria-pressed:[&_svg]:fill-rose-500">${heart}</button>`;
}
// Build product cards using the local catalog, never submitted form values.
function drawGrid(items) {
  el('grid').innerHTML = items.map(p => {
    const badge = p.new ? 'NEW' : p.was > p.price ? Math.round(100*(1-p.price/p.was))+'% OFF' : '';
    return `<article class="relative min-w-0">
      <a href="item.html?id=${p.id}" class="group block">
        <div class="overflow-hidden rounded-lg bg-zinc-100">
          <img class="aspect-[3/4] w-full object-cover transition duration-300 group-hover:scale-105" src="${p.image}" alt="${p.color} ${p.name}">
        </div>
        <h3 class="mt-3 truncate text-sm font-medium">${p.name}</h3>
        <p class="mt-1 text-sm">${prices(p)}</p>
      </a>
      ${badge ? '<span class="absolute left-2 top-2 rounded bg-rose-600 px-1.5 py-1 text-[10px] font-bold text-white">'+badge+'</span>' : ''}
      <div class="absolute right-2 top-2">${heartButton(p)}</div>
      <button class="mt-2 w-full rounded border py-2 text-xs font-semibold hover:bg-zinc-100" data-quick="${p.id}" ${p.stock===0?"disabled":""}>${p.stock===0?"Out of stock":"Quick add"}</button>
    </article>`;
  }).join('') || '<p class="col-span-full py-8 text-sm">No matching products. Try a different search or clear your filters.</p>';
}

function showProduct(p,target) {
  const modal = target === el('quick');
  const selected = document.querySelector('#sizes [aria-pressed=true]')?.textContent;
  target.innerHTML = `<div class="grid items-center gap-6 sm:grid-cols-2">
    <img class="mx-auto max-h-[46vh] rounded-lg object-contain sm:max-h-[60vh]" src="${p.image}" alt="${p.name}">
    <div><p class="text-xs uppercase tracking-widest text-zinc-500">${p.category}</p>
      <h1 class="my-3 text-2xl font-bold">${p.name}</h1>
      <p class="mb-4 text-xl">${prices(p)}</p>
      <p class="mb-4 text-sm capitalize">Color · ${p.color}</p>
      <form class="space-y-4">
        <label class="block text-sm">Size<select class="ml-3 rounded border px-4 py-2" name="size">${p.sizes.map(s => '<option '+(s===selected?'selected':'')+'>'+s+'</option>').join('')}</select></label>
        <div class="flex items-center gap-3"><button class="${primary} flex-1" ${p.stock===0?"disabled":""}>${p.stock===0?"Out of stock":"Add to bag"}</button></div>
      </form>
      <div class="mt-3 flex items-center gap-3 text-sm">${heartButton(p)}
      <a class="underline" href="${modal ? 'item.html?id='+p.id : 'cart.html'}">${modal ? 'View full details' : 'View shopping bag'} →</a></div>
      <p class="mt-5 text-xs text-zinc-500">Free shipping from $49 · 30-day returns</p>
    </div></div>`;
  target.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const size = event.currentTarget.elements.size.value;
    if(!await changeStore('bag',draft=>{
    const row = draft.bag.find(r => r.i === p.id && r.size === size && r.color === p.color);
    if (row) row.qty++;
    else draft.bag.push({i:p.id,size,color:p.color,qty:1});
    }))return;
    if (modal) el('preview').close();
    inform('Added to shopping bag');
  };
}
function totals() {
  const subtotal = store.bag.reduce((sum,r)=>sum + Math.round(byProductId(r.i).price*100)*r.qty,0)/100;
  const shipping = subtotal >= 49 || subtotal === 0 ? 0 : 4.99;
  return {subtotal,shipping,total:subtotal+shipping};
}
function totalText() {
  const t=totals();
  return `<p>Subtotal · ${money(t.subtotal)}</p><p>Shipping · ${money(t.shipping)}</p><strong class="block text-lg">Total · ${money(t.total)}</strong>`;
}
function validText(form) {
  for(const field of form.querySelectorAll('input[type=text],textarea')) {
    if(field.value.trim().length < Math.max(1,field.minLength)) {
      el('status').textContent = 'Please complete the highlighted field without extra spaces.';
      field.focus();
      return false;
    }
  }
  return true;
}
readStore();
updateHeader();
document.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if (!button) return;
  if(button.hasAttribute('data-heart')) saveItem(Number(button.dataset.heart));
  if(button.hasAttribute('data-quick')) {
    showProduct(byProductId(button.dataset.quick),el('quick'));
    el('preview').showModal();
  }
});
window.addEventListener('pageshow',event=>{if(event.persisted) location.reload();});
window.addEventListener('storage',event=>{if(event.key===storageKey) location.reload();});

// Keep navigation from outrunning a pending save on slower connections.
document.addEventListener('click',event=>{
  const link=event.target.closest('a');
  if(saving && link) {event.preventDefault();inform('Saving your changes. Try again in a moment.');}
},true);
