// All filters share one rendering function. The catalog itself stays in its original order.
const swatches={black:'bg-black',white:'bg-white',pink:'bg-rose-400',blue:'bg-blue-500',green:'bg-green-700',yellow:'bg-yellow-300',gray:'bg-gray-400',beige:'bg-[#d8ccba]'};
let size='',color='';
const categories=['dresses','tops','bottoms','outerwear','shoes'];
el('categories').innerHTML=categories.map(c=>`<label class="block cursor-pointer capitalize"><input class="mr-2 accent-rose-500" type="checkbox" value="${c}">${c}</label>`).join('');
const boxes=[...el('categories').querySelectorAll('input')];
boxes.forEach(box=>box.checked=box.value===params.get('category'));
el('sizes').innerHTML=['XS','S','M','L','XL'].map(s=>`<button class="rounded border px-2 py-2 aria-pressed:bg-rose-600 aria-pressed:text-white" data-size="${s}">${s}</button>`).join('');
el('colors').innerHTML=Object.entries(swatches).map(([c,bg])=>`<button class="${bg} h-7 w-7 rounded-full border aria-pressed:ring-2 aria-pressed:ring-black aria-pressed:ring-offset-2" data-color="${c}" aria-label="${c}" title="${c}"></button>`).join('');
const sizes=document.querySelectorAll('[data-size]');
const colors=document.querySelectorAll('[data-color]');
function filterProducts() {
  const query=searches[0].value.trim().toLowerCase();
  const active=boxes.filter(b=>b.checked).map(b=>b.value);
  const max=Number(el('price').value);
  const items=catalog.filter(p=>p.name.toLowerCase().includes(query)
    && (!active.length || active.includes(p.category))
    && (!size || p.sizes.includes(size))
    && (!color || p.color===color)
    && (max===100 || p.price<=max));
  switch(el('sort').value) {
    case 'low': items.sort((a,b)=>a.price-b.price); break;
    case 'high': items.sort((a,b)=>b.price-a.price); break;
    case 'new': items.sort((a,b)=>Number(b.new)-Number(a.new)); break;
  }
  el('count').textContent=items.length+(items.length===1?' item found':' items found');
  el('amount').textContent='$'+max+(max===100?'+':'');
  el('chosen').textContent=color;
  sizes.forEach(b=>b.setAttribute('aria-pressed',String(size===b.dataset.size)));
  colors.forEach(b=>b.setAttribute('aria-pressed',String(color===b.dataset.color)));
  drawGrid(items);
}
searches.forEach(input=>{
  input.value=params.get('q')||'';
  input.form.onsubmit=e=>{e.preventDefault();filterProducts();};
  input.oninput=()=>{
    searches.forEach(other=>{if(other!==input)other.value=input.value;});
    filterProducts();
  };
});
sizes.forEach(b=>b.onclick=()=>{size=size===b.dataset.size?'':b.dataset.size;filterProducts();});
colors.forEach(b=>b.onclick=()=>{color=color===b.dataset.color?'':b.dataset.color;filterProducts();});
boxes.forEach(b=>b.onchange=filterProducts);
el('price').oninput=filterProducts;
el('sort').onchange=filterProducts;
if(params.has('new')) el('sort').value='new';
el('toggle').onclick=()=>{
  const closed=el('filters').classList.toggle('hidden');
  el('toggle').textContent=closed?'Show filters':'Hide filters';
  el('toggle').setAttribute('aria-expanded',String(!closed));
};
el('clear').onclick=()=>{
  boxes.forEach(b=>b.checked=false);
  searches.forEach(input=>input.value='');
  size=''; color='';
  el('sort').value='';
  el('price').value='100';
  filterProducts();
};
filterProducts();
