const express = require('express');
const {randomBytes, scrypt, timingSafeEqual} = require('node:crypto');
const derive = require('node:util').promisify(scrypt);
const {User} = require('../models');
const catalog = require('../controllers/catalog');
const token = () => randomBytes(32).toString('hex');
const lifetime = 2 * 60 * 60 * 1000;

async function digest(password, salt) {
  return derive(password, salt, 64, {N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024});
}

module.exports = function accounts(source) {
  const router = express.Router();
  const sessions = new Map();
  const samples = new Map();
  let attempts = [];
  const atlas = source === 'Atlas';
  const cookie = {httpOnly:true, sameSite:'strict', path:'/'};
  router.use(async (req,res,next) => {
    const key = /(?:^|;\s*)shopSession=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
    for (const [id, session] of sessions) {
      if (session.expires <= Date.now()) sessions.delete(id);
    }
    req.sessionKey = key;
    res.locals.managerEnabled = Boolean(req.app.locals.managerEnabled);
    res.locals.member = sessions.get(key)?.member || null;
    res.locals.shopping = res.locals.member && req.method==="GET" && (req.path==="/" || req.path.endsWith(".html")) ? await req.app.locals.shop.state(res.locals.member.id,req.path==="/orders.html") : null;
    res.set('Cache-Control','no-store');
    next();
  });

  async function page(res, view, message='', status=200) {
    // Preserve the origin for same-site form posts while keeping external referrers private.
    res.set('Referrer-Policy','same-origin');
    const title = {login:'Sign in',register:'Create account',account:'My account'}[view];
    res.status(status).render(view,{products:await catalog.load(source,res.app.locals.shop.inventory),title,message,
      pageScript:view==='account'?null:view});
  }
  router.get('/account.html',(req,res)=>res.locals.member ?
    page(res,'account') : res.redirect('/login.html'));
  for (const view of ['login','register']) {
    router.get('/'+view+'.html',(req,res)=>res.locals.member ?
      res.redirect('/account.html') : page(res,view));
  }

  // Only accept form submissions from this local storefront.
  router.post(['/login.html','/register.html','/logout'],(req,res,next)=>{
    const origin = 'http://' + req.headers.host;
    if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin) ||
        req.headers.origin !== origin || !req.is('application/x-www-form-urlencoded'))
      return res.sendStatus(403);
    next();
  }, express.urlencoded({extended:false,limit:'4kb',parameterLimit:8}), async(req,res)=>{
    if (req.path === '/logout') {
      sessions.delete(req.sessionKey);
      res.clearCookie('shopSession',cookie);
      return res.redirect(303,'/login.html');
    }
    if (res.locals.member) return res.redirect(303,'/account.html');
    const register = req.path === '/register.html';
    const fail = (message,status=400)=>page(res,register?'register':'login',message,status);
    attempts = attempts.filter(time=>time>Date.now()-60000);
    if(attempts.length>=15) return fail('Please wait one minute and try again.',429);
    attempts.push(Date.now());
    const field = key => typeof req.body[key]==='string' ? req.body[key] : '';
    const email = field('email').trim().toLowerCase();
    const name = field('fullName').trim();
    const password = field('password');
    if(email.length>120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return fail('Enter a valid email address.');
    if(password.length<8 || password.length>80 || !password.trim())
      return fail('Use a password of 8 to 80 characters.');
    if(register) {
      if(name.length<2 || name.length>80) return fail('Enter a name of 2 to 80 characters.');
      if(password!==field('confirm')) return fail('Passwords do not match.');
    }
    let user;
    try {
      if(register) {
        const salt = token();
        const hash = await digest(password,salt);
        const record = {name,email,passwordHash:salt+':'+hash.toString('hex')};
        if(atlas) user = await User.create(record);
        else {
          if(samples.has(email)) return fail('Email already in use. Try signing in.',409);
          user = {...record,_id:token()};
          samples.set(email,user);
        }
      } else {
        user = atlas ? await User.findOne({email}).select('+passwordHash').lean() : samples.get(email);
        const pair = /^([a-f0-9]{64}):([a-f0-9]{128})$/.exec(user?.passwordHash || '');
        const hash = await digest(password,pair?.[1] || token());
        if(!pair || !timingSafeEqual(hash,Buffer.from(pair[2],'hex')))
          return fail('Email or password is incorrect.',401);
      }
    } catch(error) {
      if(error.code===11000) return fail('Email already in use. Try signing in.',409);
      return fail('Database unavailable. Check Atlas access and try again.',503);
    }
    const id = token();
    const member = {id:String(user._id),name:user.name,email:user.email};
    sessions.set(id,{member,expires:Date.now()+lifetime});
    res.cookie('shopSession',id,{...cookie,maxAge:lifetime});
    res.redirect(303,'/account.html');
  });
  return router;
};
