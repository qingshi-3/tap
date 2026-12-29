'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function node(){
  return {
    children:[],isConnected:true,
    append(...items){this.children.push(...items);},
    replaceChildren(...items){this.children=items;},
    setAttribute(key,val){this[key]=val;}
  };
}
function open(endless){
  const window={},summary=node(),body=node();
  vm.runInNewContext(fs.readFileSync(__dirname+'/board.js','utf8'),{window,document:{createElement:node}});
  let resolve;
  const pending=new Promise(done=>{resolve=done;});
  const entry={heroName:'骑士',kills:2,peakHit:42,score:20042};
  window.QueenBoard({summary,body,endless,local:()=>[entry],load:()=>pending});
  return {buttons:summary.children[0].children,panel:body.children[0],resolve};
}
test('older saves retain weekly and local views',async()=>{
  const {buttons,panel}=open();
  assert.equal(buttons.length,4);
  await buttons[1].onclick();
  assert.equal(panel.children[0].children[1].children[1].textContent,'骑士');
});
test('personal best survives stale weekly response and supports switching back',async()=>{
  const records=Array.from({length:12},(_,asc)=>({asc,floor:asc===0?9:7,heroName:'主将'+asc}));
  const {buttons,panel,resolve}=open(records);
  await buttons[2].onclick();
  resolve({entries:[]});
  await new Promise(setImmediate);
  const rows=panel.children[0].children;
  assert.equal(rows.length,11);
  assert.equal(rows[1].children[3].textContent,'9 层');
  assert.equal(rows[2].children[1].textContent,'主将11');
  assert.equal(records[1].asc,1);
  assert.equal(buttons[2]['aria-pressed'],'true');
  await buttons[0].onclick();
  assert.match(panel.children[0].textContent,/本周暂无/);
});
