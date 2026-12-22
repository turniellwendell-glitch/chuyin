const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(req.method!=='GET'){res.writeHead(405);return res.end();}
 if(u.pathname==='/' || u.pathname==='/index.html'){
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return fs.createReadStream(path.join(__dirname,'index.html')).pipe(res);
 }
 if(u.pathname!=='/api/search'){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
 const q=(u.searchParams.get('q')||'').trim().slice(0,200);
 if(!q){res.writeHead(400);return res.end(JSON.stringify({error:'Missing query'}));}
 if(!process.env.SEARXNG_URL){res.writeHead(503);return res.end(JSON.stringify({error:'Search not configured'}));}
 try{
  const base=process.env.SEARXNG_URL.replace(/\/+$/,'');
  const target=new URL(base+'/search');
  target.searchParams.set('q',q);target.searchParams.set('format','json');target.searchParams.set('engines','duckduckgo');
  const r=await fetch(target,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(9000)});
  if(!r.ok)throw Error('Search unavailable');
  const data=await r.json();
  const results=(data.results||[]).slice(0,30).map(x=>({title:x.title,url:x.url,description:x.content||''}));
  res.end(JSON.stringify({results}));
 }catch(e){res.writeHead(502);res.end(JSON.stringify({error:'Search unavailable'}));}
}).listen(process.env.PORT||3000);
