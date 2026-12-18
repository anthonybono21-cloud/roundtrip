// Mapzen Terrain Tiles, https://registry.opendata.aws/terrain-tiles/
// Terrarium RGB encodes metres. These are data pixels, never display colours.
const DEG=Math.PI/180, EARTH_M=6371000, TILE=256;
const xAt=(lng,n)=>(lng+180)/360*n;
const yAt=(lat,n)=>(1-Math.asinh(Math.tan(lat*DEG))/Math.PI)/2*n;

// One field for both close-ups. Drop a zoom instead of expanding the tile
// budget near the poles. X stays continuous until issuing the actual URL.
function coverage({lat,lng}){
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>84.9)return null;
  const halfLng=.12/Math.cos(lat*DEG);
  for(let z=11;z>=7;z--){
    const n=2**z;
    const x0=Math.floor(xAt(lng-halfLng,n)),x1=Math.floor(xAt(lng+halfLng,n));
    const y0=Math.floor(yAt(lat+.12,n)),y1=Math.floor(yAt(lat-.12,n));
    if(x1-x0<=1 && y1-y0<=1 && y0>=0 && y1<n)return {x0,x1,y0,y1,z,n};
  }
  return null;
}

function heightField(pixels,width,{x0,y0,n},{lat,lng}){
  const lonScale=Math.cos(lat*DEG);
  // Both layers use this same perimeter. Fading each to sea level separately
  // would pull the inner layer through the one beneath it on high plateaus.
  const read=i=>{
    const h=pixels[i]*256+pixels[i+1]+pixels[i+2]/256-32768;
    return h>0 && h<9000 && pixels[i+3]===255 ? h : 0;
  };
  return (latitude,longitude)=>{
    const dx=longitude-lng;
    const delta=dx-360*Math.round(dx/360);
    const distance=Math.max(Math.abs(latitude-lat),Math.abs(delta)*lonScale);
    if(!(distance<.12))return 0;
    // Sample at pixel centres, interpolating decoded heights across tile seams.
    const x=(xAt(lng+delta,n)-x0)*TILE-.5, y=(yAt(latitude,n)-y0)*TILE-.5;
    const ix=Math.floor(x),iy=Math.floor(y);
    if(ix<0 || iy<0 || ix+1>=width || (iy+1)*width*4>=pixels.length)return 0;
    const i=(iy*width+ix)*4,j=i+width*4,tx=x-ix,ty=y-iy;
    const top=read(i)*(1-tx)+read(i+4)*tx;
    const bottom=read(j)*(1-tx)+read(j+4)*tx;
    const t=Math.min(1,(.12-distance)/.03);
    return (top*(1-ty)+bottom*ty)*t*t*(3-2*t);
  };
}

export function createTerrain({enabled=false,timeoutMs=3000}={}){
  let active;
  async function load(pose,consumer={}){
    if(!enabled || consumer?.cancelled || !pose)return null;
    const area=coverage(pose);
    if(!area)return null;
    active?.abort();
    const controller=active=new AbortController(),{signal}=controller;
    const timer=setTimeout(()=>controller.abort(),timeoutMs);
    const stale=()=>signal.aborted || consumer?.cancelled;
    const {x0,x1,y0,y1,z,n}=area;
    try{
      const canvas=document.createElement('canvas');
      canvas.width=TILE*(x1-x0+1);canvas.height=TILE*(y1-y0+1);
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      if(!ctx)return null;
      async function tile(x,y){
        const url='https://elevation-tiles-prod.s3.amazonaws.com/terrarium/'+z+'/'+((x%n+n)%n)+'/'+y+'.png';
        const response=await fetch(url,{signal,credentials:'omit',priority:'low'});
        if(stale() || !response.ok)throw new Error('Terrain unavailable');
        const data=await response.blob();
        if(stale())return;
        const bitmap=await createImageBitmap(data,{colorSpaceConversion:'none'});
        try{
          if(stale())return;
          if(bitmap.width!==TILE || bitmap.height!==TILE)throw new Error('Unexpected terrain tile');
          ctx.drawImage(bitmap,(x-x0)*TILE,(y-y0)*TILE);
        }finally{bitmap.close();}
      }
      const jobs=[];
      for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)jobs.push(tile(x,y));
      // Aborting fetch alone cannot interrupt a pending image decode.
      await Promise.race([Promise.all(jobs),new Promise(done=>signal.addEventListener('abort',done,{once:true}))]);
      if(stale())return null;
      const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);
      return heightField(data,canvas.width,area,pose);
    }catch{
      // Never partially install a field or hold up the photographic mosaics.
      return null;
    }finally{
      clearTimeout(timer);controller.abort();
      if(active===controller)active=null;
    }
  }

  // SphereGeometry uses a linear longitude/latitude grid (v=1 at north).
  // Keep the original normals: the imagery already includes terrain lighting.
  function apply(geometry,bounds,sample){
    if(!enabled || !sample)return false;
    const {position,uv}=geometry.attributes;
    const {west,east,north,south}=bounds;
    const span=east<west ? east-west+360 : east-west;
    let changed=false;
    for(let i=0;i<position.count;i++){
      const height=sample(south+uv.getY(i)*(north-south),west+uv.getX(i)*span);
      if(!(height>0 && height<9000))continue;
      const radius=1+height/EARTH_M;
      position.setXYZ(i,position.getX(i)*radius,position.getY(i)*radius,position.getZ(i)*radius);
      changed=true;
    }
    if(changed){
      position.needsUpdate=true;
      geometry.boundingSphere=null;
      geometry.boundingBox=null;
    }
    return changed;
  }
  return {load,apply,credit:'Mapzen terrain · data providers',
    attribution:'https://github.com/tilezen/joerd/blob/master/docs/attribution.md#attribution'};
}
