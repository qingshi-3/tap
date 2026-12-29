// node tools/check-fx-surfaces.cjs [dist]
// Exercise the real rendering code in a fake WebView. No network or game saves.
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));

function harness(failure) {
  const noop=()=>{}, gradient=()=>({addColorStop:noop});
  let depth=0, next=0, frames=0, now=0, fills=0, allocations=0;
  const reports=[], images=[];
  class Image {
    constructor() { this.handlers={};images.push(this); }
    addEventListener(name, fn) { (this.handlers[name] ||= []).push(fn); }
    emit(name) { for(const f of this.handlers[name] || [])f(); }
  }
  function graphics(canvas) {
    return new Proxy({ canvas, isContextLost:()=>false,
      save:()=>depth++,restore:()=>assert(depth-->0),
      fillText:()=>fills++,drawImage:img=>assert(img,'drawing a missing image'),
      measureText:t=>({width:String(t).length*8}),
      createLinearGradient:gradient,createRadialGradient:gradient
    },{get:(o,k)=>o[k]??noop});
  }
  function element() {
    return {isConnected:true, setAttribute:noop, insertBefore:noop, style:{setProperty:noop},
      animate:()=>({play:noop,cancel:noop}), getContext(){
        allocations++;
        if(failure==='throw')throw Error('allocation rejected');
        if(failure==='lost')return {isContextLost:()=>true};
        if(failure==='null' || (failure==='front'&&this.className?.includes('chain-front')))return null;
        return graphics(this);
      }};
  }
  const MT={V14_DATA:{SLOT_X:[0,1,2]}, DamageNumbers:{compact:String}, RuntimeHealth:{
    record:(name,{phase})=>{reports.push(name+'/'+phase);if(failure==='throw')throw Error('telemetry unavailable')},
    battleFrame:()=>{frames++;if(failure==='throw')throw Error('telemetry unavailable')}
  }};
  const box={window:{MT},document:{createElement:element},Image,performance:{now:()=>now},console,
    requestAnimationFrame:()=>++next,matchMedia:()=>({matches:false})};
  for(const name of ['v14Battle','shopChain','relicPixelFx']){
    const f=path.join(root,'js',name+'.js');
    vm.runInNewContext(fs.readFileSync(f,'utf8'),box,{filename:f});
  }
  const proto=MT.V14BattleStage.prototype;
  const g=graphics({}), slot={index:0,badge:{parentElement:element()},icon:element()};
  const card={el:{width:112,height:143},icon:{width:48,height:48},g,look:'compact',_rfxSeed:0,_rfxThemes:['core'],_rfxLvl:1,_rfxShelf:true};
  let planes=[];
  const button={querySelectorAll:()=>[],querySelector:()=>null,append:(...els)=>planes.push(...els),classList:{contains:()=>true}};
  const stage=Object.assign(Object.create(proto),{running:true,lastTs:100,time:0,idleTime:0,speed:1,stackFx:{update:noop},update:noop,_tick:noop,
    render(){
      for(const weather of ['drizzle','sakura_petals','sandstorm','aurora_veil','solar_eclipse','soul_tide','prism_shatter']){
        MT.renderPixelWeather(g,weather,1.1,1280,416);
      }
      for(const heatLevel of [1,2,3,4]){
        this.scoring=Object.assign(this._makeScoringState(),{active:true,holding:true,fade:1,heatLevel,totalDmg:200,baseAtk:200,mult:1,displayTotal:200});
        const n=fills;
        this._renderScoringOverlay(g);
        assert(fills>n,'score text not drawn');
      }
    }});
  for(let i=0;i<3;i++){
    planes=[];
    stage.loop(117+i*17);
    MT.ShopChain.wind(button,null);
    assert.equal(planes.length,failure?0:2);
    MT.RelicPixelFx.drawRelic(card,.25);
    MT.RelicPixelFx.pulseHud(slot,{heatLevel:i},false);
    assert(slot.lift && slot.kick && slot.flash);
    assert.equal(depth,0,'unbalanced canvas stack');
    assert.equal(next,i+1);
    assert.equal(frames,i+1);
  }
  const expected=failure==='front'?['shop_chain']:failure?
    ['aurora','eclipse','soul','score_flame','shop_chain','relic_sheen','relic_bloom','relic_rays']:[];
  assert.deepEqual(reports.sort(),expected.map(x=>'canvas_failed/'+x).sort());
  if(failure && failure!=='front')assert.equal(allocations,expected.length,'retried a rejected surface');
  // A failed request may be retried once, only after 5s. A successful retry re-enters the cache.
  let loaded=0;
  const [a,b]=MT.BATTLE_MAPS;
  for(const {id} of [a,b]){
    const original=MT.getBattleMapImage(id);
    assert.equal(MT.getBattleMapImage(id),original);
    original.emit('error');
    now+=4999;
    for(let i=0;i<10;i++)assert.equal(MT.getBattleMapImage(id),null);
    now++;
    const retry=MT.getBattleMapImage(id,()=>loaded++);
    assert(retry&&retry!==original);
    if(id===a.id){
      retry.emit('error');now+=60000;
      assert.equal(MT.getBattleMapImage(id),null);
    }else{
      retry.emit('load');
      assert.equal(MT.getBattleMapImage(id),retry);
    }
  }
  assert.equal(images.length,4);
  assert.equal(loaded,1);
  assert.equal(reports.filter(x=>x==='asset_failed/map').length,2);
  console.log('PASS',failure || 'normal','frames',frames,'allocations',allocations,'map requests',images.length);
}
for(const f of ['', 'null','throw','lost','front'])harness(f);
