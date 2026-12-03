// Petit serveur statique avec repli SPA, port 8081 (origine autorisée par le CORS du back-end).
const http=require('http'),fs=require('fs'),path=require('path');
const root=process.argv[2],port=+process.argv[3]||8081;
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.ttf':'font/ttf','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.wav':'audio/wav'};
http.createServer((q,r)=>{let p=path.join(root,decodeURIComponent(q.url.split('?')[0]));
 if(!p.startsWith(root)||!fs.existsSync(p)||fs.statSync(p).isDirectory())p=path.join(root,'index.html');
 r.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Accept-Ranges':'bytes'});fs.createReadStream(p).pipe(r)}).listen(port);
