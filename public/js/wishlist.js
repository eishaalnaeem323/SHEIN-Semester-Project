el('grid').parentElement.id='wishlistPage';
function renderWishlist(){
  if(store.saved.length) drawGrid(catalog.filter(p=>store.saved.includes(p.id)));
  else el('grid').innerHTML='<p class="col-span-full">Use the heart on any product to save it here. <a href="product.html" class="underline">Browse products</a></p>';
}
renderWishlist();
