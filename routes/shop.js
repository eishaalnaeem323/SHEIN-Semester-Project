const express=require('express');
module.exports=function(shop) {
  const router=express.Router();
  router.use(express.json({limit:'24kb'}));
  router.use((req,res,next)=>{
    const member=res.locals.member;
    if(!member && req.path!=='/contact') return res.status(401).json({error:'Please sign in again.'});
    if(req.method!=='GET' && (req.headers.origin!=='http://'+req.headers.host ||
        !/^((127\.0\.0\.1)|localhost):\d+$/.test(req.headers.host) ||
        !req.is('application/json') || req.get('X-Shop-Member')!==(member?.id||'guest')))
      return res.status(403).json({error:'Reload this page before continuing.'});
    req.customer=member?.id;
    next();
  });
  router.get('/',async(req,res)=>res.json(await shop.state(req.customer,true)));
  for(const kind of ['bag','wishlist']){
    router.put('/'+kind,async(req,res)=>res.json(await shop.save(req.customer,req.body||{},kind==='bag')));
  }
  router.post('/checkout',async(req,res)=>res.status(201).json(await shop.checkout(req.customer,req.body||{})));
  router.post('/contact',async(req,res)=>res.status(201).json(await shop.contact(req.customer,req.body||{})));
  router.use((err,req,res,next)=>{
    if(err.shopStatus) return res.status(err.shopStatus).json({error:err.message});
    if(err.code===11000) return res.status(409).json({error:'Data changed. Please refresh.'});
    res.status(503).json({error:'Unable to confirm the change. Refresh and check your account.'});
  });
  return router;
};
