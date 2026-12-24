const router=require('express').Router();
const catalog=require('../controllers/catalog');
router.get('/api/products',catalog.list);
router.get('/api/products/:id',catalog.detail);
router.get('/api/status',async(req,res)=>{
  const source=req.app.locals.source;
  res.json({source,productCount:(await catalog.load(source,req.app.locals.shop.inventory)).length});
});
// Keep the familiar page URLs while Express renders EJS files on the server.
const pages={index:'Home',product:'Shop',item:'Item',about:'About',contact:'Contact us',
  cart:'Shopping bag',wishlist:'Wishlist',
  checkout:'Checkout',orders:'My orders'};
for(const [view,title] of Object.entries(pages)){
  const pageScript=({index:'home',product:'products',about:null})[view];
  router.get(view==='index'?['/','/index.html']:'/'+view+'.html',async(req,res)=>{
    const products=await catalog.load(req.app.locals.source,req.app.locals.shop.inventory);
    res.render(view,{title,products,pageScript:pageScript===undefined?view:pageScript});
  });
}
module.exports=router;
