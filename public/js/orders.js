if(store.orders.length && params.get('placed')===(signedIn?store.orders[0].id:'1')) el('content').innerHTML='<p role="status" class="mb-4 bg-green-50 p-4 text-green-900">Demo order placed. No payment was taken.</p>';
if(!store.orders.length) el('content').innerHTML='<p>No demo orders yet. <a class="underline" href="product.html">Shop now</a></p>';
store.orders.forEach((order,i)=>{
  const box=document.createElement('article');
  box.className='mb-4 space-y-2 rounded border p-5';
  const heading=document.createElement('h2');
  heading.className='font-bold';
  heading.textContent='Order #'+(order.id?.slice(-8) || store.orders.length-i)+' · '+(order.status || 'pending')+' · '+new Date(order.date).toLocaleString();
  box.append(heading);
  order.items.forEach(row=>{
    const line=document.createElement('p');
    line.textContent=(row.name || byProductId(row.i)?.name || "Unavailable product")+' · '+row.size+' · '+row.color+' × '+row.qty+(row.unitPrice!=null?' · '+money(row.qty*row.unitPrice):'');
    box.append(line);
  });
  const total=document.createElement('strong');
  total.className='block border-t pt-3';
  total.textContent='Shipping '+money(order.shipping)+' · Total '+money(order.total);
  box.append(total);
  el('content').append(box);
});
