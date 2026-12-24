/* RRP 박스(진열용 중케이스): 옆으로 이어진 네 면과 뒷면에 달린 뚜껑. 앞면과 옆면의 점선을 뜯고, 뚜껑을 접어 광고판으로 세운다.
   단상자는 단상자 화면의 읽기 도구(boxKit)로 읽어 안에 채운다 */
{
const $=i=>document.getElementById('rrp-'+i),app=window.pdfApp,dlg=document.getElementById('rrp'),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const say=(t,bad)=>{$('msg').textContent=t;$('msg').classList.toggle('bad',!!bad)};
let T=null,ren=null,cam=null,q=null,goal=null,zoom=1,level=false,lk=0,high=17,busy=false,state='open',tray=null,unit=null,M=null;

/* ---------- 전개도 읽기 ---------- */
/* from에서 to까지 칼선(직선과 곡선)을 따라가며 점으로 옮긴다. 광고판 모양이 네모든 반원이든 그대로 읽는다 */
function trail(all,from,to,skip){
  const D=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]),left=new Set(all.filter(s=>!skip.includes(s)&&Math.min(s.a[1],s.b[1])>from[1]-1)),o=[from];let at=from;
  for(let n=0;n<60;n++){
    if(n&&D(at,to)<.8)return o;let b=null;for(const s of left)for(const[p,r]of[[s.a,0],[s.b,1]]){const d=D(p,at);if(d<.8&&D(s.a,s.b)>.05&&(!b||d<b.d))b={s,r,d}}
    if(!b)return null;left.delete(b.s);const s=b.s,p=b.r?s.b:s.a,q=b.r?s.a:s.b;
    if(s.c){const[u,v]=b.r?[s.c[1],s.c[0]]:s.c;for(let i=1;i<=14;i++){const t=i/14,k=1-t;o.push([0,1].map(j=>k*k*k*p[j]+3*k*k*t*u[j]+3*k*t*t*v[j]+t*t*t*q[j]))}}else o.push(q);at=q;
  }
  return null;
}
const corner=(b,fold,n=10)=>{const o=[[b.a,fold]];for(let i=0;i<=n;i++){const t=i/n*Math.PI/2;o.push([b.a+b.r-b.r*Math.cos(t),b.y-b.r+b.r*Math.sin(t)])}for(let i=0;i<=n;i++){const t=i/n*Math.PI/2;o.push([b.b-b.r+b.r*Math.sin(t),b.y-b.r+b.r*Math.cos(t)])}o.push([b.b,fold]);return o};
/* "은박", "금박" 글자 옆의 색 견본을 찾아, 그 색으로 칠한 자리를 박으로 본다 */
async function foil(page,vp,fills){
  const K=25.4/72,tc=await page.getTextContent(),hot=fills.filter(f=>{const c=[1,3,5].map(i=>parseInt(f.c.slice(i,i+2),16));return Math.max(...c)-Math.min(...c)>110&&f.x1-f.x0>4&&f.y1-f.y0>1.5});let best=null;
  for(const t of tc.items){const m=/([은금])\s*박/.exec(t.str);if(!m)continue;const[x,y]=vp.convertToViewportPoint(t.transform[4],t.transform[5]).map(v=>v*K);for(const f of hot){const d=Math.max(0,x-f.x1,f.x0-x)+3*Math.max(0,f.y0-y,y-3-f.y1);if(d<30&&(!best||d<best.d))best={d,c:f.c,k:m[1]}}}
  return best&&{c:best.c,to:best.k==='은'?'#c3c6c9':'#d3b16a',name:best.k+'박'};
}
function detect(r){
    const{levels}=boxKit,by=new Map();for(const s of r.segs){if(!by.has(s.s))by.set(s.s,[]);by.get(s.s).push(s)}
    let best=null;
    for(const[st,S]of by){
      /* 세로선: 여러 토막으로 나뉜 것은 이어서 하나로 본다 */
      const col=[];for(const s of S.filter(s=>Math.abs(s.a[0]-s.b[0])<.35&&Math.abs(s.a[1]-s.b[1])>4).map(s=>({x:(s.a[0]+s.b[0])/2,r:[Math.min(s.a[1],s.b[1]),Math.max(s.a[1],s.b[1])]})).sort((a,b)=>a.x-b.x)){const l=col.at(-1);if(l&&s.x-l.x<.9){l.rs.push(s.r);l.xs.push(s.x)}else col.push({x:s.x,rs:[s.r],xs:[s.x]})}
      /* 뚜껑이나 날개 옆선까지 한 줄로 이어지기도 하므로, 토막의 시작과 끝을 잇는 구간을 모두 후보로 둔다 */
      const V=col.flatMap(c=>{const u=[],n=c.rs.map(r=>r[1]-r[0]),x=c.xs.reduce((s,v,k)=>s+v*n[k],0)/n.reduce((a,b)=>a+b);for(const[a,b]of c.rs.map(r=>[...r]).sort((a,b)=>a[0]-b[0])){const l=u.at(-1);if(l&&a<=l[1]+1.2)l[1]=Math.max(l[1],b);else u.push([a,b])}
        const o=new Map();for(const[a]of c.rs)for(const[,b]of c.rs)if(b-a>25&&u.some(r=>a>=r[0]-.1&&b<=r[1]+.1))o.set(a.toFixed(1)+'/'+b.toFixed(1),{x,a,b});return[...o.values()]});
      const near=2.6;for(const v of V){const H=v.b-v.a,G=V.filter(o=>Math.abs(o.a-v.a)<near&&Math.abs(o.b-v.b)<near).sort((a,b)=>a.x-b.x),xs=[],gs=[];for(const g of G)if(!xs.length||g.x-xs.at(-1)>3){xs.push(g.x);gs.push(g)}
        for(let i=0;i+4<xs.length;i++){const w=[0,1,2,3].map(k=>xs[i+k+1]-xs[i+k]);if(Math.abs(w[0]-w[2])<3&&Math.abs(w[1]-w[3])<3&&(!best||H*(w[0]+w[1])>best.sc)){const md=k=>gs.slice(i,i+5).map(g=>g[k]).sort((a,b)=>a-b)[2];best={sc:H*(w[0]+w[1]),st,S,x:xs.slice(i,i+5),t:md('a'),b:md('b'),C:r.curves.filter(c=>c.s===st)}}}}
    }
    if(!best)return null;const{S,x,C}=best,W=i=>x[i+1]-x[i],T=best.t,B=best.b;
    /* 뚜껑: 양 끝 세로선이 면 위로 이어지는 면 */
    let lid=-1,lt=0;for(let i=0;i<4;i++){const up=e=>S.filter(s=>Math.abs(s.a[0]-x[e])<1.4&&Math.abs(s.b[0]-x[e])<1.4&&Math.min(s.a[1],s.b[1])<T-20&&Math.max(s.a[1],s.b[1])>T-4).map(s=>Math.min(s.a[1],s.b[1])),l=up(i),r2=up(i+1);if(l.length&&r2.length)lid=i,lt=Math.max(Math.min(...l),Math.min(...r2))}
    if(lid<0)return null;const front=(lid+2)%4;
    const flat=S.filter(s=>Math.abs(s.a[1]-s.b[1])<.35),tuck=levels(S).filter(l=>Math.abs(l.y-lt)<3&&l.len>W(lid)*.6).at(-1)?.y??lt;
    /* 점선: 앞면을 가로지르는 짧은 조각들 */
    const sh=flat.filter(s=>{const n=Math.abs(s.a[0]-s.b[0]);return n>.8&&n<16&&s.a[1]>T+10&&s.a[1]<B-10&&Math.min(s.a[0],s.b[0])>x[front]-1&&Math.max(s.a[0],s.b[0])<x[front+1]+1}),rows=new Map();for(const s of sh){const k=Math.round(s.a[1]);rows.set(k,(rows.get(k)??[]).concat(s))}
    const reach=v=>v.reduce((s,o)=>s+Math.abs(o.a[0]-o.b[0]),0),tr=[...rows.values()].filter(v=>v.length>2).sort((a,b)=>reach(b)-reach(a))[0];if(!tr||reach(tr)<(x[front+1]-x[front])*.3)return null;const tear=tr.reduce((s,o)=>s+o.a[1],0)/tr.length;
    /* 옆면 점선이 뒤쪽 모서리에 닿는 높이 */
    const side=i=>{const back=i===(front+1)%4?x[i+1]:x[i],d=S.filter(s=>{const n=Math.hypot(s.a[0]-s.b[0],s.a[1]-s.b[1]),m=Math.abs((s.a[1]-s.b[1])/(s.a[0]-s.b[0]||1e-9));return n>.8&&n<18&&m>.1&&m<3&&Math.min(s.a[0],s.b[0])>x[i]-1&&Math.max(s.a[0],s.b[0])<x[i+1]+1&&s.a[1]>T-1&&s.a[1]<tear+1}).flatMap(s=>[s.a,s.b]).sort((a,b)=>Math.abs(a[0]-back)-Math.abs(b[0]-back));if(d.length<4)return 0;const p=d[0],e=d.at(-1),k=(e[1]-p[1])/(e[0]-p[0]||1);return Math.max(0,p[1]+k*(back-p[0])-T)};
    /* 뚜껑의 접는 선과 세워지는 광고판 */
    const cut=flat.filter(s=>s.a[1]<T-8&&s.a[1]>tuck+8&&Math.min(s.a[0],s.b[0])>x[lid]-1&&Math.max(s.a[0],s.b[0])<x[lid+1]+1&&Math.abs(s.a[0]-s.b[0])>6),L=cut.find(s=>Math.min(s.a[0],s.b[0])<x[lid]+1),R=cut.find(s=>Math.max(s.a[0],s.b[0])>x[lid+1]-1&&L&&Math.abs(s.a[1]-L.a[1])<1);
    let tab=null,fold=null;if(L&&R){fold=(L.a[1]+R.a[1])/2;const a0=[L.a,L.b].sort((p,q)=>q[0]-p[0])[0],b0=[R.a,R.b].sort((p,q)=>p[0]-q[0])[0],pts=trail([...S,...C],a0,b0,[L,R]);if(pts){tab={pts,y:Math.max(...pts.map(p=>p[1]))}}
      const e=tab?null:cut.filter(s=>s!==L&&s!==R).sort((a,b)=>Math.abs(b.a[1]-fold)-Math.abs(a.a[1]-fold))[0];if(e){const a=Math.max(L.a[0],L.b[0]),b=Math.min(R.a[0],R.b[0]);tab={a,b,y:e.a[1],r:Math.max(.1,Math.min(e.a[0],e.b[0])-a)};tab.pts=corner(tab,fold)}}
    const arc=C.filter(c=>c.a[0]>x[front]&&c.a[0]<x[front+1]&&[c.a,c.b].every(p=>p[1]>T+4&&p[1]<tear+1.5)).flatMap(c=>[c.a,c.b]);
    return{st:best.st,foil:null,x,t:T,b:B,front,lid,tuck,tear,fold,tab,back:[side((front+1)%4),side((front+3)%4)],arc:arc.length?{a:Math.min(...arc.map(p=>p[0])),b:Math.max(...arc.map(p=>p[0])),y:Math.min(...arc.map(p=>p[1]))}:null,W:W(front),D:W((front+1)%4),H:B-T};
  }
/* 단상자 화면에서 RRP 전개도를 잘못 넣었는지 알려 줄 때도 쓴다 */
window.rrpFind=r=>{try{return detect(r)}catch(e){console.warn(e);return null}};

/* 칼선을 뺀 그림을 면별로 선명하게 */
async function art(t,x0,y0,x1,y1){
  const k=Math.min(10,Math.min(4096,ren.capabilities.maxTextureSize)/Math.max(x1-x0,y1-y0)),c=mk((x1-x0)*k,(y1-y0)*k),x=c.getContext('2d'),[col,lw]=t.g.st.split('|'),C2=CanvasRenderingContext2D.prototype,o=C2.stroke,of=C2.fill,ff=t.g.foil;x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  C2.stroke=function(...a){if(String(this.strokeStyle).toLowerCase()===col&&Math.abs(this.lineWidth-lw)<.002)return;return o.apply(this,a)};
  if(ff)C2.fill=function(...a){if(String(this.fillStyle).toLowerCase()!==ff.c)return of.apply(this,a);const s=this.fillStyle;this.fillStyle=ff.to;of.apply(this,a);this.fillStyle=s};
  try{await t.page.render({canvasContext:x,viewport:t.page.getViewport({scale:k*25.4/72,rotation:t.rot,offsetX:-x0*k,offsetY:-y0*k})}).promise}finally{C2.stroke=o;C2.fill=of}
  return{c,x0,y0,x1,y1};
}

/* ---------- 모형 ---------- */
const TH=.45;
async function prepare(t){
  const g=t.g,A=(i,a,b)=>art(t,g.x[i],a,g.x[i+1],b),ri=(g.front+1)%4,le=(g.front+3)%4;
  t.art={front:await A(g.front,g.t,g.b),right:await A(ri,g.t,g.b),back:await A(g.lid,g.t,g.b),left:await A(le,g.t,g.b),lid:await A(g.lid,g.tuck,g.t)};
  for(const k in t.art){const m=t.art[k].tex=new T.CanvasTexture(t.art[k].c);m.encoding=T.sRGBEncoding;m.anisotropy=ren.capabilities.getMaxAnisotropy()}
}
/* 놓는 방향에 따른 단상자 크기 [가로, 높이, 앞뒤]와 들어가는 개수 */
function pack(way){
  const g=tray.g,[a,h,d]=unit.model.dim,s=unit.mm?1:Math.min((g.H-3)/(way==='flat'?h:a),(g.W-2)/(way==='flat'?a:h)),z=(way==='flat'?[a,h,d]:[h,a,d]).map(v=>v*s),W=g.W-2*TH,D=g.D-2;
  return{s,z,nx:Math.floor((W+.4)/z[0]),ny:Math.floor((g.H+1)/z[1]),nz:Math.floor((D+.4)/z[2])};
}
function shadowOf(w,d,p,layers,k=3){const c=mk((w+2*p)*k,(d+2*p)*k),x=c.getContext('2d'),far=6000;x.fillStyle='#000';for(const[b,a,dx]of layers){x.shadowColor=`rgba(0,0,0,${a})`;x.shadowBlur=b*k;x.shadowOffsetX=far+dx*k;x.fillRect(p*k-far,p*k,w*k,d*k)}return new T.CanvasTexture(c)}
function drop(){if(!M)return;M.scene.traverse(o=>{if(o.geometry&&!o.userData.keep)o.geometry.dispose();const m=o.material;if(m){if(m.map&&m.userData.own)m.map.dispose();m.dispose()}});M=null}
function build(){
  drop();if(!tray)return;const g=tray.g,{W,D,H}=g,f=g.front,ri=(f+1)%4,le=(f+3)%4,xl=g.x[g.lid],scene=new T.Scene(),closed=new T.Group(),open=new T.Group(),marks=new T.Group();
  const lam=o=>new T.MeshLambertMaterial(o),add=(G,m)=>{m.castShadow=m.receiveShadow=true;G.add(m);return m};
  const panel=(G,key,pts,at)=>{
    const a=tray.art[key],geo=new T.ShapeGeometry(new T.Shape(pts.map(p=>new T.Vector2(p[0],-p[1])))),P=geo.attributes.position,U=geo.attributes.uv;
    for(let i=0;i<P.count;i++){const x=P.getX(i),y=-P.getY(i);U.setXY(i,(x-a.x0)/(a.x1-a.x0),1-(y-a.y0)/(a.y1-a.y0));P.setXYZ(i,...at(x,y))}geo.computeVertexNormals();
    const n=new T.Vector3().fromBufferAttribute(geo.attributes.normal,0);add(G,new T.Mesh(geo,lam({map:a.tex})));add(G,new T.Mesh(geo.clone().translate(-n.x*TH,-n.y*TH,-n.z*TH),lam({color:0xf4f3f0,side:T.DoubleSide})));
    const E=[],ix=[];pts.forEach((p,i)=>{const r=pts[(i+1)%pts.length],k=E.length/3;for(const w of[at(...p),at(...r)])E.push(...w,w[0]-n.x*TH,w[1]-n.y*TH,w[2]-n.z*TH);ix.push(k,k+1,k+2,k+1,k+3,k+2)});
    const e=new T.BufferGeometry();e.setAttribute('position',new T.Float32BufferAttribute(E,3));e.setIndex(ix);e.computeVertexNormals();add(G,new T.Mesh(e,lam({color:0xe9e7e2,side:T.DoubleSide})));
  };
  /* 뜯는 선. pts를 따라 이어 가며 dash면 조각낸다 */
  const line=(pts,at,dash)=>{
    const P=[],ix=[],w=.17;let run=0;for(let i=0;i+1<pts.length;i++){const a=pts[i],b=pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L;for(let s=0;s<L;s+=dash?3.9:L){const e=dash?Math.min(L,s+2.4):L,k=P.length/3;for(const[t,o]of[[s,-w],[s,w],[e,-w],[e,w]])P.push(...at(a[0]+dx*t-dy*o,a[1]+dy*t+dx*o));ix.push(k,k+1,k+2,k+1,k+3,k+2)}}
    const e=new T.BufferGeometry();e.setAttribute('position',new T.Float32BufferAttribute(P,3));e.setIndex(ix);marks.add(new T.Mesh(e,new T.MeshBasicMaterial({color:0x808285,side:T.DoubleSide,transparent:true,opacity:.75})));
  };
  const aF=(x,y)=>[x-g.x[f]-W/2,H-(y-g.t),D/2],aR=(x,y)=>[W/2,H-(y-g.t),D/2-(x-g.x[ri])],aB=(x,y)=>[W/2-(x-xl),H-(y-g.t),-D/2],aL=(x,y)=>[-W/2,H-(y-g.t),-D/2+(x-g.x[le])],top=(x,y)=>[W/2-(x-xl),H+.1,-D/2+(g.t-y)*D/(g.t-g.tuck)];
  const rect=(i,a,b)=>[[g.x[i],a],[g.x[i+1],a],[g.x[i+1],b],[g.x[i],b]],out=(at,d)=>(x,y)=>{const p=at(x,y);return[p[0]+d[0],p[1]+d[1],p[2]+d[2]]};
  /* 닫힌 모습 */
  panel(closed,'front',rect(f,g.t,g.b),aF);panel(closed,'right',rect(ri,g.t,g.b),aR);panel(closed,'back',rect(g.lid,g.t,g.b),aB);panel(closed,'left',rect(le,g.t,g.b),aL);panel(closed,'lid',rect(g.lid,g.tuck,g.t),top);
  const oF=out(aF,[0,0,.08]);
  if(g.arc){line([[g.x[f],g.tear],[g.arc.a,g.tear]],oF,1);line([[g.arc.b,g.tear],[g.x[f+1],g.tear]],oF,1);const cx=(g.arc.a+g.arc.b)/2,rx=(g.arc.b-g.arc.a)/2,ry=g.tear-g.arc.y;line(Array.from({length:25},(_,i)=>[cx-rx*Math.cos(i/24*Math.PI),g.tear-ry*Math.sin(i/24*Math.PI)]),oF)}else line([[g.x[f],g.tear],[g.x[f+1],g.tear]],oF,1);
  line([[g.x[ri],g.tear],[g.x[ri+1],g.t+g.back[0]]],out(aR,[.08,0,0]),1);line([[g.x[le+1],g.tear],[g.x[le],g.t+g.back[1]]],out(aL,[-.08,0,0]),1);
  if(g.tab)line(g.tab.pts,out(top,[0,.08,0]));closed.add(marks);
  /* 진열 모습 */
  panel(open,'front',rect(f,g.tear,g.b),aF);panel(open,'right',[[g.x[ri],g.tear],[g.x[ri+1],g.t+g.back[0]],[g.x[ri+1],g.b],[g.x[ri],g.b]],aR);panel(open,'back',rect(g.lid,g.t,g.b),aB);panel(open,'left',[[g.x[le],g.t+g.back[1]],[g.x[le+1],g.tear],[g.x[le+1],g.b],[g.x[le],g.b]],aL);
  let rise=0;const zb=-D/2;
  if(g.tab){
    const r=g.tab.pts,up=g.t-g.fold;rise=up+g.tab.y-g.fold;panel(open,'lid',[[xl,g.fold],...r,[xl+W,g.fold],[xl+W,g.t],[xl,g.t]],(x,y)=>[W/2-(x-xl),H+(g.t-y),zb]);
    panel(open,'lid',[[xl,g.tuck],[xl+W,g.tuck],[xl+W,g.fold],...r.slice().reverse(),[xl,g.fold]],(x,y)=>[W/2-(x-xl),H+up+(y-g.fold),zb+1.3]);
  }
  for(const G of[closed,open]){const b=add(G,new T.Mesh(new T.PlaneGeometry(W,D),lam({color:0xf4f3f0,side:T.DoubleSide})));b.rotation.x=-Math.PI/2;b.position.y=.5}
  /* 단상자 채우기 */
  const goods=new T.Group();open.add(goods);let tall=0;
  if(unit&&tray.n){
    const way=$('way').value,p=pack(way),[nx,ny,nz]=tray.n,one=unit.model.body.clone(true),mats=new Map(),rz={cw:-Math.PI/2,ccw:Math.PI/2,flat:0}[way];one.position.set(0,0,unit.model.dim[2]/2);one.scale.z=1;
    one.traverse(o=>{if(o.isLineSegments){o.userData.keep=1;return}if(!o.isMesh)return;const m=o.material;if(!mats.has(m))mats.set(m,m.map?lam({map:m.map}):lam({color:0xf2f1ee,side:m.side}));o.material=mats.get(m);o.castShadow=o.receiveShadow=true;o.userData.keep=1});
    const step=(W-2*TH)/nx,g3=.35;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){const c=new T.Group();c.add(one.clone(true));c.scale.setScalar(p.s);c.rotation.z=rz;c.position.set(-W/2+TH+step*(i+.5),p.z[1]*(j+.5)+.7,D/2-TH-.6-(p.z[2]+g3)*(k+.5));goods.add(c)}
    tall=p.z[1]*ny;
    /* 틈과 안쪽에 지는 그늘 */
    const ao=(y,z,w,h,a)=>{const c=mk(4,64),x=c.getContext('2d'),l=x.createLinearGradient(0,64,0,0);l.addColorStop(0,`rgba(20,22,28,${a})`);l.addColorStop(.35,`rgba(20,22,28,${a*.32})`);l.addColorStop(1,'rgba(20,22,28,0)');x.fillStyle=l;x.fillRect(0,0,4,64);const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));m.material.userData.own=1;m.position.set(0,y+h/2,z);open.add(m)};
    if(tall>g.b-g.tear+4)ao(g.b-g.tear-.5,D/2-TH-.25,W-1.4,Math.min(15,tall-(g.b-g.tear)),.42);if(g.tab&&tall>H-(g.t-g.fold))ao(tall-1,zb+1.6,W-1,13,.34);
  }
  scene.add(closed,open,new T.AmbientLight(0xffffff,.55));const fill=new T.DirectionalLight(0xffffff,.26);scene.add(fill,fill.target);
  const S=new T.DirectionalLight(0xffffff,.39),s=S.shadow,reach=Math.max(W,D,H+rise)*1.3;S.position.copy(new T.Vector3(-.36,1.25,.74).normalize().multiplyScalar(reach*3));S.position.y+=H/2;S.target.position.set(0,H/2,0);S.castShadow=true;s.mapSize.set(2048,2048);Object.assign(s.camera,{left:-reach,right:reach,top:reach,bottom:-reach,near:reach,far:reach*6});s.bias=-.0006;s.normalBias=1.1;s.radius=4;scene.add(S,S.target);
  const pad=Math.max(W,D)*.34,fl=new T.Mesh(new T.PlaneGeometry(W+2*pad,D+2*pad),new T.MeshBasicMaterial({map:shadowOf(W,D,pad,[[pad*.9,.26,8],[pad*.3,.26,2],[5,.34,0]]),transparent:true,depthWrite:false}));fl.material.userData.own=1;fl.rotation.x=-Math.PI/2;fl.position.y=-.1;scene.add(fl);
  M={scene,closed,open,marks,fill,floor:fl,rise};ren.shadowMap.needsUpdate=true;
}

/* ---------- 화면 ---------- */
const stage=$('stage'),view=$('view'),spin=(a,d)=>new T.Quaternion().setFromAxisAngle(new T.Vector3(...a),d*Math.PI/180),ANG={right:[-24,17],left:[24,17],front:[0,6],back:[180,10]};
function draw(w,h,pr,which){
  const g=tray.g,tall=which==='open'?g.H+M.rise:g.H;M.closed.visible=which!=='open';M.open.visible=which==='open';M.marks.visible=$('marks').checked;
  if(M.last!==which){M.last=which;ren.shadowMap.needsUpdate=true}
  const l=eye3d.lean(T,q,lk),half=Math.tan(cam.fov/2*Math.PI/180),inv=q.clone().invert();cam.aspect=w/h;const z=eye3d.fit(T,[g.W,tall,g.D],q,l,half,cam.aspect,1.17,1.2,0)/zoom,mid=new T.Vector3(0,tall/2,0);
  /* 물건과 조명은 두고 카메라를 돌린다. 그래야 그림자를 한 번만 계산하면 된다 */
  cam.quaternion.copy(inv);cam.position.set(0,0,z).applyQuaternion(inv).add(mid);M.fill.position.set(.3,.25,1).applyQuaternion(inv).add(mid);M.fill.target.position.copy(mid);cam.near=z*.05;cam.far=z*4+1000;
  M.floor.visible=$('shadow').checked;M.floor.material.opacity=clamp(cam.position.y/(tall*.25),0,1);ren.setPixelRatio(pr);ren.setSize(w,h,false);ren.setClearColor(0,0);eye3d.apply(cam,l);ren.render(M.scene,cam);
}
function step(){
  if(!dlg.open||!M)return;if(goal){q.slerp(goal,.2);if(q.angleTo(goal)<.004){q.copy(goal);goal=null}}const to=level?1:0;lk+=(to-lk)*.2;if(Math.abs(to-lk)<.01)lk=to;
  $('eye').querySelector('output').textContent=!level?'기울어진 상태':high<.5?'정면 (0도)':`위에서 ${Math.round(high)}도`;draw(stage.clientWidth,stage.clientHeight,Math.min(2,devicePixelRatio||1),state);if(goal||lk!==to)redraw();
}
let queued=false;const redraw=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;step()})}};
function sync(){
  const on=!!tray;$('empty').hidden=on||!!unit;view.hidden=$('nudge').hidden=$('eye').hidden=!on;for(const e of dlg.querySelectorAll('[data-need]'))e.disabled=!on||busy;for(const e of dlg.querySelectorAll('[data-unit]'))e.disabled=!on||!unit||busy;for(const e of dlg.querySelectorAll('[data-go],[data-pick],#rrp-open,#rrp-open2,#rrp-close'))e.disabled=busy;
  for(const b of dlg.querySelectorAll('[data-state]'))b.setAttribute('aria-pressed',b.dataset.state===state);
  const slot=(i,d,t)=>{const s=$(i);s.classList.toggle('need',!d&&!!(tray||unit));s.querySelector('span').textContent=d?d.name:t;s.querySelector('button').textContent=d?'바꾸기':'추가'};
  slot('sBox',tray,'RRP 박스 전개도를 추가해 주세요');slot('sUnit',unit,'진열할 단상자 전개도를 추가해 주세요');
  $('info').textContent=on?`RRP 박스 약 ${[tray.g.W,tray.g.D,tray.g.H].map(v=>Math.round(v)).join(' × ')} mm`:'';$('both').textContent=busy?'만드는 중…':'닫힌 모습과 진열 모습 함께 저장 (ZIP)';
  if(on&&unit&&tray.n){const[a,b,c]=tray.n;$('nx').value=a;$('ny').value=b;$('nz').value=c;$('cnt').textContent=`${a} × ${c} × ${b}층 = ${a*b*c}개`+(unit.mm?`. 단상자 ${unit.model.dim.map(v=>Math.round(v)).join(' × ')} mm`:'. 단상자가 이미지라 크기는 박스에 맞췄습니다.')}else $('cnt').textContent='';
  stage.style.background={none:'',white:'#fff'}[$('bg').value]??$('bg').value;
}
/* 가장 많이 들어가는 방향을 고른다. 같으면 위에서 아래로 읽는 쪽 */
function auto(){
  if(!tray||!unit)return;const n=w=>{const p=pack(w);return p.nx*p.ny*p.nz},b=['cw','flat'].sort((a,c)=>n(c)-n(a))[0];$('way').value=b;fill();
}
function fill(){
  const p=pack($('way').value);tray.n=p.nx&&p.ny&&p.nz?[p.nx,p.ny,p.nz]:null;
  if(!tray.n)say('이 방향으로는 단상자가 박스에 들어가지 않아요. 놓는 방향을 바꾸거나 단상자 전개도를 확인해 주세요.',true);return!!tray.n;
}
const work=async(m,f)=>{if(busy)return;busy=true;say(m);sync();try{await f()}catch(e){console.error(e);say(e.say||`처리하지 못했어요. ${e.message||''}`,true)}busy=false;sync();redraw()};

/* ---------- 열기: 넣은 파일에서 RRP 박스와 단상자를 가려낸다 ---------- */
async function take(items){ /* {name, page, rot, file} 또는 {name, canvas} */
  let box=null,one=null,odd='';const trays=new Set();
  for(const it of items)if(it.page&&!box){const vp=it.page.getViewport({scale:1,rotation:it.rot}),L=await boxKit.readLines(it.page,vp),g=window.rrpFind(L);if(g){g.foil=await foil(it.page,vp,L.fills).catch(()=>null);box={name:it.name,page:it.page,rot:it.rot,g};trays.add(it.file)}}
  /* RRP 파일의 다른 쪽(적용 예시 등)은 단상자로 보지 않는다 */
  for(const it of items)if(!one&&!trays.has(it.file)){const d=await boxKit.read(it);if(d&&d.mm&&Math.min(...d.model.dim)<9){boxKit.dispose(d);odd=it.name}else if(d)one=d}
  if(!box&&odd)throw{say:`${odd}: 단상자 전개도로 보이지 않아요. 튜브 시안이라면 위에서 "튜브"를 눌러 주세요.`};
  if(!box&&!one)throw{say:'RRP 박스나 단상자 전개도를 찾지 못했어요. RRP 박스는 앞면의 뜯는 선이 점선으로 그려지고 뚜껑이 뒷면에 달린 PDF여야 합니다.'};
  if(box){await prepare(box);if(tray)for(const k in tray.art)tray.art[k].tex.dispose();tray=box;level=true;high=17;q.copy(eye3d.rot(T,17,-24));goal=null;zoom=1}
  if(one){if(unit)boxKit.dispose(unit);unit=one}
  if(tray)state=unit?'open':'closed';say('');auto();build();
  const bad=$('msg').classList.contains('bad');if(!tray)say('단상자를 읽었어요. 이제 RRP 박스 전개도를 추가해 주세요.');else if(!unit)say('RRP 박스를 읽었어요. 진열할 단상자 전개도를 추가해 주세요. 닫힌 모습은 지금 볼 수 있습니다.');else if(!bad)say(`단상자 ${tray.n.reduce((a,b)=>a*b)}개를 채웠어요.`+(tray.g.foil?` ${tray.g.foil.name} 표시는 ${tray.g.foil.name==='은박'?'은색':'금색'}으로 바꿨어요.`:'')+(tray.g.tab?'':' 뚜껑의 광고판 칼선은 찾지 못해 뚜껑 없이 보여 줍니다.'));
}
const files=fs=>{fs=[...fs];if(fs.length)work('전개도를 읽는 중…',async()=>{
  const items=[];for(const f of fs){const name=f.name.replace(/\.[^.]+$/,'');try{
    if(/\.(jpe?g|png|webp)$/i.test(f.name)){const b=await createImageBitmap(f),c=mk(b.width,b.height),x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0);items.push({name,canvas:c,file:f})}
    else{const doc=await app.load(new Uint8Array(await f.arrayBuffer()));for(let i=1;i<=Math.min(doc.numPages,6);i++){const page=await doc.getPage(i);items.push({name,page,rot:page.rotate,file:f})}}
  }catch(e){console.error(e);throw{say:`${f.name}: ${e.name==='PasswordException'?'열기 암호가 걸려 있어 열 수 없어요.':'읽을 수 없는 파일이에요. PDF, JPG, PNG, WEBP를 넣어 주세요.'}`}}}
  await take(items);
})};

/* ---------- 저장 ---------- */
async function picture(which){
  const w=1500,h=Math.round(w*clamp(stage.clientHeight/stage.clientWidth,.8,1.2)),z=zoom;zoom=Math.min(zoom,1)*.88;ren.shadowMap.needsUpdate=true;draw(w,h,2,which);zoom=z;
  const c=mk(w*2,h*2),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(ren.domElement,0,0);const d=x.getImageData(0,0,c.width,c.height).data;let a=c.width,b=c.height,e=0,f=0;for(let j=0;j<c.height;j+=2)for(let i=0;i<c.width;i+=2)if(d[(j*c.width+i)*4+3]>6){a=Math.min(a,i);e=Math.max(e,i);b=Math.min(b,j);f=Math.max(f,j)}
  const m=60,o=mk(Math.min(c.width,e+m)-Math.max(0,a-m),Math.min(c.height,f+m)-Math.max(0,b-m)),y=o.getContext('2d'),bg=$('bg').value;if(bg!=='none'){y.fillStyle=bg==='white'?'#fff':bg;y.fillRect(0,0,o.width,o.height)}y.drawImage(c,-Math.max(0,a-m),-Math.max(0,b-m));
  return new Promise((ok,no)=>o.toBlob(v=>v?ok(v):no(Error('이미지를 만들지 못했어요.')),'image/png'));
}
async function save(how){
  if(!tray||busy)return;busy=true;say('만드는 중…');sync();const nm=tray.name.replace(/[\\/:*?"<>|]/g,'_'),L={closed:'닫힌모습',open:'진열모습'};
  try{
    if(goal){q.copy(goal);goal=null}lk=level?1:0;
    if(how==='png'){const b=await picture(state);say('저장 확인을 기다리는 중…');say(await app.deliver(`${nm}_${L[state]}.png`,b))}
    else{
      const two=[];for(const k of['closed','open'])two.push([`${nm}_${L[k]}.png`,await picture(k)]);
      if(how==='zip'){const z=new JSZip();for(const[n,b]of two)z.file(n,b);const b=await z.generateAsync({type:'blob',compression:'STORE'});say('저장 확인을 기다리는 중…');say(await app.deliver(`${nm}_3D.zip`,b))}
      else{busy=false;say(await app.open(two.map(([n,b])=>new File([b],n)))?'PDF 맨 뒤에 두 장을 추가했어요. 닫으면 볼 수 있습니다.':'PDF에 추가하지 못했어요.')}
    }
  }catch(e){console.error(e);say(app.why(e),e.code!=='declined')}
  busy=false;sync();redraw();
}

/* ---------- 조작 ---------- */
const on=(i,f,e='click')=>$(i).addEventListener(e,f),turn=(e,y,now)=>{high=clamp(e,0,70);level=true;const g=eye3d.rot(T,high,y);if(now){q.copy(g);goal=null}else goal=g;redraw()},yaw=()=>eye3d.read(T,goal??q).y,eyeNow=()=>level?high:clamp(eye3d.read(T,goal??q).e,0,70);
for(const b of dlg.querySelectorAll('[data-state]'))b.addEventListener('click',()=>{state=b.dataset.state;sync();redraw()});
for(const b of dlg.querySelectorAll('[data-ang]'))b.addEventListener('click',()=>{const[y,e]=ANG[b.dataset.ang];zoom=1;turn(e,y)});
for(const b of dlg.querySelectorAll('[data-eye]')){const s=+b.dataset.eye;eye3d.hold(b,()=>turn(eyeNow()+s*$('step').value,yaw()),d=>turn(eyeNow()+s*d*24,yaw(),true))}
/* 좌우는 바닥에 놓인 채로 돌고, 나머지는 박스를 기울인다 */
const AX={u:[-1,0,0],d:[1,0,0],cc:[0,0,1],cw:[0,0,-1]},nudge=(k,d)=>{if((k==='l'||k==='r')&&level)return turn(high,yaw()+(k==='r'?d:-d));level=false;goal=spin(AX[k]??[0,k==='r'?1:-1,0],d).multiply(goal??q.clone()).normalize();redraw()};
for(const b of dlg.querySelectorAll('[data-nudge]'))eye3d.hold(b,()=>nudge(b.dataset.nudge,+$('step').value),d=>{nudge(b.dataset.nudge,d*28);if(goal){q.copy(goal);goal=null}});
dlg.addEventListener('keydown',e=>{const k={ArrowUp:'u',ArrowDown:'d',ArrowLeft:'l',ArrowRight:'r'}[e.key];if(!k||!tray||e.target.matches('input,select'))return;e.preventDefault();nudge(k,e.shiftKey?1:+$('step').value)});
const pos=e=>{const r=stage.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};let drag=null;
view.addEventListener('pointerdown',e=>{drag=pos(e);goal=null;view.setPointerCapture(e.pointerId)});view.addEventListener('pointermove',e=>{if(!drag)return;level=false;const p=pos(e);q.premultiply(spin([0,1,0],(p[0]-drag[0])*.45)).premultiply(spin([1,0,0],(p[1]-drag[1])*.45)).normalize();drag=p;redraw()});
for(const n of['pointerup','pointercancel'])view.addEventListener(n,()=>{drag=null});view.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.4,6);redraw()},{passive:false});
for(const b of dlg.querySelectorAll('[data-pick]'))b.addEventListener('click',()=>$('file').click());for(const i of['open','open2'])on(i,()=>$('file').click());
on('file',e=>{const f=[...e.target.files];e.target.value='';files(f)},'change');dlg.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();document.getElementById('board').classList.remove('over');if(!busy)files(e.dataTransfer.files)});
on('way',()=>{if(fill())say('놓는 방향을 바꿨어요.');build();sync();redraw()},'change');
for(const[i,k]of[['nx',0],['ny',1],['nz',2]])on(i,()=>{if(!tray?.n)return sync();const p=pack($('way').value),max=[p.nx,p.ny,p.nz][k],v=Math.round(+$(i).value)||1;tray.n[k]=clamp(v,1,max);say(v>max?`이 방향에는 최대 ${max}개까지 들어갑니다.`:'개수를 바꿨어요.',v>max);build();sync();redraw()},'change');
for(const i of['bg','shadow','marks'])on(i,()=>{sync();redraw()},'change');on('png',()=>save('png'));on('both',()=>save('zip'));on('pdf',()=>save('pdf'));addEventListener('resize',()=>{if(dlg.open)redraw()});
const clear=()=>{drop();if(tray)for(const k in tray.art)tray.art[k].tex.dispose();if(unit)boxKit.dispose(unit);tray=unit=null;state='open';say('')},shut=()=>{if(busy)return;clear();dlg.close();view3d.box.clear();view3d.tube.clear()};
on('close',shut);dlg.addEventListener('cancel',e=>{if(e.target!==dlg)return;e.preventDefault();shut()});
const enter=async()=>{
  dlg.showModal();sync();if(tray||unit)return redraw();
  await work('3D 화면을 준비하는 중…',async()=>{
    if(!ren){if(!await boxKit.ready())throw{say:'이 브라우저에서는 3D를 표시할 수 없어요. 크롬이나 엣지의 최신 버전에서 열어 주세요.'};T=window.THREE;ren=new T.WebGLRenderer({canvas:view,antialias:true,alpha:true,preserveDrawingBuffer:true});ren.outputEncoding=T.sRGBEncoding;ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;ren.shadowMap.autoUpdate=false;cam=new T.PerspectiveCamera(18,1,1,20000);q=new T.Quaternion()}
    say('');const items=[];for(const o of app.picked().slice(0,6)){if(o.s.im||o.crop)items.push({name:o.s.name,canvas:await app.pageCanvas(o),file:o});else{const page=await o.s.doc.getPage(o.i+1);items.push({name:o.s.name,page,rot:(page.rotate+o.rot)%360,file:o.s})}}
    if(items.length)await take(items);
  });
};
(window.view3d??={}).rrp={enter,leave:()=>dlg.close(),busy:()=>busy,clear};
}
