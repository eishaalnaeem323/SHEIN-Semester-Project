el('entry').addEventListener('submit',event=>{
  event.currentTarget.querySelector('button').disabled=true;
  el('status').textContent='Signing in…';
});
window.addEventListener('pageshow',()=>{ el('entry').querySelector('button').disabled=false; });
