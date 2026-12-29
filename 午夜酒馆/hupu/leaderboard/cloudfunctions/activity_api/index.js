const http = require("http");
const zlib = require("zlib");
const tcb = require("@cloudbase/node-sdk");

const app = tcb.init({
  env: process.env.CLOUDBASE_ENV_ID || process.env.TCB_ENV,
  accessKey: process.env.COLORBOX__ACCESS_KEY
});
function apiPath(req) {
  const pathname = new URL(req.url, "http://localhost").pathname || "/";
  return pathname.replace(/^\/api(?=\/|$)/, "") || "/";
}

function readPuid(req) {
  const raw = req.headers["x-cloudbase-context"];
  if (!raw) {
    const err = new Error("请先登录");
    err.statusCode = 401;
    throw err;
  }
  let buf = Buffer.from(String(raw).trim(), "base64");
  if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
    buf = zlib.gunzipSync(buf);
  }
  const context = JSON.parse(buf.toString("utf8"));
  const puid = context.customUserId || context.userId || context.uid;
  if (!puid) {
    const err = new Error("请先登录");
    err.statusCode = 401;
    throw err;
  }
  return String(puid);
}

async function getRdbServiceToken() {
  const credential = await app.auth().getClientCredential();
  if (typeof credential === "string" && credential.trim()) return credential.trim();
  if (credential && typeof credential.access_token === "string" && credential.access_token.trim()) {
    return credential.access_token.trim();
  }
  const accessKey = process.env.COLORBOX__ACCESS_KEY;
  if (accessKey && accessKey.trim()) return accessKey.trim();
  throw new Error("数据库服务凭据不可用");
}

// Only the gateway supplies identity. Never take a player id or a computed score from the game.
async function weekly(params) {
  const env = process.env.CLOUDBASE_ENV_ID || process.env.TCB_ENV;
  const token = await getRdbServiceToken();
  const result = await fetch('https://' + env + '.api.tcloudbasegateway.com/v1/rdb/rest/rpc/queen_weekly', {
    method:'POST', headers:{Authorization:'Bearer ' + token, 'X-Db-Instance':'default',
      'Accept-Profile':'public','Content-Profile':'public','Content-Type':'application/json'},
    body:JSON.stringify(params), signal:AbortSignal.timeout(6500)
  });
  if (!result.ok) throw Error('rpc '+result.status);
  const data = await result.json();
  const payload = (Array.isArray(data) ? data[0] : data)?.payload;
  if (!payload) throw Error('RPC response');
  return payload;
}

// Limit short bursts without penalizing a whole queued eight-chapter run.
const traffic=new Map();
function limited(user){
  const now=Date.now();
  let bucket=traffic.get(user);
  if(!bucket || bucket.until<=now){
    if(traffic.size>=4096)traffic.delete(traffic.keys().next().value);
    bucket={until:now+10000,count:0};
    traffic.set(user,bucket);
  }
  return ++bucket.count>24;
}

async function handle(req,res) {
  function send(status,data=null,message='ok') {
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
      'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization'});
    res.end(JSON.stringify({code:status===200?0:status,message,data}));
  }
  try {
    if(req.method==='OPTIONS')return send(204);
    const path=apiPath(req);
    if(req.method==='GET' && path==='/health')return send(200,{service:'weekly'});
    const read=req.method==='GET' && ['/leaderboard','/leaderboard/me'].includes(path);
    const write=req.method==='POST' && path==='/leaderboard/submit';
    if(!read && !write)return send(404,null,'路径不存在');
    let user;
    try { user=readPuid(req); } catch {return send(401,null,'请先登录虎扑');}
    if(limited(user))return send(429,null,'请求频繁，请稍后刷新');
    const args={p_user:user,p_action:'read',p_run:null,p_chapters:0,p_peak:0};
    if(write){
      let source='';
      for await(const chunk of req){source+=chunk;if(source.length>1024)return send(413,null,'请求过长');}
      let event;
      try{event=JSON.parse(source);}catch{return send(400,null,'格式错误');}
      const {action,run,chapters,peak}=event||{};
      if(!['start','chapter','submit'].includes(action) || typeof run!=='string' ||
        !/^run_\d{13}_[a-z0-9]{4}$/.test(run) || !Number.isInteger(chapters) ||
        chapters<(action==='start'?0:1) || chapters>(action==='start'?0:8) ||
        !Number.isInteger(peak) || peak<0 || peak>9999 || Object.keys(event).length!==4)
        return send(400,null,'战绩格式有误');
      Object.assign(args,{p_action:action,p_run:run,p_chapters:chapters,p_peak:peak});
    }
    const data=await weekly(args);
    if(data.error)return send(409,null,data.error);
    send(200,path==='/leaderboard/me'?data.me:data);
  } catch(error){
    console.error('weekly request failed',error.name);
    send(503,null,'周榜服务繁忙，请稍后刷新');
  }
}
if(require.main===module)http.createServer(handle).listen(Number(process.env.PORT||9000),'0.0.0.0');
module.exports={handle};
