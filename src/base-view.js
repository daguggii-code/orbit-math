import { landZones, landBounds, ownsCell, productOf, placementError } from './game-state.js';

export const defaultCamera = () => ({ yaw: -.68, pitch: .68, zoom: 1 });
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Orthographic camera: rotate 3D world coordinates, then project onto the canvas.
export function projectPoint([x, y, z], camera, width, height) {
  const scale = Math.min(width / 9.7, height / 8.3) * camera.zoom*6/(camera.size||6);
  const c = Math.cos(camera.yaw), s = Math.sin(camera.yaw);
  const rx = c * (x - (camera.centerX??3)) - s * (z - (camera.centerZ??3));
  const rz = s * (x - (camera.centerX??3)) + c * (z - (camera.centerZ??3));
  return { x: width / 2 + rx * scale, y: height * .56 + (rz * Math.sin(camera.pitch) - y * Math.cos(camera.pitch)) * scale,
    depth: rz * Math.cos(camera.pitch) + y * Math.sin(camera.pitch) };
}

export function pickGround(px, py, camera, width, height) {
  const scale = Math.min(width / 9.7, height / 8.3) * camera.zoom*6/(camera.size||6);
  const rx = (px - width / 2) / scale;
  const rz = (py - height * .56) / scale / Math.sin(camera.pitch);
  return { x: Math.floor(Math.cos(camera.yaw) * rx + Math.sin(camera.yaw) * rz + (camera.centerX??3)),
    z: Math.floor(-Math.sin(camera.yaw) * rx + Math.cos(camera.yaw) * rz + (camera.centerZ??3)) };
}

const tint = (hex, factor) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(clamp(v * factor, 0, 255))).join(',')})`;
};

function contains(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if (((a.y > point.y) !== (b.y > point.y)) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function createBaseView(canvas, { game, camera, onCell, onItem }) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('이 브라우저에서 기지 화면을 열 수 없어요.');
  let state = game, draft = null, selectedId = null;
  let width = 1, height = 1, faces = [], hitFaces = [], layer = 0;
  let animation = 0, bounceStart = 0, bounceId = null;
  let disposed = false, frame = 0;
  const pointers = new Map();
  let dragged = false, pinchDistance = 0;
  const controller = new AbortController();
  const signal = controller.signal;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fitLand() {const b=landBounds(state);camera.centerX=b.width/2;camera.centerZ=b.depth/2;camera.size=Math.max(b.width,b.depth);}
  fitLand();

  function polygon(vertices, color, owner = null, alpha = 1, stroke = null) {
    faces.push({ vertices, color, owner, alpha, stroke, layer });
  }
  function box(x, y, z, w, h, d, color, owner, alpha = 1) {
    const a=[x,y,z], b=[x+w,y,z], c=[x+w,y,z+d], e=[x,y,z+d];
    const A=[x,y+h,z], B=[x+w,y+h,z], C=[x+w,y+h,z+d], E=[x,y+h,z+d];
    polygon([a,b,c,e], tint(color,.55), owner, alpha);
    polygon([a,A,B,b], tint(color,.7), owner, alpha);
    polygon([b,B,C,c], tint(color,.82), owner, alpha);
    polygon([c,C,E,e], tint(color,.92), owner, alpha);
    polygon([e,E,A,a], tint(color,.76), owner, alpha);
    polygon([A,E,C,B], tint(color,1.12), owner, alpha);
  }
  function dome(cx, y, cz, radius, color, owner, alpha = 1) {
    for (let ring=0; ring<4; ring++) for (let step=0; step<12; step++) {
      const point = (r,t) => {
        const p = r / 4 * Math.PI / 2, angle = t / 12 * Math.PI * 2;
        return [cx + Math.cos(angle)*Math.cos(p)*radius, y + Math.sin(p)*radius, cz + Math.sin(angle)*Math.cos(p)*radius];
      };
      polygon([point(ring,step),point(ring,step+1),point(ring+1,step+1),point(ring+1,step)], tint(color,.76+ring*.085+Math.sin(step)*.09),owner,alpha);
    }
  }
  function build(type, x, z, owner, ghost = false) {
    const alpha = ghost ? .5 : 1;
    const reacting=owner===bounceId&&!reducedMotion&&performance.now()-bounceStart<500;
    const bounce = reacting ? Math.max(0, Math.sin((performance.now()-bounceStart)/500*Math.PI))* .22 : 0;
    const y = .035 + bounce;
    if (type === 'headquarters') {
      box(x+.16,y,z+.16,1.68,.78,1.68,'#b9c8c9',owner,alpha);
      box(x+.24,y+.79,z+.24,1.52,.13,1.52,'#486778',owner,alpha);
      box(x+.33,y+.28,z+1.85,1.34,.3,.025,'#74d9df',owner,alpha);
      box(x+1.85,y+.28,z+.33,.025,.3,1.34,'#74d9df',owner,alpha);
      box(x+.66,y+.92,z+.7,.68,.25,.66,'#cdd8cf',owner,alpha);
      box(x+.95,y+1.17,z+.96,.055,.53,.055,'#88a6b4',owner,alpha);
      dome(x+.98,y+1.7,z+.99,.12,'#dcf69a',owner,alpha);
    }
    if (type === 'robot') {
      box(x+.2,y,z+.35,.22,.14,.34,'#596b7b',owner,alpha);
      box(x+.58,y,z+.35,.22,.14,.34,'#596b7b',owner,alpha);
      box(x+.25,y+.14,z+.31,.5,.48,.4,'#c6d8ce',owner,alpha);
      box(x+.16,y+.65,z+.22,.68,.43,.57,'#dce8df',owner,alpha);
      box(x+.22,y+.73,z+.8,.56,.25,.03,'#193a4d',owner,alpha);
      box(x+.3,y+.81,z+.835,.09,.1,.03,'#d2f688',owner,alpha);
      box(x+.61,y+.81,z+.835,.09,.1,.03,'#d2f688',owner,alpha);
      box(x+.05,y+.33,z+.37,.14,.33,.2,'#82bba7',owner,alpha);
      box(x+.81,y+.33,z+.37,.14,.33,.2,'#82bba7',owner,alpha);
      box(x+.48,y+1.08,z+.44,.04,.18,.04,'#a7cfb6',owner,alpha);
      dome(x+.5,y+1.27,z+.46,.07,'#d3f283',owner,alpha);
    }
    if (type === 'solar') {
      box(x+.3,y,z+.33,.3,.56,.3,'#829aa6',owner,alpha);
      box(x+1.4,y,z+.33,.3,.56,.3,'#829aa6',owner,alpha);
      // Small frame segments and cells avoid overlapping coplanar surfaces in the software renderer.
      box(x+.08,y+.57,z+.06,1.84,.1,.04,'#6d9eac',owner,alpha);
      box(x+.08,y+.57,z+.90,1.84,.1,.04,'#6d9eac',owner,alpha);
      box(x+.08,y+.57,z+.10,.04,.1,.8,'#6d9eac',owner,alpha);
      box(x+1.88,y+.57,z+.10,.04,.1,.8,'#6d9eac',owner,alpha);
      for(let col=0;col<6;col++) for(let row=0;row<2;row++) box(x+.13+col*.29,y+.58,z+.11+row*.4,.255,.1,.35,'#4386c0',owner,alpha);
    }
    if (type === 'lab') {
      box(x+.1,y,z+.1,1.8,.24,1.8,'#aebfc6',owner,alpha);
      dome(x+1,y+.25,z+1,.86,'#83bec0',owner,alpha);
      box(x+.77,y+.26,z+1.78,.46,.55,.1,'#274e66',owner,alpha);
      box(x+.87,y+.3,z+1.89,.25,.38,.025,'#b5eece',owner,alpha);
      box(x+.2,y,z+1.85,1.6,.08,.15,'#b6c9c1',owner,alpha);
    }
    const wave=reacting?Math.sin((performance.now()-bounceStart)/60)*.12:0;
    if(type==='flag') {
      box(x+.1,y,z+.1,.8,.12,.8,'#819aab',owner,alpha);
      box(x+.25,y+.12,z+.45,.06,1.35,.06,'#b9d5cf',owner,alpha);
      box(x+.32,y+1,z+.45+wave,.56,.4,.06,'#d9ed8d',owner,alpha);
    }
    if(type==='plant') {
      box(x+.2,y,z+.2,.6,.32,.6,'#be8f7c',owner,alpha);
      box(x+.46,y+.32,z+.46,.08,.65,.08,'#638867',owner,alpha);
      dome(x+.32+wave,y+.64,z+.45,.24,'#91cc94',owner,alpha);
      dome(x+.63-wave,y+.82,z+.5,.22,'#b2df92',owner,alpha);
    }
    if(type==='antenna') {
      box(x+.2,y,z+.1,1.6,.16,.8,'#8197a7',owner,alpha);
      box(x+.85,y+.16,z+.38,.3,.7,.24,'#afc6c6',owner,alpha);
      dome(x+1+wave,y+.86,z+.5,.42,'#d1e1df',owner,alpha);
      box(x+.97+wave,y+1.1,z+.47,.06,.55,.06,'#7eaaa3',owner,alpha);
      dome(x+1+wave,y+1.65,z+.5,.08,'#d4f08a',owner,alpha);
    }
  }
  function outlineCell(x,z,w,d,color,alpha=1) {
    polygon([[x,.022,z],[x+w,.022,z],[x+w,.022,z+d],[x,.022,z+d]],color,null,alpha,'#b1f5c6');
    faces.at(-1).layer = 1.5;
  }
  function draw() {
    if (disposed || !width || !height) return;
    faces = []; hitFaces = [];
    ctx.clearRect(0,0,width,height);
    // Quiet stars are painted once per scene update, rather than running a background loop.
    for(let i=0;i<46;i++) {
      const sx=(Math.sin(i*71.3)*.5+.5)*width, sy=(Math.cos(i*38.7)*.5+.5)*height;
      ctx.fillStyle = i%4 ? '#7596aa45' : '#c2d9cc88'; ctx.fillRect(sx,sy,i%4?1:2,i%4?1:2);
    }
    layer=0;
    for(const t of landZones(state))box(t.x,-.35,t.z,2,.32,2,'#354c60');
    layer=1;
    const bounds=landBounds(state);
    for(let x=0;x<bounds.width;x++) for(let z=0;z<bounds.depth;z++) {
      if(!ownsCell(state,x,z))continue;
      polygon([[x,0,z],[x+1,0,z],[x+1,0,z+1],[x,0,z+1]],(x+z)%2?'#7a8d91':'#849799',null,1,'#a4b4ad55');
    }
    layer=2;
    build('headquarters',0,0,'hq');
    for(const item of state.inventory) {
      if(item.x === null || item.id === draft?.itemId) continue;
      const p = productOf(item.type);
      if(item.id === selectedId) outlineCell(item.x,item.z,p.width,p.depth,'#c0ee88',.75);
      build(item.type,item.x,item.z,item.id);
    }
    if(draft && Number.isInteger(draft.x) && Number.isInteger(draft.z)) {
      const item = state.inventory.find(i=>i.id===draft.itemId), p=item && productOf(item.type);
      if(p) {
        const bad = placementError(state,item.id,draft.x,draft.z);
        outlineCell(draft.x,draft.z,p.width,p.depth,bad?'#e68d79':'#c0ee88',.75);
        build(item.type,draft.x,draft.z,'preview',true);
      }
    }
    const projected = faces.map(face=> {
      const points=face.vertices.map(v=>projectPoint(v,camera,width,height));
      return {...face,points,depth:points.reduce((v,p)=>v+p.depth,0)/points.length};
    }).sort((a,b)=>a.layer-b.layer || a.depth-b.depth);
    for(const face of projected) {
      ctx.globalAlpha=face.alpha;
      ctx.beginPath(); face.points.forEach((p,i)=> i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.closePath();
      ctx.fillStyle=face.color; ctx.fill();
      ctx.strokeStyle=face.stroke || '#162b372b'; ctx.lineWidth=.65; ctx.stroke();
      if(face.owner && face.owner!=='preview') hitFaces.push(face);
    }
    ctx.globalAlpha=1;
    ctx.font='12px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillStyle='#b3d0cf';
    for(let i=0;i<Math.max(bounds.width,bounds.depth);i++) {
      const col=projectPoint([i+.5,0,bounds.depth+.3],camera,width,height), row=projectPoint([-.3,0,i+.5],camera,width,height);
      if(i<bounds.width)ctx.fillText(`${i+1}`,col.x,col.y);if(i<bounds.depth)ctx.fillText(String.fromCharCode(65+i),row.x,row.y);
    }
    if(performance.now()-bounceStart<500 && bounceId && !reducedMotion) animation=requestAnimationFrame(draw);
  }
  function requestDraw() { cancelAnimationFrame(frame); frame=requestAnimationFrame(draw); }
  function resize() {
    const rect=canvas.getBoundingClientRect(); width=rect.width; height=rect.height;
    const ratio=Math.min(devicePixelRatio || 1,2); canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0); requestDraw();
  }
  function point(event) { const r=canvas.getBoundingClientRect();return {x:event.clientX-r.left,y:event.clientY-r.top}; }
  canvas.addEventListener('pointerdown', event=> {
    if(event.button!==0) return;
    canvas.focus({preventScroll:true}); canvas.setPointerCapture(event.pointerId);
    const p=point(event); pointers.set(event.pointerId,{...p,startX:p.x,startY:p.y});
    if(pointers.size===1) dragged=false;
    if(pointers.size===2) { dragged=true; const [a,b]=[...pointers.values()];pinchDistance=Math.hypot(a.x-b.x,a.y-b.y); }
  },{signal});
  canvas.addEventListener('pointermove', event=> {
    const previous=pointers.get(event.pointerId); if(!previous) return;
    const p=point(event); pointers.set(event.pointerId,{...previous,...p});
    if(pointers.size>=2) {
      const [a,b]=[...pointers.values()], distance=Math.hypot(a.x-b.x,a.y-b.y);
      if(pinchDistance>0) camera.zoom=clamp(camera.zoom*distance/pinchDistance,.65,1.6);
      pinchDistance=distance; dragged=true; requestDraw(); return;
    }
    if(Math.hypot(p.x-previous.startX,p.y-previous.startY)>6) dragged=true;
    if(dragged) { camera.yaw-=(p.x-previous.x)*.009;camera.pitch=clamp(camera.pitch+(p.y-previous.y)*.005,.35,1.18);requestDraw(); }
  },{signal});
  canvas.addEventListener('pointerup',event=> {
    if(!pointers.has(event.pointerId)) return;
    const p=point(event);pointers.delete(event.pointerId);
    if(pointers.size) {dragged=true;return;}
    if(dragged) return;
    if(draft) { const cell=pickGround(p.x,p.y,camera,width,height); if(ownsCell(state,cell.x,cell.z)) onCell(cell.x,cell.z); return; }
    const hit=[...hitFaces].reverse().find(face=>contains(p,face.points));
    if(hit) { bounceId=hit.owner;bounceStart=performance.now(); if(hit.owner!=='hq') onItem(hit.owner); requestDraw(); }
  },{signal});
  canvas.addEventListener('pointercancel',event=> {pointers.delete(event.pointerId);dragged=true;pinchDistance=0;},{signal});
  canvas.addEventListener('lostpointercapture',event=>{pointers.delete(event.pointerId);},{signal});
  canvas.addEventListener('wheel',event=> {event.preventDefault();camera.zoom=clamp(camera.zoom*Math.exp(-event.deltaY*.001),.65,1.6);requestDraw();},{passive:false,signal});
  canvas.addEventListener('keydown',event=> {
    const change = {'ArrowLeft':[-.15,0],'ArrowRight':[.15,0],'ArrowUp':[0,-.08],'ArrowDown':[0,.08]}[event.key];
    if(change) {event.preventDefault();camera.yaw+=change[0];camera.pitch=clamp(camera.pitch+change[1],.35,1.18);requestDraw();}
    if(event.key==='+'||event.key==='=') {event.preventDefault();camera.zoom=clamp(camera.zoom+.1,.65,1.6);requestDraw();}
    if(event.key==='-') {event.preventDefault();camera.zoom=clamp(camera.zoom-.1,.65,1.6);requestDraw();}
  },{signal});
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  return {
    update(nextGame, nextDraft=null, nextSelected=null) {state=nextGame;draft=nextDraft;selectedId=nextSelected;fitLand();requestDraw();},
    reset() {Object.assign(camera,defaultCamera());fitLand();requestDraw();},
    rotate(amount) {camera.yaw+=amount;requestDraw();},
    zoom(amount) {camera.zoom=clamp(camera.zoom+amount,.65,1.6);requestDraw();},
    dispose() {disposed=true;controller.abort();observer.disconnect();cancelAnimationFrame(frame);cancelAnimationFrame(animation);}
  };
}
