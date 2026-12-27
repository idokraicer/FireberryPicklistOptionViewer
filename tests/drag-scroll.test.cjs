const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const read=name=>fs.readFileSync(path.join(__dirname,'../public/partner',name),'utf8');

// Runs the real popup.js on a minimal fake page: a 400px frame with plenty of list below it.
function popup() {
 const listeners={}, elements={}, frames=[], scrolls=[];
 let marked=null, now=0;
 const element=id=>elements[id]??={id,value:'',open:false,hidden:false,
  classList:{add:()=>{marked=id;},remove(){}},
  replaceChildren(){},append(){},
  getBoundingClientRect:()=>({top:900,bottom:1000,height:100}),
  closest:selector=>selector==='#'+id?elements[id]:null};
 const area={get:async()=>({}),set:async()=>{},remove:async()=>{}};
 const context=vm.createContext({
  document:{
   getElementById:element,
   createElement:()=>({append(){}}),
   querySelectorAll:selector=>{if(selector.includes('drop-into'))marked=null;return [];},
   addEventListener:(type,fn)=>{listeners[type]=fn;}
  },
  chrome:{storage:{local:area,session:area,onChanged:{addListener(){}}}},
  innerHeight:400,
  scrollBy:(x,y)=>scrolls.push(y),
  requestAnimationFrame:fn=>frames.push(fn)
 });
 vm.runInContext(read('order.js'),context);
 vm.runInContext(read('popup.js'),context);
 vm.runInContext("dragged={id:'a',name:'A'};autoScroll(0);",context);
 return {
  element,
  marked:()=>marked,
  fire:(type,event)=>listeners[type]({preventDefault(){},relatedTarget:null,screenX:500,screenY:500,...event}),
  // Total distance scrolled over the next ten frames.
  run() { scrolls.length=0; for(let i=0;i<10;i++) { now+=16; frames.splice(0).forEach(fn=>fn(now)); } return scrolls.reduce((a,b)=>a+b,0); }
 };
}

test('a leave Chrome reports at 0,0 keeps the last scroll direction',()=>{
 const page=popup();
 page.fire('dragover',{target:page.element('list'),clientY:390});
 assert.ok(page.run()>0);
 page.fire('dragleave',{clientY:-120,screenX:0,screenY:0});
 assert.ok(page.run()>0);
});

test('a leave Chrome reports at 0,0 from the middle does not start scrolling',()=>{
 const page=popup();
 page.fire('dragover',{target:page.element('list'),clientY:200});
 page.fire('dragleave',{clientY:-120,screenX:0,screenY:0});
 assert.equal(page.run(),0);
});

test('leaving the frame with a real position scrolls toward that side',()=>{
 for(const [clientY,sign] of [[405,1],[-5,-1]]) {
  const page=popup();
  page.fire('dragover',{target:page.element('list'),clientY:200});
  page.fire('dragleave',{clientY});
  assert.equal(Math.sign(page.run()),sign);
 }
});

test('moving between elements inside the closed archive holds still and keeps the mark',()=>{
 const page=popup(), archive=page.element('archive');
 page.fire('dragover',{target:archive,clientY:390});
 assert.equal(page.run(),0);
 page.fire('dragleave',{target:archive,clientY:390,relatedTarget:page.element('archive-count')});
 assert.equal(page.run(),0);
 assert.equal(page.marked(),'archive');
});

test('leaving the frame clears the drop mark',()=>{
 const page=popup();
 page.fire('dragover',{target:page.element('archive'),clientY:390});
 assert.equal(page.marked(),'archive');
 page.fire('dragleave',{clientY:-120,screenX:0,screenY:0});
 assert.equal(page.marked(),null);
});
