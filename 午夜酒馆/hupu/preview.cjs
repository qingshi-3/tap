// Loopback only. / serves the unmodified build, /test runs the offline reward scenarios.
// Run on a fresh port so test progress never shares storage with real players.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const read = f => fs.readFileSync(path.join(__dirname,'dist',f));
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css',
  '.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server = http.createServer((req,res) => {
  const url = new URL(req.url,'http://127.0.0.1');
  const testing = url.pathname === '/test';
  const fixture = ['/qa/v14Meta.js','/qa/packReveal.js'].includes(url.pathname);
  const file = url.pathname === '/' || testing ? 'index.html' : url.pathname.slice(1).replace(/^qa\//,'js/');
  if (!/^[\w./-]+$/.test(file) || file.includes('..') || !types[path.extname(file)]) return res.writeHead(404).end();
  try {
    let data = read(file);
    if (testing) {
      const tests = fs.readFileSync(path.join(__dirname,'test-game.js'),'utf8');
      data = data.toString().replace('</head>', () => '<script>'+tests+'</script></head>')
        .replaceAll('hupu_queen_', 'qa_queen_')
        .replace('./js/v14Meta.js','./qa/v14Meta.js').replace('./js/packReveal.js','./qa/packReveal.js');
    }
    if (fixture) data = data.toString().replaceAll('hupu_queen_', 'qa_queen_');
    res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-store'});
    res.end(data);
  } catch(err) { console.error('Missing',file); res.writeHead(404).end(); }
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
