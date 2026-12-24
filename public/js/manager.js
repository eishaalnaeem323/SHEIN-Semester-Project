const inventorySearch=el('inventorySearch');
if(inventorySearch){
  const rows=document.querySelectorAll('[data-inventory]');
  inventorySearch.oninput=()=>{
    let count=0;
    for(const row of rows){
      const match=row.dataset.inventory.toLowerCase().includes(inventorySearch.value.toLowerCase().trim());
      row.classList.toggle('hidden',!match);
      if(match)count++;
    }
    el('noMatches').hidden=count>0;
  };
}
const photo=el('photo');
if(photo){
  photo.onchange=()=>{
    el('photoPreview').src=photo.value;
    el('productColor').value=photo.selectedOptions[0].dataset.color;
  };
  const form=el('productForm');
  form.addEventListener('submit',event=>{
    if(!form.querySelector('input[name=sizes]:checked')){
      event.preventDefault();
      inform('Choose at least one size.');
    }else if(form.elements.was.value && Number(form.elements.was.value)<Number(form.elements.price.value)){
      event.preventDefault();
      inform('Check the original price.');
    }
  });
}
