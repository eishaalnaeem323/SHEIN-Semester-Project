const item = byProductId(params.get('id') ?? 4);
if (item) {
  showProduct(item,el('item'));
} else {
  el('item').textContent = 'Product unavailable. Please choose another style.';
}
const others = catalog.filter(p => p.id !== item?.id);
others.sort((a,b)=>Number(b.category===item?.category)-Number(a.category===item?.category));
drawGrid(others.slice(0,4));
