el('entry').addEventListener('submit',event=>{
  const form=event.currentTarget;
  if(form.elements.password.value!==form.elements.confirm.value){
    event.preventDefault();
    el('status').textContent='Passwords do not match.';
    form.elements.confirm.focus();
    return;
  }
  form.querySelector('button').disabled=true;
  el('status').textContent='Creating your account…';
});
window.addEventListener('pageshow',()=>{ el('entry').querySelector('button').disabled=false; });
