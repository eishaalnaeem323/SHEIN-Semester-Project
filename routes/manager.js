const express=require('express');
const {timingSafeEqual}=require('node:crypto');
const catalog=require('../controllers/catalog');
const {options,change}=require('../controllers/manager');
const {Product}=require('../models');

module.exports=function manager(code){
  const router=express.Router();
  let attempts=[];
  router.all('/manager.html',(req,res,next)=>{
    if(!code)return res.status(403).send('Start the shop with START-MANAGER to use this page.');
    if(!res.locals.member)return res.redirect(303,'/login.html');
    res.set('Referrer-Policy','same-origin');
    if(req.method==='POST' && (!/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host) ||
      req.headers.origin!=='http://'+req.headers.host || !req.is('application/x-www-form-urlencoded')))
      return res.sendStatus(403);
    next();
  });
  router.get('/manager.html',async(req,res)=>{
    const {source,shop}=req.app.locals;
    const products=await catalog.load(source,shop.inventory);
    const rows=!res.locals.member.manager ? [] : source==='Atlas' ?
      await Product.find().sort({id:-1}).lean() : [...shop.inventory].reverse();
    const item=rows.find(row=>String(row.id)===req.query.edit);
    const deleting=rows.find(row=>String(row.id)===req.query.remove);
    const flash=res.locals.member.flash;
    delete res.locals.member.flash;
    res.render('manager',{title:'Product management',pageScript:'manager',products,rows,item,deleting,
      adding:req.query.add==='1',options,flash});
  });
  router.post('/manager.html',express.urlencoded({extended:false,limit:'8kb',parameterLimit:24}),async(req,res)=>{
    const member=res.locals.member;
    const back=(message,error=false,query='')=>{
      member.flash={message,error};
      return res.redirect(303,'/manager.html'+query);
    };
    if(req.body.action==='unlock'){
      attempts=attempts.filter(t=>Date.now()-t<60000);
      if(attempts.length>=8)return back('Wait one minute before trying again.',true);
      attempts.push(Date.now());
      const value=String(req.body.code||'').trim().toLowerCase();
      if(!/^[0-9a-f]{12}$/.test(value)||!timingSafeEqual(Buffer.from(value),Buffer.from(code)))
        return back('Use the current 12-character code in the server window.',true);
      member.manager=true;
      return back('Product management unlocked for this session.');
    }
    if(!member.manager)return res.sendStatus(403);
    if(req.body.action==='lock'){
      delete member.manager;
      return res.redirect(303,'/account.html');
    }
    try{
      const result=await change(req.app.locals.shop,req.app.locals.source==='Atlas',req.body);
      return back('Product '+result+'.');
    }catch(err){
      return back(err.display?err.message:'Could not save. Refresh and check the catalog before retrying.',true);
    }
  });
  return router;
};
