import test from 'node:test';
import assert from 'node:assert/strict';
import { SphereGeometry } from '../vendor/three.module.js';
import { createTerrain } from '../terrain.js';

const origin={lat:0,lng:0};
const radius=6371000;
function fixture(t,height=()=>100.5){
  const state={requests:[],drawn:0,closed:0};
  function replace(key,value){
    const original=Object.getOwnPropertyDescriptor(globalThis,key);
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key];});
    globalThis[key]=value;
  }
  replace('fetch',async(url,{signal})=>{
    const [,z,x,y]=url.match(/terrarium\/(\d+)\/(\d+)\/(\d+)\.png$/).map(Number);
    const request={z,x,y,signal};
    state.requests.push(request);
    return {ok:!state.fail,blob:async()=>request};
  });
  replace('createImageBitmap',async req=>{
    if(state.hang)return new Promise(()=>{});
    return {...req,width:256,height:256,close(){state.closed++;}};
  });
  replace('document',{createElement(){
    const images=[];
    return {getContext:()=>({
      drawImage(image,x,y){state.drawn++;images.push({image,x,y});},
      getImageData(a,b,w,h){
        const data=new Uint8ClampedArray(w*h*4);
        for(const {image,x,y} of images){
          const value=height(image)+32768;
          const pixel=[Math.floor(value/256),Math.floor(value)%256,(value%1)*256,255];
          for(let i=y;i<y+256;i++)for(let j=x;j<x+256;j++)data.set(pixel,4*(i*w+j));
        }
        return {data};
      }
    })};
  }});
  return state;
}

test('interpolates across both tile axes, decodes fractions and shares one DEM between levels',async t=>{
  const f=fixture(t,({x,y,z})=>100.5+(x>=2**(z-1)?200:0)+(y>=2**(z-1)?400:0));
  const terrain=createTerrain({enabled:true});
  const sample=await terrain.load(origin);
  assert.equal(f.requests.length,4);
  assert.equal(f.closed,4);
  assert.equal(sample(0,0),400.5);
  assert.equal(sample(.01,-.01),100.5);
  assert.equal(sample(-.01,.01),700.5);
  assert.equal(sample(.13,0),0);
  assert.ok(Math.abs(sample(.105,-.01)-50.25)<1e-6);
  for(const half of [.12,.045]){
    const bounds={west:-half,east:half,north:half,south:-half};
    const geometry=new SphereGeometry(1,8,8,Math.PI-half*Math.PI/180,2*half*Math.PI/180,
      Math.PI/2-half*Math.PI/180,2*half*Math.PI/180);
    geometry.computeBoundingSphere();
    assert.equal(terrain.apply(geometry,bounds,sample),true);
    const p=geometry.attributes.position;
    const h=i=>(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))-1)*radius;
    assert.ok(Math.abs(h(40)-400.5)<.5,'actual elevation, in Earth radii');
    assert.ok(Math.abs(h(20)-100.5)<.5,'north-west quarter');
    assert.ok(Math.abs(h(60)-700.5)<.5,'south-east quarter');
    assert.ok(Math.abs(h(0)-(half===.12?0:100.5))<.5,'only the outer patch tapers');
    assert.equal(geometry.boundingSphere,null);
    assert.equal(p.version,1);
  }
  assert.equal(f.requests.length,4);
});

test('crosses the date line continuously and caps polar tile requests',async t=>{
  const f=fixture(t,({x})=>x===0?20:10);
  const terrain=createTerrain({enabled:true});
  for(const lat of [0,58,77,84.8]){
    f.requests.length=0;
    const sample=await terrain.load({lat,lng:179.999});
    assert.ok(f.requests.length<=4);
    assert.ok(f.requests.every(({x,y,z})=>x>=0 && y>=0 && x<2**z && y<2**z));
    assert.equal(sample(lat,-179.98),sample(lat,180.02));
    assert.ok(Math.abs(sample(lat,180)-15)<.001);
  }
  assert.equal(await terrain.load({lat:89,lng:1}),null);
});

test('sea floors stay flat, disabled or cancelled consumers do no work',async t=>{
  const f=fixture(t,()=>-500);
  const terrain=createTerrain({enabled:true});
  assert.equal(await createTerrain().load(origin),null);
  assert.equal(await terrain.load(origin,{cancelled:true}),null);
  assert.equal(f.requests.length,0);
  const sample=await terrain.load(origin);
  assert.equal(sample(0,0),0);
  const geometry=new SphereGeometry(1,8,8);
  assert.equal(terrain.apply(geometry,{south:-.1,north:.1,west:-.1,east:.1},sample),false);
  assert.equal(geometry.attributes.position.version,0);
});

test('failed tiles, changed destinations and stalled decodes fall back without partial terrain',async t=>{
  const f=fixture(t);
  const terrain=createTerrain({enabled:true,timeoutMs:50});
  f.fail=true;
  assert.equal(await terrain.load(origin),null);
  f.fail=false;
  const consumer={cancelled:false};
  const stale=terrain.load(origin,consumer);
  consumer.cancelled=true;
  assert.equal(await stale,null);
  assert.equal(f.drawn,0);
  f.hang=true;
  const old=terrain.load(origin),next=terrain.load({lat:5,lng:4});
  assert.equal(await old,null);
  assert.equal(await next,null);
  assert.ok(f.requests.every(({signal})=>signal.aborted));
  f.hang=false;
  const recovered=await terrain.load(origin);
  assert.equal(recovered(0,0),100.5);
});
