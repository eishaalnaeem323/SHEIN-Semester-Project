// Ask Express for matching names while the user types. Ignore older responses.
let sequence=0;
async function homeSearch(text) {
  const turn=++sequence;
  const query=text.trim();
  el('hero').classList.toggle('hidden',Boolean(query));
  try{
    const response=await fetch('/api/products?q='+encodeURIComponent(query));
    if(!response.ok) throw Error();
    const result=await response.json();
    if(turn!==sequence) return;
    el('heading').textContent=query ? result.count+' results' : 'Trending now';
    drawGrid(result.products);
  }catch{
    if(turn===sequence) el('heading').textContent='Search unavailable. Refresh the page.';
  }
}
searches.forEach(input=>input.oninput=()=>{
  searches.forEach(other=>{if(other!==input) other.value=input.value;});
  homeSearch(input.value);
});
drawGrid(catalog);
