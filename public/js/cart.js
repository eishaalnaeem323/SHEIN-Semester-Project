function renderBag(){
  if(!store.bag.length){
    el('content').innerHTML='<p class="mb-5">Your shopping bag is empty.</p><a class="'+primary+'" href="product.html">Browse products</a>';
    return;
  }
  el('content').innerHTML=store.bag.map((row,index)=>{
    const p=byProductId(row.i);
    return `<article class="flex items-center gap-4 border-b py-4">
      <img src="${p.image}" alt="${p.name}" class="w-20 rounded md:w-28">
      <div class="min-w-0 flex-1">
        <a href="item.html?id=${p.id}" class="font-semibold hover:underline">${p.name}</a>
        <p class="variant my-2 text-sm capitalize"></p>
        <strong>${money(p.price*row.qty)}</strong>
        <div class="mt-2 flex flex-wrap items-center gap-2">
          <button aria-label="Decrease quantity" class="${small}" data-row="${index}" data-change="-1">−</button>
          <span>${Number(row.qty)}</span>
          <button aria-label="Increase quantity" class="${small}" data-row="${index}" data-change="1">+</button>
          <button class="text-sm underline" data-row="${index}" data-change="0">Remove</button>
        </div>
      </div></article>`;
  }).join('')+'<section class="mt-6 space-y-3 rounded-lg bg-stone-100 p-6">'+totalText()+'<a class="'+primary+'" href="checkout.html">Checkout →</a></section>';
  document.querySelectorAll('.variant').forEach((label,i)=>{
    const row=store.bag[i];
    label.textContent=row.color+' · Size '+row.size;
  });
}
el('content').onclick=async event=>{
  const b=event.target.closest('[data-row]');
  if(!b)return;
  const i=Number(b.dataset.row), change=Number(b.dataset.change);
  if(await changeStore("bag",draft=>{
  if(!change || draft.bag[i].qty+change<1)draft.bag.splice(i,1);
  else draft.bag[i].qty+=change;
  })) renderBag();
};
renderBag();
