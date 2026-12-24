el('entry').onsubmit=async event=>{
  event.preventDefault();
  const form=event.currentTarget, button=form.querySelector('button');
  if(button.disabled || !validText(form))return;
  button.disabled=true;
  el('status').textContent='Saving message…';
  try{
    await shopRequest('contact','POST',Object.fromEntries(new FormData(form)));
    form.reset();
    el('status').textContent='Thank you. Your message was saved.';
  }catch(error){el('status').textContent=error.message;}
  finally{button.disabled=false;}
};
