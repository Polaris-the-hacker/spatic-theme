import http from 'node:http';
import {readFile} from 'node:fs/promises';
const types={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',woff2:'font/woff2'};
const port=Number(process.env.PORT||4173);
http.createServer(async(req,res)=>{
  const file=req.url.split('?')[0].slice(1)||'index.html';
  const type=types[file.split('.').pop()];
  if(!['GET','HEAD'].includes(req.method)||!type||!/^[-\w]+\.[a-z0-9]+$/.test(file)){res.writeHead(404);return res.end()}
  try{const body=await readFile(new URL(file,import.meta.url));res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; connect-src 'none'; form-action 'none'; base-uri 'none'"});res.end(body)}catch{res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1',()=>console.log(`Spatic http://127.0.0.1:${port}/`));
