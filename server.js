let step='configuration';
const express=require('express');
const helmet=require('helmet');
const mongoose=require('mongoose');
const path=require('node:path');
const fs=require('node:fs');
const catalog=require('./controllers/catalog');
function createApp(source='Local',managerCode=null){
  const app=express();
  app.locals.source=source;
  app.locals.managerEnabled=Boolean(managerCode);
  app.locals.shop=require("./controllers/shop")(source);
  app.set('view engine','ejs');
  app.set('views',path.join(__dirname,'views'));
  app.use(helmet({contentSecurityPolicy:{directives:{upgradeInsecureRequests:null}}}));
  app.use(express.static(path.join(__dirname,'public')));
  app.use(require('./routes/accounts')(source));
  app.use(require('./routes/manager')(managerCode));
  app.use('/api/shop',require('./routes/shop')(app.locals.shop));
  app.use(require('./routes'));
  app.use((err,req,res,next)=>{
    res.status(503).send('Cannot load the shop. Check the catalog fields and database connection.');
  });
  return app;
}
async function start(){
  const config=path.join(__dirname,'.env');
  const source=fs.existsSync(config)?'Atlas':'Local';
  if(process.argv.includes("--atlas") && source!=="Atlas"){console.error('CHECK FILE - Missing .env beside server.js.');process.exit(1);}
  if(source==='Atlas'){
    process.loadEnvFile(config);
    for(const key of ['ATLAS_HOST','DB_USER','DB_PASSWORD']){
      if(!process.env[key]?.trim()) {
        console.error('CHECK EMPTY - Fill in '+key+' in .env and save it.');
        process.exit(1);
      }
    }
    if(process.env.DB_USER==='shop_reader'){
      console.error('CHECK READER - Use shop_app and its matching password in .env for this project.');
      process.exit(1);
    }
    const {ATLAS_HOST,DB_USER,DB_PASSWORD}=process.env;
    if(!/^[a-z0-9-]+\.[a-z0-9-]+\.mongodb\.net$/i.test(ATLAS_HOST||'')||!DB_USER||!DB_PASSWORD)
      throw Error('Check configuration');
    step='connecting to Atlas';
    await mongoose.connect('mongodb+srv://'+ATLAS_HOST+'/shein_db',{
      user:DB_USER,pass:DB_PASSWORD,authSource:'admin',serverSelectionTimeoutMS:12000,
      autoCreate:false,autoIndex:false
    });
  }
  step="checking account indexes";
  if(source==="Atlas") await require("./models").User.collection.createIndex({email:1},{unique:true});
  if(source==="Atlas") for (const model of ["Cart","Wishlist"]) await require("./models")[model].collection.createIndex({userId:1},{unique:true});
  if(source==='Atlas') await require('./models').Product.collection.createIndex({id:1},{unique:true});
  step='reading products';
  const count=(await catalog.load(source)).length;
  step="starting Express";
  const code=process.argv.includes('--manager') ? require('node:crypto').randomBytes(6).toString('hex') : null;
  const server=createApp(source,code).listen(3000,'127.0.0.1');
  server.once('listening',()=>{
    console.log(source+' | '+count+' products');
    if(code) console.log('Private manager code (keep this private)   '+code);
    console.log('Open http://127.0.0.1:3000 in your browser. Keep this window open.');
    if(process.argv.includes('--open')&&process.platform==='win32')
      require('node:child_process').exec('start "" http://127.0.0.1:3000');
  });
  server.on('error',()=>{ console.error('Port 3000 unavailable. Close the previous server with Ctrl+C.');process.exit(1); });
}

function explain(error){
  const msg=String(error?.message||'');
  const code=error?.code;
  // Report only predefined messages. Never print raw exceptions, URIs or environment values.
  if(step==='configuration') return 'CONFIG - Check ATLAS_HOST in .env. Copy only the hostname from the old working project. Use Node 24.';
  if(code===18 || /authentication failed|bad auth|auth failed/i.test(msg))
    return 'AUTH - Atlas rejected the database login. Check the shop_app password in .env.';
  if(code===13 || /not authori[sz]ed|unauthorized/i.test(msg))
    return 'ACCESS - Check the shop_app readWrite privilege on shein_db in Atlas.';
  if(code===11000 || /E11000/.test(msg))
    return 'INDEX - Duplicate or missing email or userId values. Keep your data and report this code.';
  if([85,86].includes(code)) return 'INDEX - An existing index conflicts with a required index. Keep the existing data.';
  if(/querySrv|queryTxt|ENOTFOUND|EAI_AGAIN|ENODATA/i.test(msg))
    return 'DNS - Compare ATLAS_HOST with your old working file and check the internet connection.';
  if(/certificate|TLS|SSL/i.test(msg)) return 'TLS - Check the computer date, time and connection.';
  if(step==='connecting to Atlas') return 'NETWORK - Check the Atlas cluster status, current IP access and internet connection.';
  if(msg==='Invalid catalog data') return 'PRODUCT - A product has an unexpected field or format.';
  return 'OTHER - Report the step and numeric code if present.';
}
if(require.main===module) start().catch(error=>{
  console.error('Stopped while '+step+'.');
  console.error('CHECK '+explain(error));
  if(Number.isInteger(error?.code)) console.error('Database code '+error.code);
  process.exit(1);
});
module.exports=createApp;
