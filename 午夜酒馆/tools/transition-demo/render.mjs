// node tools/transition-demo/render.mjs /path/to/pixelfx
// PixelFX 5294518ce7c72e48b6100a744596e0acf57f2826 (MIT, assets/vfx/PIXELFX-LICENSE.txt).
// Only the pre-rendered transparent atlases are used at playback.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

if (!process.argv[2]) throw new Error('Pass a PixelFX checkout as the first argument');
const root = pathToFileURL(resolve(process.argv[2], 'src') + '/');
const out = resolve('scratch/transition-scenes');
mkdirSync(out, { recursive: true });
const { createFrame, createFx, clearFrame, composite } = await import(new URL('core/index.js', root));
const gold = ['#21121b','#42202a','#864129','#bf712e','#eaab48','#ffda82','#fff0b3','#fffdf0'];
// Non-linear resampling keeps the moving edge legible and trims the original holds.
const specs = {
  iris: { focus: [225, 49], mid: 10, palette: gold,
    times: [.16,.215,.25,.275,.3,.33,.36,.399,.464,.92,1.045,1.205,1.223,1.245,1.271,1.298,1.332,1.38,1.46,1.62] },
  'slash-wipe': { mid: 8, palette: gold,
    times: [.075,.098,.125,.155,.189,.23,.286,.38,.53,.85,.92,1.04,1.135,1.212,1.265,1.32,1.4,1.51,1.62,1.69] },
  'diamond-wipe': { mid: 7, palette: ['#211823','#37202a','#613426','#945433','#bc8040','#e3ae60','#ffda8b','#fff5d3'],
    times: [.103,.196,.278,.361,.443,.53,.612,.758,1.127,1.24,1.313,1.396,1.48,1.568,1.655,1.754] }
};
const W = 320, H = 180, cols = 4;
const manifest = {};
for (const [name, {times,mid,...opts}] of Object.entries(specs)) {
  const effect = await import(new URL('fx/transitions/' + name + '.js', root));
  const fx = createFx(effect, { ...opts, color: '#100e19', light: .85 });
  // Close on the eclipse and reopen on Lucia's eyes in the muster screen.
  const reveal = name === 'iris' && createFx(effect, { ...opts, focus:[100,43], color:'#100e19', light:.52 });
  const frame = createFrame(W,H), frameBytes = W*H*4;
  const atlas = Buffer.alloc(frameBytes*times.length);
  let t = 0;
  const coverage = [];
  for (const [i,end] of times.entries()) {
    while (t < end) {
      const next = Math.min(end, t + 1/180);
      fx.update(next-t);
      if (reveal) reveal.update(next-t);
      t = next;
    }
    clearFrame(frame);
    (reveal && i>mid ? reveal : fx).draw(frame);
    const rgba = composite(frame, new Uint8ClampedArray(frameBytes), null);
    // Keep the glint on the iris rim, protect the portrait from a full white flash.
    if (reveal && i>mid+1) {
      for (let y=0;y<H;y++) for (let x=0;x<W;x++) {
        const j=(y*W+x)*4+3;
        const d=Math.hypot(x-100,y-43);
        if (d<26) rgba[j]*=.08+.92*(d/26)**2;
      }
    }
    let opaque = 0;
    for (let j=3;j<frameBytes;j+=4) if (rgba[j]===255) opaque++;
    coverage.push(Math.round(opaque*100/(W*H)));
    if (i===mid && opaque!==W*H) throw Error(name+' uncovers '+(W*H-opaque)+' px at midpoint');
    for (let y=0;y<H;y++) {
      const row = Math.floor(i/cols)*H+y;
      atlas.set(rgba.subarray(y*W*4,(y+1)*W*4), (row*cols+i%cols)*W*4);
    }
  }
  const file = resolve(out,name+'.png');
  execFileSync('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',W*cols+'x'+H*times.length/cols,'-i','pipe:0','-frames:v','1','-threads','1','-compression_level','9',file],{input:atlas});
  manifest[name]={mid,count:times.length,cols};
  console.log(name,coverage.join(' '));
}
writeFileSync(resolve(out,'atlas.json'),JSON.stringify(manifest));
