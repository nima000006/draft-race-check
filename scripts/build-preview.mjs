import {readFile,writeFile} from 'node:fs/promises';
const html=await readFile('dist/index.html','utf8');
const jsPath=html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
const cssPath=html.match(/href="(\/assets\/[^"]+\.css)"/)?.[1];
if(!jsPath||!cssPath)throw new Error('Build assets are missing');
const [js,css,offline]=await Promise.all([readFile('dist'+jsPath,'utf8'),readFile('dist'+cssPath,'utf8'),readFile('scripts/offline-runtime.js','utf8')]);
const escapeScript=s=>s.replace(/<\/script/ig,'<\\/script');
const output=html.replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/,'')
  .replace(/<link[^>]+rel="stylesheet"[^>]+>/,()=>'<style>'+css+' .offline-banner{margin:0;padding:10px 16px;text-align:center;background:#ffdd9b;color:#222;font:600 14px system-ui}</style>')
  .replace('<body>','<body><p class="offline-banner">Offline simulation — the server column is simulated in this tab. The ZIP runs the real Node API.</p>')
  .replace('</body>',()=>'<script>'+escapeScript(offline)+'</script><script type="module">'+escapeScript(js)+'</script></body>');
await writeFile('draft-race-check-preview.html',output);
