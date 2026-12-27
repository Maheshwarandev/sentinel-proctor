// Start a loopback-only demo with a separate MongoDB process and disposable identities.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {randomUUID}=require('node:crypto');
const {pathToFileURL}=require('node:url');
const {spawn}=require('node:child_process');
const mongoose=require('mongoose');
const bcrypt=require('bcryptjs');
const testProviders=process.argv.includes('--test-providers');
const offset=testProviders?1:0;
const host='127.0.0.1', apiPort=5005+offset, uiPort=5178+offset, dbPort=57505+offset;
const client='http://'+host+':'+uiPort;
const dbPath=fs.mkdtempSync(path.join(os.tmpdir(),'sentinel-demo-'));
const executable=process.env.MONGOD_PATH || (process.platform==='win32' ?
  'C:/Program Files/MongoDB/Server/8.3/bin/mongod.exe':'mongod');
let web,api,closing=false;
const mongo=spawn(executable,['--bind_ip',host,'--port',String(dbPort),'--dbpath',dbPath,
  '--wiredTigerCacheSizeGB','0.25','--logpath',path.join(dbPath,'mongo.log')],{windowsHide:true,stdio:'ignore'});
async function stop(code=0) {
  if(closing)return;
  closing=true;
  await web?.close();
  api?.kill();
  try {
    const admin=mongoose.connection.db?.admin();
    if(admin && (await admin.serverStatus()).pid===mongo.pid)await admin.command({shutdown:1,force:true,timeoutSecs:1});
  } catch { /* A shutdown closes the Mongo connection. */ }
  await mongoose.disconnect();
  if(mongo.exitCode===null)mongo.kill();
  process.exit(code);
}
mongo.on('error',e=>{console.error('MongoDB startup failed',e.code);stop(1);});
mongo.on('exit',()=>{if(!closing)stop(1);});
for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>stop());

async function start(){
  for(const key of Object.keys(process.env))if(/^(GEMINI_|TELEGRAM_|DIGEST_|VITE_|PUBLIC_URL|TUNNEL_URL|RENDER_EXTERNAL_URL)/.test(key))delete process.env[key];
  Object.assign(process.env,{NODE_ENV:'development',RBC_REVIEW:'1',RBC_BIND:host,PORT:String(apiPort),CLIENT_URL:client,
    JWT_SECRET:randomUUID()+randomUUID(),PROCTOR_API_ORIGIN:'http://'+host+':'+apiPort,
    MONGO_URI:'mongodb://'+host+':'+dbPort+'/sentinel_review'});
  await mongoose.connect(process.env.MONGO_URI,{serverSelectionTimeoutMS:14000});
  if ((await mongoose.connection.db.admin().serverStatus()).pid!==mongo.pid)throw Error('Unexpected database');
  const {User}=await import('./src/models/User.js');
  const identities=new Map();
  for (const [id,name] of [['supervisor','Supervisor'],['anu','Anu'],['bala','Bala']]) {
    const email=id+'@rbc.invalid', password=randomUUID();
    await User.create({name,role:id==='supervisor'?'admin':'brother',email,password:await bcrypt.hash(password,12)});
    identities.set(id,{email,password});
  }
  delete process.env.RBC_SIMULATED_PROVIDERS;
  const args=['src/server.js'];
  if(testProviders){
    Object.assign(process.env,{GEMINI_API_KEY:'local-test-gemini',TELEGRAM_BOT_TOKEN:'111111:local-test-telegram-token',
      TELEGRAM_CHAT_ID:'-123456789',RBC_SIMULATED_PROVIDERS:'1'});
    args.unshift('--import','./test-support/providerFixtures.js');
  }
  api=spawn(process.execPath,args,{cwd:__dirname,windowsHide:true,stdio:['ignore','ignore','inherit']});
  api.on('exit',()=>{if(!closing)stop(1)});
  for(let i=0;i<80;i++){
    const health=await fetch(process.env.PROCTOR_API_ORIGIN+'/api/health').catch(()=>null);
    if(health?.ok)break;
    if(i===79)throw Error('API failed to start');
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  const root=path.resolve(__dirname,'../frontend');
  process.chdir(root);
  const {createServer}=await import(pathToFileURL(path.join(root,'node_modules/vite/dist/node/index.js')).href);
  web=await createServer({root,envDir:false,cacheDir:path.join(dbPath,'vite'),
    define:{'import.meta.env.VITE_RBC_REVIEW':'true'},
    server:{host,port:uiPort,strictPort:true,cors:false},
    plugins:[{name:'review-sign-in',configureServer(vite){
      vite.middlewares.use(async(req,res,next)=>{
        if(req.headers.host!==host+':'+uiPort || (req.headers.origin && req.headers.origin!==client)){
          res.writeHead(403);return res.end();
        }
        if(!req.url.startsWith('/review-login/'))return next();
        const credentials=identities.get(req.url.slice('/review-login/'.length));
        if(req.method!=='POST'||!credentials||req.headers.origin!==client){res.writeHead(403);return res.end();}
        try{
          const result=await fetch(process.env.PROCTOR_API_ORIGIN+'/api/auth/login',{
            method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(credentials)});
          const cookie=result.headers.get('set-cookie');
          if(cookie)res.setHeader('Set-Cookie',cookie);
          res.writeHead(result.status,{'Content-Type':'application/json','Cache-Control':'no-store'});
          res.end(await result.text());
        }catch{res.writeHead(503);res.end();}
      });
    }}]});
  await web.listen();
  console.log('Sentinel review ready at '+client);
  if(testProviders){
    const tests=spawn(process.execPath,[path.join(root,'node_modules/@playwright/test/cli.js'),
      'test','--grep','provider workflow','--timeout=180000'],{cwd:root,windowsHide:true,stdio:'inherit',
        env:{...process.env,GEMINI_API_KEY:'',TELEGRAM_BOT_TOKEN:'',TELEGRAM_CHAT_ID:'',MONGO_URI:'',JWT_SECRET:''}});
    tests.once('exit',code=>stop(code??1));
    tests.once('error',()=>stop(1));
  }
}
start().catch(error=>{console.error('Review unavailable',error.message);stop(1);});
