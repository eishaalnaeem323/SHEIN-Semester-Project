if(!store.bag.length) {
  el('entry').hidden=true;
  el('status').innerHTML='Your bag is empty. <a class="underline" href="product.html">Shop now</a>';
}else{
  store.bag.forEach(row=>{
    const line=document.createElement('p');
    line.textContent=(byProductId(row.i)?.name || "Unavailable product")+' · '+row.size+' × '+row.qty;
    el('summary').append(line);
  });
  el('summary').insertAdjacentHTML('beforeend',totalText());
}
el('entry').onsubmit=async event=>{
  event.preventDefault();
  const form=event.currentTarget, button=form.querySelector('button');
  if(button.disabled || !store.bag.length || !validText(form))return;
  button.disabled=true;
  el('status').textContent='Placing order…';
  try{
    if(signedIn){
      const result=await shopRequest('checkout','POST',{
        ...Object.fromEntries(new FormData(form)),version:store.cartVersion,
        totalCents:Math.round(totals().total*100)
      });
      location.replace('orders.html?placed='+encodeURIComponent(result.id));
    }else{
      const order={date:new Date().toISOString(),items:store.bag,...totals(),status:'pending'};
      localStorage.setItem(storageKey,JSON.stringify({...store,orders:[order,...store.orders],bag:[]}));
      location.replace('orders.html?placed=1');
    }
  }catch(error){
    el('status').textContent=error.message+' Check My orders before retrying.';
    button.disabled=false;
  }
};
