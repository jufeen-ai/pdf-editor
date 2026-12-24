/* 눈높이: 상자와 튜브가 함께 쓴다. rot은 바닥에 선 자세에서 화면까지의 회전 */
window.eye3d={
  /* 바닥은 그대로 두고 보는 눈의 높이(e)와 좌우 방향(y)만 읽는다. 기울어져 있어도 좌우 방향은 살린다 */
  read(T,rot){const i=rot.clone().invert(),c=new T.Vector3(0,0,1).applyQuaternion(i),u=new T.Vector3(0,1,0).applyQuaternion(i),e=Math.asin(Math.max(-1,Math.min(1,c.y))),s=Math.sin(e),k=Math.cos(e);return{e:e*180/Math.PI,y:Math.atan2(-(c.x*k-u.x*s),c.z*k-u.z*s)*180/Math.PI}},
  rot(T,e,y){const r=Math.PI/180;return new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),e*r).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),y*r))},
  /* 세로선이 모이지 않게 하는 원근 보정값. 아주 높은 데서 볼 때는 자연스럽게 풀어 준다 */
  lean(T,rot,k){const u=new T.Vector3(0,1,0).applyQuaternion(rot),m=u.x*u.x+u.y*u.y,e=Math.asin(Math.min(1,Math.abs(u.z)))*180/Math.PI,f=Math.max(0,Math.min(1,(68-e)/36));return m<.02?[0,0]:[u.x*u.z/m*k*f,u.y*u.z/m*k*f]},
  apply(cam,l){cam.updateProjectionMatrix();cam.projectionMatrix.elements[3]+=l[0];cam.projectionMatrix.elements[7]+=l[1]},
  /* 여덟 모서리가 모두 화면에 들어오는 거리 */
  fit(T,s,rot,l,half,asp,mx,my,more){let z=0;const v=new T.Vector3();for(let i=0;i<8;i++){v.set(s[0]/2*(i&1?1:-1),s[1]/2*(i&2?1:-1),s[2]/2*(i&4?1:-1)).applyQuaternion(rot);const o=v.z-l[0]*v.x-l[1]*v.y;z=Math.max(z,Math.abs(v.x)*mx/(half*asp)+o,(Math.abs(v.y)*my+more)/half+o)}return z},
  /* 한 번 누르면 once, 누르고 있으면 run(초)를 계속 */
  hold(b,once,run){let w=0,r=0;const stop=()=>{clearTimeout(w);cancelAnimationFrame(r)};b.addEventListener('pointerdown',e=>{if(e.button)return;b.setPointerCapture(e.pointerId);stop();once();w=setTimeout(()=>{let a=performance.now();const go=n=>{const d=Math.min(.05,Math.max(0,(n-a)/1000));a=n;run(d);r=requestAnimationFrame(go)};r=requestAnimationFrame(go)},420)});for(const n of['pointerup','pointercancel','lostpointercapture','blur'])b.addEventListener(n,stop);b.addEventListener('click',e=>{if(e.detail===0)once()})}
};
/* 3D 상자 앱: 단상자 전개도의 접는 선을 읽어 접힌 모형으로 보여 준다.
   전개도는 면 네 개가 위아래로 이어지고 양옆에 뚜껑이 달린 모양으로 다룬다. 면이 좌우로 이어진 전개도는 90도 돌려서 같은 방식으로 읽는다(turn) */
{
const $=i=>document.getElementById(i),app=window.pdfApp,dlg=$('bx'),stage=$('bxStage'),view=$('bxView'),flat=$('bxFlat'),fx=flat.getContext('2d');
const MAXD=6,mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c},clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
/* designs: {name, w, h(mm), mm(실제 치수를 아는지), segs, hide, art(캔버스), L(면 배치), on, model} */
let ds=[],cur=0,mode='3d',busy=false,T=null,ren=null,scene=null,cam=null,q=null,goal=null,zoom=1,maxTex=4096,token=0;
const say=(t,bad)=>{$('bxMsg').textContent=t;$('bxMsg').classList.toggle('bad',!!bad)};

/* ---------- 선 읽기 ---------- */
/* PDF의 그리기 명령을 따라가며 그어진 직선을 mm 좌표로 모은다. 색이 진한 큰 테두리(무코팅 표시 등)는 안내선으로 따로 적는다 */
async function readLines(pg,vp){
  const O=pdfjsLib.OPS,{fnArray:F,argsArray:R}=await pg.getOperatorList(),mul=pdfjsLib.Util.transform,K=25.4/72;
  let m=vp.transform.map(v=>v*K),st={m,lw:1,sc:'#000000',fc:'#000000'},path=[];const stack=[],segs=[],curves=[],fills=[],guides=new Set();
  const hex=a=>'#'+[0,1,2].map(i=>Math.round(a[i]).toString(16).padStart(2,'0')).join(''),pt=(x,y)=>[st.m[0]*x+st.m[2]*y+st.m[4],st.m[1]*x+st.m[3]*y+st.m[5]];
  const stroke=()=>{const s=st.sc+'|'+st.lw.toFixed(3);if(st.sc!=='#ffffff')for(const sp of path)for(let i=1;i<sp.length;i++)(sp[i].c?curves:segs).push({a:sp[i-1].p,b:sp[i].p,s,c:sp[i].c})};
  const fill=()=>{
    const at=path.flat().map(v=>v.p);if(at.length>2){const X=at.map(v=>v[0]),Y=at.map(v=>v[1]);fills.push({c:st.fc,x0:Math.min(...X),x1:Math.max(...X),y0:Math.min(...Y),y1:Math.max(...Y)})}
    const c=[1,3,5].map(i=>parseInt(st.fc.slice(i,i+2),16));if(Math.max(...c)-Math.min(...c)<110||path.some(s=>s.some(v=>v.c)))return;
    let area=0,x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const s of path){let a=0;s.forEach((v,i)=>{const n=s[(i+1)%s.length].p;a+=v.p[0]*n[1]-n[0]*v.p[1];x0=Math.min(x0,v.p[0]);x1=Math.max(x1,v.p[0]);y0=Math.min(y0,v.p[1]);y1=Math.max(y1,v.p[1])});area+=a/2}
    if(x1-x0>9&&y1-y0>9&&Math.abs(area)<(x1-x0)*(y1-y0)*.2)guides.add(st.fc);
  };
  for(let i=0;i<F.length;i++){
    const f=F[i],a=R[i];
    if(f===O.save)stack.push({...st});else if(f===O.restore){if(stack.length)st=stack.pop()}
    else if(f===O.transform)st.m=mul(st.m,a);
    else if(f===O.paintFormXObjectBegin){stack.push({...st});if(a[0])st.m=mul(st.m,a[0])}else if(f===O.paintFormXObjectEnd){if(stack.length)st=stack.pop()}
    else if(f===O.setLineWidth)st.lw=a[0];else if(f===O.setGState){for(const[k,v]of a[0])if(k==='LW')st.lw=v}
    else if(f===O.setStrokeRGBColor)st.sc=hex(a);else if(f===O.setFillRGBColor)st.fc=hex(a);
    else if(f===O.constructPath){
      path=[];let n=0,sp=null;const c=a[1],go=(x,y,cv)=>{const p={p:pt(x,y),c:cv};if(sp)sp.push(p);else path.push(sp=[p])};
      for(const o of a[0]){
        if(o===O.moveTo){path.push(sp=[{p:pt(c[n],c[n+1])}]);n+=2}
        else if(o===O.lineTo){go(c[n],c[n+1]);n+=2}
        else if(o===O.curveTo){go(c[n+4],c[n+5],[pt(c[n],c[n+1]),pt(c[n+2],c[n+3])]);n+=6}else if(o===O.curveTo2||o===O.curveTo3){const m=pt(c[n],c[n+1]);go(c[n+2],c[n+3],o===O.curveTo2?[sp?.at(-1)?.p??m,m]:[m,pt(c[n+2],c[n+3])]);n+=4}
        else if(o===O.closePath){if(sp)sp.push({p:sp[0].p})}
        else if(o===O.rectangle){const[x,y,w,h]=c.slice(n,n+4);n+=4;path.push([[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]].map(v=>({p:pt(...v)})));sp=null}
      }
    }
    else if(f===O.stroke||f===O.closeStroke)stroke();
    else if(f===O.fill||f===O.eoFill)fill();
    else if(f===O.fillStroke||f===O.eoFillStroke||f===O.closeFillStroke||f===O.closeEOFillStroke){fill();stroke()}
  }
  return{segs,guides,curves,fills};
}
/* 선 정보가 없는 이미지: 양옆이 밝은 가느다란 어두운 줄을 찾는다 */
function rasterLines(art,w,h){
  const k=Math.min(1,1400/Math.max(art.width,art.height)),W=Math.round(art.width*k),H=Math.round(art.height*k),c=mk(W,H),x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(art,0,0,W,H);
  const d=x.getImageData(0,0,W,H).data,l=new Uint8Array(W*H);for(let i=0;i<l.length;i++)l[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;
  const segs=[],s='raster',R=3;
  const scan=(n,m,at,push)=>{for(let j=R;j<n-R;j++){let a=-1,last=-9;for(let i=0;i<=m;i++){const v=i<m?at(j,i):0,on=i<m&&v<at(j-R,i)-28&&v<at(j+R,i)-28&&v<=at(j-1,i)&&v<=at(j+1,i);if(on){if(a<0)a=i;last=i}else if(a>=0&&i-last>3){if(last-a>m*.03)push(j+.5,a,last);a=-1}}}};
  scan(H,W,(j,i)=>l[j*W+i],(y,a,b)=>segs.push({a:[a*w/W,y*h/H],b:[b*w/W,y*h/H],s}));scan(W,H,(j,i)=>l[i*W+j],(y,a,b)=>segs.push({a:[y*w/W,a*h/H],b:[y*w/W,b*h/H],s}));
  return{segs,guides:new Set()};
}

/* ---------- 면 찾기 ---------- */
const union=(r,gap=0)=>{r.sort((a,b)=>a[0]-b[0]);const o=[];for(const[a,b]of r){const l=o.at(-1);if(l&&a<=l[1]+gap)l[1]=Math.max(l[1],b);else o.push([a,b])}return o};
const total=r=>r.reduce((s,[a,b])=>s+b-a,0);
function levels(segs){
  const h=segs.filter(s=>Math.abs(s.a[1]-s.b[1])<.35&&Math.abs(s.a[0]-s.b[0])>1.5).map(s=>({y:(s.a[1]+s.b[1])/2,r:[Math.min(s.a[0],s.b[0]),Math.max(s.a[0],s.b[0])]})).sort((a,b)=>a.y-b.y),out=[];
  for(const s of h){const l=out.at(-1);if(l&&s.y-l.y0<.9){l.rs.push(s)}else out.push({y0:s.y,rs:[s]})}
  return out.map(l=>{const u=union(l.rs.map(s=>[...s.r])),len=total(u);let y=0,w=0;for(const s of l.rs){const n=s.r[1]-s.r[0];y+=s.y*n;w+=n}return{y:y/w,len,x0:u[0][0],x1:u.at(-1)[1]}});
}
function find(segs,pw){
  const lv=levels(segs).filter(l=>l.len>pw*.12).sort((a,b)=>b.len-a.len).slice(0,26).sort((a,b)=>a.y-b.y);let best=null;
  for(let a=0;a<lv.length;a++)for(let b=a+1;b<lv.length;b++){const s1=lv[b].y-lv[a].y;if(s1<pw*.02)continue;
    for(let c=b+1;c<lv.length;c++){const s2=lv[c].y-lv[b].y;if(s2<pw*.02)continue;
      for(let d=c+1;d<lv.length;d++){const s3=lv[d].y-lv[c].y,t1=Math.max(1.6,s1*.08);if(s3>s1+t1)break;if(s3<s1-t1)continue;
        for(let e=d+1;e<lv.length;e++){const s4=lv[e].y-lv[d].y,t2=Math.max(1.6,s2*.08);if(s4>s2+t2)break;if(s4<s2-t2)continue;
          const g=[a,b,c,d,e].map(i=>lv[i]),x0=Math.min(...g.map(l=>l.x0)),x1=Math.max(...g.map(l=>l.x1)),w=x1-x0,cov=Math.min(...g.map(l=>l.len))/w,al=Math.max(...g.map(l=>Math.abs(l.x0-x0)+Math.abs(l.x1-x1)))/w;
          if(cov<.72||al>.12)continue;
          const score=(s1+s2+s3+s4)*w*cov*(1-(Math.abs(s1-s3)+Math.abs(s2-s4))/(s1+s2))*(1-al);if(!best||score>best.score)best={score,g,x0,x1}}}}}
  return best;
}
/* 찾은 다섯 줄로 면, 뚜껑, 풀칠면을 정한다 */
function build(segs,f,w,h){
  const y=f.g.map(l=>l.y),V=segs.filter(s=>Math.abs(s.a[0]-s.b[0])<.35&&Math.abs(s.a[1]-s.b[1])>.8).map(s=>({x:(s.a[0]+s.b[0])/2,a:Math.min(s.a[1],s.b[1]),b:Math.max(s.a[1],s.b[1])}));
  const mid=(k,v)=>{const s=f.g.map(l=>l[k]).sort((a,b)=>a-b);return s[2]};
  const X0=mid('x0'),X1=mid('x1'),panels=[];
  for(let i=0;i<4;i++){
    const H=y[i+1]-y[i],inn=V.filter(v=>v.b>y[i]+.5&&v.a<y[i+1]-.5&&v.a>y[i]-1.5&&v.b<y[i+1]+1.5),at=x=>total(union(inn.filter(v=>Math.abs(v.x-x)<.4).map(v=>[v.a,v.b])));
    const edge=(x,dir)=>{let b=null;for(const v of inn)if(Math.abs(v.x-x)<Math.max(2,w*.012)){const n=at(v.x);if(n>H*.45&&(!b||n>b.n))b={x:v.x,n}}return b?b.x:x};
    const flap=(x,dir)=>{let far=null;for(const v of inn){const d=(v.x-x)*dir;if(d>Math.max(3,H*.08)&&d<Math.max(y[2]-y[0],20)*1.1&&at(v.x)>H*.22&&(!far||d>far.d))far={d,x:v.x}}if(!far)return null;const u=inn.filter(v=>Math.abs(v.x-far.x)<.4);return{x:far.x,a:Math.min(...u.map(v=>v.a)),b:Math.max(...u.map(v=>v.b))}};
    const xL=edge(X0),xR=edge(X1);panels.push({xL,xR,L:flap(xL,-1),R:flap(xR,1)});
  }
  const wide=(X1-X0)*.6,g=levels(segs).filter(l=>l.len>wide&&(l.y>y[4]+3&&l.y<y[4]+(y[2]-y[0])*.7||l.y<y[0]-3&&l.y>y[0]-(y[2]-y[0])*.7)).sort((a,b)=>b.len-a.len)[0];
  /* 넓은 두 면이 앞뒤, 먼저 나오는 쪽이 앞 */
  const front=y[1]-y[0]>=y[2]-y[1]?0:1;
  return{y,panels,glue:g?g.y:null,front,lid:{L:front,R:front}};
}
function detect(d){
  const by=new Map();for(const s of d.segs){if(!by.has(s.s))by.set(s.s,[]);by.get(s.s).push(s)}
  const sets=[...by.values()].filter(v=>v.length>5);if(by.size>1)sets.push(d.segs);
  let best=null;
  for(const turn of[false,true])for(const set of sets){
    /* turn: 시계 방향 90도. (x,y) → (h-y, x) */
    const s=turn?set.map(o=>({a:[d.h-o.a[1],o.a[0]],b:[d.h-o.b[1],o.b[0]],s:o.s})):set,w=turn?d.h:d.w,f=find(s,w);
    if(f&&(!best||f.score>best.f.score*1.02))best={f,s,turn,w,h:turn?d.w:d.h};
  }
  if(!best)return null;
  const L=build(best.s,best.f,best.w,best.h);L.turn=best.turn;L.auto=true;
  L.styles=new Set(best.f.g.flatMap(l=>best.s.filter(o=>Math.abs(o.a[1]-l.y)<.9&&Math.abs(o.b[1]-l.y)<.9&&Math.abs(o.a[0]-o.b[0])>1.5).map(o=>o.s)));
  return L;
}
function guess(d){
  const x0=d.w*.18,x1=d.w*.82,H=d.h*.84,y0=d.h*.05,k=[.18,.32,.18,.32],y=[y0];for(const v of k)y.push(y.at(-1)+v*H);
  const fl=d.w*.14,p=i=>({xL:x0,xR:x1,L:{x:x0-fl,a:y[i]+2,b:y[i+1]-2},R:{x:x1+fl,a:y[i]+2,b:y[i+1]-2}});
  return{turn:false,auto:false,y,panels:[0,1,2,3].map(p),glue:null,front:1,lid:{L:1,R:1},styles:new Set()};
}

/* ---------- 은박, 금박 ---------- */
/* "은박", "금박" 글자 옆의 색 견본을 찾아, 그 색으로 칠한 자리를 박으로 본다. hot은 직접 고를 수 있는 진한 색들 */
async function foilOf(page,rot,fills){
  const vp=page.getViewport({scale:1,rotation:rot}),K=25.4/72,on=new Map(),area=new Map();fills??=(await readLines(page,vp)).fills;
  const hot=fills.filter(f=>{const c=[1,3,5].map(i=>parseInt(f.c.slice(i,i+2),16));return Math.max(...c)-Math.min(...c)>110&&f.x1-f.x0>4&&f.y1-f.y0>1.5});for(const f of hot)area.set(f.c,(area.get(f.c)??0)+(f.x1-f.x0)*(f.y1-f.y0));
  try{
    const near=new Map();for(const t of(await page.getTextContent()).items){const m=/([은금])\s*박/.exec(t.str);if(!m)continue;const[x,y]=vp.convertToViewportPoint(t.transform[4],t.transform[5]).map(v=>v*K);for(const f of hot){const d=Math.max(0,x-f.x1,f.x0-x)+3*Math.max(0,f.y0-y,y-3-f.y1);if(d<30&&d<(near.get(m[1])?.d??1e9))near.set(m[1],{d,c:f.c})}}
    for(const[k,v]of near)on.set(v.c,k)
  }catch(e){console.warn(e)}
  return{on,hot:[...area].filter(([c,a])=>a>40||on.has(c)).sort((a,b)=>on.has(b[0])-on.has(a[0])||b[1]-a[1]).slice(0,6).map(v=>v[0])};
}
const METAL={은:['#959ba2','#c2c7cc','#f4f5f6','#b8bdc3','#80878f','#a9afb6','#dadde1','#959ba2','#a3a9b0'],금:['#b98f3c','#e6c983','#fff3d0','#dab663','#a87d2f','#d0a752','#f3dda4','#b98f3c','#cfa755']};
/* 그림을 그리는 동안만, 박 색으로 칠하는 자리에 빛이 흐르는 금속 색을 칠한다. mm는 1mm의 픽셀 수 */
async function foilPaint(on,mm,run){
  if(!on?.size)return run();const P=CanvasRenderingContext2D.prototype,F=P.fill,X=P.fillText,S=P.stroke,kind=v=>typeof v==='string'?on.get(v.toLowerCase()):0;
  const metal=(x,k)=>{const m=METAL[k],L=62*mm,g=x.createLinearGradient(0,0,L*12,L*3.2),at=[0,.17,.3,.42,.6,.76,.89,1];for(let i=0;i<12;i++)at.forEach((a,j)=>g.addColorStop(Math.min(1,(i+a)/12),m[j]));return g};
  P.fill=function(...a){const k=kind(this.fillStyle);if(!k)return F.apply(this,a);const old=this.fillStyle,T0=this.getTransform();if(a[0]instanceof Path2D)this.fillStyle=METAL[k][8];else{this.setTransform(1,0,0,1,0,0);this.fillStyle=metal(this,k)}F.apply(this,a);this.setTransform(T0);this.fillStyle=old};
  P.fillText=function(...a){const k=kind(this.fillStyle);if(!k)return X.apply(this,a);const o=this.fillStyle;this.fillStyle=METAL[k][8];X.apply(this,a);this.fillStyle=o};
  P.stroke=function(...a){const k=kind(this.strokeStyle);if(!k)return S.apply(this,a);const o=this.strokeStyle;this.strokeStyle=METAL[k][8];S.apply(this,a);this.strokeStyle=o};
  try{return await run()}finally{P.fill=F;P.fillText=X;P.stroke=S}
}
/* 박으로 볼 색을 켜고 끄는 단추들 */
function foilChips(box,list,change){
  const hot=[...new Set(list.flatMap(f=>f?.hot??[]))];box.hidden=!hot.length;
  box.querySelector('div').replaceChildren(...hot.map(c=>{const own=list.filter(f=>f?.hot.includes(c)),k=own.map(f=>f.on.get(c)).find(Boolean),b=document.createElement('button'),i=document.createElement('i'),s=document.createElement('span');i.style.background=c;s.textContent=k?k+'색':'그대로';b.setAttribute('aria-pressed',!!k);b.setAttribute('aria-label',`이 색을 ${k?'원래대로':'은박으로'}`);b.append(i,'→ ',s);b.addEventListener('click',()=>{for(const f of own)k?f.on.delete(c):f.on.set(c,'은');change()});return b}));
}

/* ---------- 그림 준비 ---------- */
/* 칼선과 안내선을 뺀 그림은, 그 굵기와 색으로 긋는 순간만 건너뛰게 해서 만든다. 배경 무늬 위의 칼선도 흔적 없이 빠진다 */
async function render(d,clean){
  const px=clamp(maxTex/Math.max(d.w,d.h),1,600/25.4);
  if(!d.page)return d.src;
  const pg=d.page,vp=pg.getViewport({scale:px*25.4/72,rotation:d.rot}),c=mk(Math.round(vp.width),Math.round(vp.height)),x=c.getContext('2d',{alpha:false,willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  const P=CanvasRenderingContext2D.prototype,S=P.stroke,F=P.fill,st=d.L?.styles,gd=d.guides;
  if(clean){
    P.stroke=function(...a){if(st?.size&&typeof this.strokeStyle==='string'&&st.has(this.strokeStyle+'|'+this.lineWidth.toFixed(3)))return;return S.apply(this,a)};
    P.fill=function(...a){if(gd.has(this.fillStyle))return;return F.apply(this,a)};
  }
  try{await foilPaint(d.foil?.on,px,()=>pg.render({canvasContext:x,viewport:vp}).promise)}finally{P.stroke=S;P.fill=F}
  return c;
}
/* 모형에 쓸 그림. turn이면 90도 돌린다 */
function turned(c,turn){if(!turn)return c;const o=mk(c.height,c.width),x=o.getContext('2d');x.translate(c.height,0);x.rotate(Math.PI/2);x.drawImage(c,0,0);return o}
async function prepare(d){
  d.clean=await render(d,$('bxHide').checked);d.art=turned(d.clean,d.L.turn);d.aw=d.L.turn?d.h:d.w;d.ah=d.L.turn?d.w:d.h;
}
/* 글자가 인쇄된 뚜껑을 겉으로 */
function pickLids(d){
  const L=d.L,k=d.art.width/d.aw,x=d.art.getContext('2d',{willReadFrequently:true}),o=[L.front,L.front+2];
  for(const s of['L','R']){
    const ink=o.map(i=>{const p=L.panels[i],f=p[s];if(!f)return-1;const e=s==='L'?p.xL:p.xR,a=Math.min(e,f.x)+1.8,w=Math.abs(e-f.x)-3.6,y=L.y[i]+4,h=L.y[i+1]-L.y[i]-8;if(w<1||h<1)return 0;const im=x.getImageData(a*k,y*k,Math.max(1,w*k),Math.max(1,h*k)).data;let n=0;for(let j=0;j<im.length;j+=16)if(im[j]+im[j+1]+im[j+2]<600)n++;return n/(im.length/16)});
    L.lid[s]=ink[1]>ink[0]*1.3+.002?o[1]:o[0];
  }
}

/* ---------- 3D ---------- */
const FOLD=()=>+$('bxFold').value/100,ease=(t,a,b)=>{t=clamp((t-a)/(b-a),0,1);return t*t*(3-2*t)};
function start3d(){
  if(ren)return true;T=window.THREE;
  try{ren=new T.WebGLRenderer({canvas:view,antialias:true,alpha:true,preserveDrawingBuffer:true})}catch(e){console.error(e);return false}
  ren.outputEncoding=T.sRGBEncoding;ren.autoClear=false;maxTex=Math.min(4096,ren.capabilities.maxTextureSize);cam=new T.PerspectiveCamera(20,1,1,20000);q=new T.Quaternion();return true;
}
function dispose(d){if(!d.model)return;d.model.root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});d.model.tex.dispose();d.model.ground?.sh.material.map?.dispose();d.model=null}
/* 옆면 둘은 겹치는 여유 때문에 0.5mm쯤 다르다. 큰 쪽을 두께로 본다 */
const depth=L=>L.front?Math.max(L.y[1]-L.y[0],L.y[3]-L.y[2]):Math.max(L.y[2]-L.y[1],L.y[4]-L.y[3]);
function model(d){
  dispose(d);const L=d.L,tex=new T.CanvasTexture(d.art);tex.encoding=T.sRGBEncoding;tex.anisotropy=ren.capabilities.getMaxAnisotropy();
  const root=new T.Group(),body=new T.Group(),faces=[],W=d.aw,Hh=d.ah,n=L.front,P=L.panels,y=L.y,cx=(P[n].xL+P[n].xR)/2;root.add(body);
  const H=y[n+1]-y[n],D=depth(L),IN=.22;
  /* pts: 전개도 좌표(mm). org: 이 그룹의 원점이 되는 전개도 좌표 */
  const face=(g,pts,org,line)=>{
    const s=new T.Shape(pts.map(p=>new T.Vector2(p[0]-org[0],org[1]-p[1]))),geo=new T.ShapeGeometry(s),ps=geo.attributes.position,uv=geo.attributes.uv,xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),bx=[Math.min(...xs)+IN,Math.max(...xs)-IN,Math.min(...ys)+IN,Math.max(...ys)-IN];
    for(let i=0;i<ps.count;i++)uv.setXY(i,clamp(ps.getX(i)+org[0],bx[0],bx[1])/W,1-clamp(org[1]-ps.getY(i),bx[2],bx[3])/Hh);
    const a=new T.Mesh(geo,new T.MeshBasicMaterial({map:tex})),b=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.BackSide}));g.add(a,b);faces.push({m:a,s:1},{m:b,s:-1});
    if(line){const e=new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:0xbdbdbd}));g.add(e)}
  };
  const joints=[];
  const flaps=(i,g,org)=>{
    const p=P[i];for(const s of['L','R']){
      const f=p[s];if(!f)continue;const e=s==='L'?p.xL:p.xR,dir=s==='L'?-1:1,big=(i-n)%2===0,outer=big&&L.lid[s]===i,h=new T.Group(),oy=org[1],a=y[i],b=y[i+1],t=.4;
      const w=Math.min(Math.abs(f.x-e),big?D:H),x=e+dir*w,ta=clamp(f.a-a,.3,(b-a)*.35),tb=clamp(b-f.b,.3,(b-a)*.35),c=Math.min(w*.3,3);
      face(h,[[e,a+.15],[x-dir*c,a+ta*t],[x,a+ta],[x,b-tb],[x-dir*c,b-tb*t],[e,b-.15]],[e,oy],outer);
      h.position.set(e-org[0],0,0);h.userData={x:e-org[0]};g.add(h);
      joints.push(k=>{const u=outer?ease(k,.82,1):big?ease(k,.68,.86):ease(k,.52,.7),inset=outer?0:big?.35:.7;h.rotation.y=dir*u*Math.PI/2;h.position.x=h.userData.x-dir*inset*u});
    }
  };
  const quad=(i)=>[[P[i].xL,y[i]],[P[i].xR,y[i]],[P[i].xR,y[i+1]],[P[i].xL,y[i+1]]];
  face(body,quad(n),[cx,(y[n]+y[n+1])/2],true);flaps(n,body,[cx,(y[n]+y[n+1])/2]);
  const chain=(dir)=>{ /* dir -1: 위로, 1: 아래로 */
    let g=body,o=(y[n]+y[n+1])/2,k=0;
    for(let i=n+dir;;i+=dir){
      const isGlue=i<0||i>3;if(isGlue&&(L.glue===null||(i<0)!==(L.glue<y[0])))break;
      const j=dir<0?y[i+1]:y[i],h=new T.Group();h.position.set(0,o-j,0);g.add(h);
      if(isGlue)face(h,[[P[0].xL+1,j],[P[0].xR-1,j],[P[0].xR-4,L.glue],[P[0].xL+4,L.glue]],[cx,j],false);else{face(h,quad(i),[cx,j],true);flaps(i,h,[cx,j])}
      const at=k++;joints.push(t=>{const u=ease(t,.04*at,.5+.02*at);h.rotation.x=dir*u*Math.PI/2;if(isGlue)h.position.y=o0(h)+dir*.5*u});h.userData={y:o-j};
      if(isGlue)break;g=h;o=j;
    }
  };
  const o0=h=>h.userData.y;chain(-1);chain(1);
  const x0=Math.min(...P.map(p=>p.L?.x??p.xL)),x1=Math.max(...P.map(p=>p.R?.x??p.xR)),ya=Math.min(y[0],L.glue??1e9),yb=Math.max(y[4],L.glue??-1e9);
  d.model={root,body,tex,faces,joints,dim:[P[n].xR-P[n].xL,H,D],flat:{c:[(x0+x1)/2-cx,(y[n]+y[n+1])/2-(ya+yb)/2],r:Math.hypot(x1-x0,yb-ya)/2}};
}
/* 조감도: 앞면을 크게, 윗면과 옆면을 살짝. 바닥 그림자와 반사는 상자에 붙어 함께 돈다 */
let play=0,turnTo=null,hold=false,bird=false,side='R',depthOnly=null,level=false,lk=0,high=14;
let flip=false;
/* 뒷면이나 밑면을 볼 때는 상자를 뒤집어 놓은 것으로 보아 글자가 바로 서게 한다 */
const frame=d=>flip?spin([1,0,0],Math.PI).multiply(upright(d)):upright(d);
function stand(){if(level)return;if(bird){flip=false;return}const r=(goal??q).clone().multiply(upright(ds[cur]).invert()),u=new T.Vector3(0,1,0).applyQuaternion(r);flip=u.y<-.2||(u.y<=.2&&u.z<0)}
const rotOf=()=>(goal??q).clone().multiply(frame(ds[cur]).invert()),span=()=>bird?[0,60]:[-60,90];
/* 눈높이를 h도로. 기울어진 상자는 좌우 방향만 남기고 바로 세운다 */
function setEye(h,now){turnTo=null;stand();const y=eye3d.read(T,rotOf()).y;high=clamp(h,...span());level=true;const g=eye3d.rot(T,high,y).multiply(frame(ds[cur]));if(now){q.copy(g);goal=null}else goal=g;redraw()}
const eyeNow=()=>{if(level)return high;stand();return clamp(eye3d.read(T,rotOf()).e,...span())};
function eyeText(){let e=high,ok=level;if(!level){stand();const r=rotOf();ok=Math.abs(new T.Vector3(0,1,0).applyQuaternion(r).x)<.03;e=eye3d.read(T,r).e}e=Math.round(e);$('bxEye').querySelector('output').textContent=!ok?'기울어진 상태':!e?'정면 (0도)':`${e>0?'위':'아래'}에서 ${Math.abs(e)}도`}
const stretch=()=>bird?+$('bxThick').value/100:1;
function setBird(v){bird=v;$('bxBird').setAttribute('aria-pressed',v);$('bxBirdOpt').hidden=!v;level=v;if(v)flip=false;view.style.filter=$('bxShadow').checked&&!v?'drop-shadow(0 16px 16px #0004)':'none'}
const upright=d=>d.L.turn?spin([0,0,1],Math.PI/2):new T.Quaternion();
const size=(d,th)=>{const[a,b,c]=d.model.dim;return d.L.turn?[b,a,c*th]:[a,b,c*th]};
/* 접힌 상자를 그대로 본떠 바닥 아래에 뒤집어 놓는다 */
function ground(d){
  const m=d.model;if(m.ground)return m.ground;const b=upright(d),h=size(d,1)[1],U=new T.Group(),M=new T.Group(),B=new T.Group(),copy=m.body.clone(true),src=[],dst=[],uni={uUp:{value:new T.Vector3()},uH:{value:h/2},uLen:{value:h*.55},uA:{value:0}};
  U.quaternion.copy(b).invert();M.scale.y=-1;M.position.y=-h;B.quaternion.copy(b);U.add(M);M.add(B);B.add(copy);m.root.add(U);
  m.body.traverse(o=>{if(o.isMesh)src.push(o)});const drop=[];copy.traverse(o=>{if(o.isMesh)dst.push(o);else if(o.isLineSegments)drop.push(o)});drop.forEach(o=>o.removeFromParent());
  dst.forEach((o,i)=>{const s=src[i].material,n=o.material=new T.MeshBasicMaterial({map:s.map,side:s.side,transparent:true});n.color=s.color;n.customProgramCacheKey=()=>'bxref';
    n.onBeforeCompile=p=>{Object.assign(p.uniforms,uni);p.vertexShader=p.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
      p.fragmentShader=p.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform vec3 uUp;uniform float uH,uLen,uA;').replace('#include <map_fragment>','#include <map_fragment>\nfloat fd=clamp(1.+(dot(uUp,vW)+uH)/uLen,0.,1.);diffuseColor.a*=uA*fd*fd;')}});
  const sh=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=-h/2-.05;U.add(sh);
  return m.ground={U,M,copy,sh,uni,key:''};
}
/* 바닥 그림자: 닿은 자리는 진하고 좁게, 둘레는 옅고 넓게 */
function shade(d,g,w,dp){
  const key=w.toFixed(1)+'/'+dp.toFixed(1);if(g.key===key)return;g.key=key;const pad=Math.max(w,dp)*.13+size(d,1)[1]*.12,k=512/(Math.max(w,dp)+2*pad),c=mk(Math.ceil((w+2*pad)*k),Math.ceil((dp+2*pad)*k)),x=c.getContext('2d'),far=4000;
  for(const[blur,a,grow,dx,dy]of[[pad*.95,.30,0,pad*.12,-pad*.1],[pad*.32,.34,0,0,0],[pad*.1,.4,0,0,0]]){x.shadowColor=`rgba(0,0,0,${a})`;x.shadowBlur=blur*k;x.shadowOffsetX=far+dx*k;x.shadowOffsetY=dy*k;x.fillStyle='#000';x.fillRect(pad*k-far-grow,pad*k-grow,w*k+2*grow,dp*k+2*grow)}
  g.sh.material.map?.dispose();g.sh.material.map=new T.CanvasTexture(c);g.sh.material.needsUpdate=true;g.sh.scale.set(w+2*pad,dp+2*pad,1);
}
const spin=(ax,ang)=>new T.Quaternion().setFromAxisAngle(new T.Vector3(...ax),ang);
/* 보는 각도. 돌려 읽은 전개도는 글자가 바로 서도록 먼저 세운다 */
function angle(k){
  const tn=ds[cur]?.L.turn,r=Math.PI/180,b=tn?spin([0,0,1],Math.PI/2):new T.Quaternion(),back=tn?spin([0,1,0],Math.PI):spin([1,0,0],Math.PI),v={front:[0,0],back:[0,0],side1:[tn?-90:0,tn?0:90],side2:[tn?90:0,tn?0:-90],end1:[tn?0:90,tn?90:0],end2:[tn?0:-90,tn?-90:0],bird:[side==='R'?-21:21,high],iso:[-28,20],iso2:[28,20]}[k];
  if(k==='back'||k==='iso2')b.premultiply(back);return spin([1,0,0],v[1]*r).multiply(spin([0,1,0],v[0]*r)).multiply(b);
}
const shown=()=>{const o=ds.filter(d=>d.on&&d.model);return o.length?o:ds.filter(d=>d.model).slice(0,1)};
function cells(n,w,h){let best=null;for(let c=1;c<=n;c++){const r=Math.ceil(n/c),a=w/c,b=h/r,s=Math.min(a,b*1.1);if(!best||s>best.s)best={s,c,r}}return best}
/* pad: 화살표 자리만큼 양옆을 비운다 */
function draw3d(w,h,pr,pad=0){
  ren.setPixelRatio(pr);ren.setSize(w,h,false);ren.setScissorTest(false);ren.setClearColor(0,0);ren.clear();const l=shown(),pd=l.length>1?pad:0,{c,r}=bird?{c:l.length,r:1}:cells(l.length,w-2*pd,h),t=FOLD(),u=ease(t,0,.6),cw=(w-2*pd)/c,ch=h/r,L1=new T.Vector3(-.2,.72,.66).normalize(),nv=new T.Vector3(),qq=new T.Quaternion();
  scene??=new T.Scene();let R=0;for(const d of l){const f=Math.hypot(...d.model.dim)/2;R=Math.max(R,f)}
  const th=1+(stretch()-1)*u,solid=bird?ease(t,.97,1):0;let hh=0,far=0;if(bird){for(const d of l)hh=Math.max(hh,size(d,1)[1]);const hf=Math.tan(cam.fov/2*Math.PI/180);for(const d of l){for(const rot of[q.clone().multiply(upright(d).invert()),eye3d.rot(T,14,side==='R'?-21:21)])far=Math.max(far,eye3d.fit(T,size(d,th),rot,eye3d.lean(T,rot,lk),hf,cw/ch,1.17,1.1,hh*.22))}}
  /* 접히는 동안의 거리: 펼친 전개도와 중간 모양이 모두 들어오는 거리 하나로 고정한다. 그래야 확대되거나 줄어들지 않는다.
     다 접힌 뒤에도 다른 각도를 고르기 전까지는 그대로 둔다 */
  let wide=0;if(t<1)hold=true;if(hold){
    const hf=Math.tan(cam.fov/2*Math.PI/180),face=angle('front'),to=turnTo??goal??q,span=(m,k)=>{for(const j of m.joints)j(k);m.body.position.set(0,0,0);m.body.scale.z=1;if(m.ground)m.ground.U.visible=false;m.root.quaternion.identity();m.root.updateMatrixWorld(true);return new T.Box3().setFromObject(m.body).getSize(new T.Vector3()).toArray()};
    for(const d of l){const m=d.model;m.spans??=Array.from({length:12},(_,i)=>span(m,i/11));m.spans.forEach((s,i)=>{for(const r of[face,to])wide=Math.max(wide,eye3d.fit(T,s,r,[0,0],hf,cw/ch,i?1.06:1.2,i?1.06:1.2,0))})}
  }
  l.forEach((d,i)=>{
    const m=d.model;for(const j of m.joints)j(t);m.body.scale.z=1;if(m.ground)m.ground.U.visible=false;m.body.position.set(0,0,m.dim[2]*th/2);let spread=null;
    if(t<1){m.body.position.set(0,0,0);m.root.quaternion.identity();m.root.updateMatrixWorld(true);const B=new T.Box3().setFromObject(m.body),c=B.getCenter(new T.Vector3());spread=B.getSize(new T.Vector3()).toArray();const e=ease(t,.9,1);m.body.position.set(-c.x*(1-e),-c.y*(1-e),-c.z*(1-e)+m.dim[2]*th/2*e)}m.root.quaternion.copy(q);scene.clear();scene.add(m.root);m.root.updateMatrixWorld(true);
    for(const f of m.faces){f.m.getWorldQuaternion(qq);nv.set(0,0,f.s).applyQuaternion(qq);const s=clamp(.8+.24*nv.dot(L1),.68,1)*(f.s<0?.93:1)*(bird?1+.09*u:1);f.m.material.color.setScalar(Math.min(1,s)).convertSRGBToLinear()}
    cam.aspect=cw/ch;const half=Math.tan(cam.fov/2*Math.PI/180);const zBox=R*1.03/zoom/(half*Math.min(1,cam.aspect))*(1+.07*lk)+R*.2;cam.position.z=zBox;
    if(hold)cam.position.z=Math.max(wide/zoom,zBox)
    if(bird){const z=far/zoom;cam.position.z=hold?Math.max(z,cam.position.z):z;let lo=0;const s=size(d,th),v=new T.Vector3(),rot=q.clone().multiply(upright(d).invert()),n=eye3d.lean(T,rot,lk);for(let j=0;j<8;j++){v.set(s[0]/2*(j&1?1:-1),s[1]/2*(j&2?1:-1),s[2]/2*(j&4?1:-1)).applyQuaternion(rot);lo=Math.max(lo,-v.y/(cam.position.z-v.z+n[0]*v.x+n[1]*v.y))}d.foot=ch/2*(1+(lo+hh*.12/cam.position.z)/half)}
    m.body.scale.z=th;cam.near=cam.position.z*.05;cam.far=cam.position.z*4+R*4;eye3d.apply(cam,eye3d.lean(T,q.clone().multiply(upright(d).invert()),lk));
    const x=pd+(i%c)*cw+(i>=c*(r-1)?(c*r-l.length)*cw/2:0),y=h-((i/c|0)+1)*ch;ren.setViewport(x,y,cw,ch);ren.setScissor(x,y,cw,ch);ren.setScissorTest(true);
    if(solid>0){
      const g=ground(d),s=size(d,th),up=g.uni.uUp.value.set(0,1,0).applyQuaternion(q.clone().multiply(upright(d).invert())),see=solid*clamp((up.z*cam.position.z+s[1]/2)/(s[1]*.4),0,1);
      if(see>0){
        if(t===1){g.copy.position.copy(m.body.position);g.copy.scale.copy(m.body.scale)}
        g.U.visible=true;g.sh.visible=false;m.body.visible=false;g.uni.uA.value=.4*see*clamp(1-up.z*1.05,.08,1);
        if($('bxRef').checked&&t===1){g.M.visible=true;depthOnly??=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});scene.overrideMaterial=depthOnly;ren.render(scene,cam);scene.overrideMaterial=null;ren.render(scene,cam)}
        g.M.visible=false;m.body.visible=true;if($('bxShadow').checked){shade(d,g,s[0],s[2]);g.sh.material.opacity=see;g.sh.visible=true}
      }
    }
    ren.render(scene,cam);d.cell=[x,(i/c|0)*ch,cw,ch];if(dlg.dataset.test)dlg.dataset.z=cam.position.z.toFixed(1);
  });
}
function step(){
  if(!dlg.open||mode!=='3d'||!ren||!ds.length)return;
  if(goal){q.slerp(goal,.22);if(q.angleTo(goal)<.004){q.copy(goal);goal=null}}
  if(dlg.dataset.test)dlg.dataset.q=(goal??q).toArray().join();
  const to=level?1:0;lk+=(to-lk)*.22;if(Math.abs(to-lk)<.01)lk=to;
  draw3d(stage.clientWidth,stage.clientHeight,Math.min(2,devicePixelRatio||1),58);labels();eyeText();if(goal||lk!==to)redraw();
}
let queued=false;const redraw=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;mode==='3d'?step():drawFlat()})}};
function labels(){const l=shown(),box=$('bxTags');box.replaceChildren();if(l.length<2||!$('bxNames').checked)return;for(const d of l){const s=document.createElement('span');s.textContent=d.name;s.style.left=d.cell[0]+d.cell[2]/2+'px';s.style.top=(bird?Math.min(d.cell[3]-94,d.foot+18):d.cell[1]+d.cell[3]-94)+'px';box.append(s)}}

/* ---------- 면 맞추기 ---------- */
let F={k:1,x:0,y:0},grab=null,hover=null;
const lines=L=>{const f=L.panels[L.lid.L].L,g=L.panels[L.lid.R].R,o=L.y.map((v,i)=>({k:'y',i,v}));o.push({k:'x',i:'L',v:L.panels[L.front].xL},{k:'x',i:'R',v:L.panels[L.front].xR});if(f)o.push({k:'x',i:'fL',v:f.x});if(g)o.push({k:'x',i:'fR',v:g.x});return o};
function drawFlat(){
  const d=ds[cur];if(!d||!d.art)return;const r=Math.min(2,devicePixelRatio||1),w=stage.clientWidth,h=stage.clientHeight,L=d.L;flat.width=w*r;flat.height=h*r;
  F.k=Math.min((w-60)/d.aw,(h-60)/d.ah);F.x=(w-d.aw*F.k)/2;F.y=(h-d.ah*F.k)/2;fx.setTransform(r,0,0,r,0,0);fx.imageSmoothingQuality='high';fx.drawImage(d.raw,F.x,F.y,d.aw*F.k,d.ah*F.k);
  const X=v=>F.x+v*F.k,Y=v=>F.y+v*F.k,P=L.panels,n=L.front,nm=[];nm[n]='앞';nm[n+2]='뒤';for(const i of[n-1,n+1,n+3])if(i>=0&&i<4)nm[i]='옆';
  P.forEach((p,i)=>{fx.fillStyle=(i-n)%2?'rgba(12,12,12,.10)':'rgba(228,0,43,.13)';fx.fillRect(X(p.xL),Y(L.y[i]),(p.xR-p.xL)*F.k,(L.y[i+1]-L.y[i])*F.k)});
  for(const s of['L','R']){const i=L.lid[s],p=P[i],f=p[s];if(!f)continue;const e=s==='L'?p.xL:p.xR;fx.fillStyle='rgba(228,0,43,.22)';fx.fillRect(X(Math.min(e,f.x)),Y(L.y[i]),Math.abs(e-f.x)*F.k,(L.y[i+1]-L.y[i])*F.k)}
  for(const l of lines(L)){const on=grab?grab.k===l.k&&grab.i===l.i:hover&&hover.k===l.k&&hover.i===l.i;fx.strokeStyle=on?'#0c0c0c':'#e4002b';fx.lineWidth=on?4:2;fx.beginPath();if(l.k==='y'){fx.moveTo(F.x-20,Y(l.v));fx.lineTo(w-F.x+20,Y(l.v))}else{const a=l.i.length>1?L.lid[l.i[1]]:null,y0=a===null?L.y[0]:L.y[a],y1=a===null?L.y[4]:L.y[a+1];fx.moveTo(X(l.v),Y(y0));fx.lineTo(X(l.v),Y(y1))}fx.stroke()}
  fx.font='700 17px "Noto Sans KR",sans-serif';fx.textAlign='center';fx.textBaseline='middle';
  const tag=(t,x,y)=>{const b=fx.measureText(t).width+18;fx.fillStyle='#0c0c0c';fx.fillRect(x-b/2,y-15,b,30);fx.fillStyle='#fff';fx.fillText(t,x,y+1)};
  P.forEach((p,i)=>tag(nm[i],X((p.xL+p.xR)/2),Y((L.y[i]+L.y[i+1])/2)));for(const s of['L','R']){const i=L.lid[s],p=P[i],f=p[s];if(f)tag('뚜껑',X(((s==='L'?p.xL:p.xR)+f.x)/2),Y((L.y[i]+L.y[i+1])/2))}
}
/* 가까운 칼선에 붙인다 */
function stick(d,k,v){
  const tol=9/F.k,tn=d.L.turn;let b=null;d.snaps??={};const key=k+tn;
  if(!d.snaps[key]){const s=tn?d.segs.map(o=>({a:[d.h-o.a[1],o.a[0]],b:[d.h-o.b[1],o.b[0]]})):d.segs,i=k==='y'?1:0;d.snaps[key]=s.filter(o=>Math.abs(o.a[i]-o.b[i])<.35&&Math.abs(o.a[1-i]-o.b[1-i])>d.aw*.03).map(o=>(o.a[i]+o.b[i])/2)}
  for(const s of d.snaps[key])if(Math.abs(s-v)<tol&&(b===null||Math.abs(s-v)<Math.abs(b-v)))b=s;return b??v;
}
function move(d,g,v){
  const L=d.L,m=d.aw*.01;
  if(g.k==='y'){const lo=g.i?L.y[g.i-1]+m:0,hi=g.i<4?L.y[g.i+1]-m:d.ah,old=L.y[g.i];v=clamp(v,lo,hi);L.y[g.i]=v;for(const i of[g.i-1,g.i])if(L.panels[i])for(const s of['L','R']){const f=L.panels[i][s];if(f){if(i===g.i)f.a=clamp(f.a+v-old,v,L.y[i+1]);else f.b=clamp(f.b+v-old,L.y[i],v)}}}
  else if(g.i==='L'){v=Math.min(v,L.panels[0].xR-m);for(const p of L.panels){p.xL=v;if(p.L&&p.L.x>v-1)p.L.x=v-1}}
  else if(g.i==='R'){v=Math.max(v,L.panels[0].xL+m);for(const p of L.panels){p.xR=v;if(p.R&&p.R.x<v+1)p.R.x=v+1}}
  else{const s=g.i[1],p=L.panels[L.lid[s]];p[s].x=s==='L'?clamp(v,0,p.xL-1):clamp(v,p.xR+1,d.aw)}
}
const near=(p)=>{const d=ds[cur];if(!d)return null;let b=null;for(const l of lines(d.L)){const v=l.k==='y'?F.y+l.v*F.k:F.x+l.v*F.k,o=Math.abs((l.k==='y'?p[1]:p[0])-v);if(l.k==='x'){const a=l.i.length>1?d.L.lid[l.i[1]]:null,y=(p[1]-F.y)/F.k;if(y<(a===null?d.L.y[0]:d.L.y[a])||y>(a===null?d.L.y[4]:d.L.y[a+1]))continue}if(o<9&&(!b||o<b.o))b={...l,o}}return b};
const pos=e=>{const r=stage.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
flat.addEventListener('pointerdown',e=>{if(busy)return;grab=near(pos(e));if(grab)flat.setPointerCapture(e.pointerId);redraw()});
flat.addEventListener('pointermove',e=>{const p=pos(e),d=ds[cur];if(grab&&d){const v=grab.k==='y'?(p[1]-F.y)/F.k:(p[0]-F.x)/F.k;move(d,grab,e.altKey?v:stick(d,grab.k,v));dims()}else{hover=near(p);flat.style.cursor=hover?(hover.k==='y'?'ns-resize':'ew-resize'):'default'}redraw()});
for(const n of['pointerup','pointercancel'])flat.addEventListener(n,()=>{if(grab){grab=null;model(ds[cur]);redraw()}});

/* ---------- 화면 ---------- */
function dims(){
  const d=ds[cur];if(!d)return;const L=d.L,n=L.front,v=[L.panels[n].xR-L.panels[n].xL,L.y[n+1]-L.y[n],depth(L)];
  ['bxW','bxH','bxD'].forEach((i,k)=>{if(document.activeElement!==$(i))$(i).value=v[k].toFixed(1)});
  $('bxSize').textContent=d.mm?`상자 크기 약 ${v.map(x=>Math.round(x)).join(' × ')} mm`:'이미지라서 실제 크기는 알 수 없고 비율만 맞춥니다.';
}
function sync(){
  const on=ds.length>0,d=ds[cur];$('bxEmpty').hidden=on;view.hidden=!on||mode!=='3d';flat.hidden=!on||mode==='3d';$('bxTags').hidden=mode!=='3d';$('bxNudge').hidden=!on||mode!=='3d';$('bxEye').hidden=!on||mode!=='3d';
  for(const b of dlg.querySelectorAll('[data-need]'))b.disabled=!on||busy;$('bxOpen').disabled=$('bxOpen2').disabled=$('bxDemo').disabled=busy;for(const b of dlg.querySelectorAll('[data-go]'))b.disabled=busy;
  $('bxT3').setAttribute('aria-pressed',mode==='3d');$('bxT2').setAttribute('aria-pressed',mode!=='3d');$('bx3').hidden=mode!=='3d';$('bx2').hidden=mode==='3d';
  $('bxName').textContent=on?(ds.length>1?`시안 ${ds.length}개`:d.name):'';
  const s=$('bxList');s.hidden=ds.length<2;if(ds.length>1){const w=$('bxPages');w.replaceChildren(...ds.map((x,i)=>{const l=document.createElement('label'),c=document.createElement('input'),t=document.createElement('span');l.className='opt';c.type='checkbox';c.checked=x.on;c.id='bxp'+i;c.addEventListener('change',()=>{x.on=c.checked;if(!ds.some(o=>o.on)){x.on=c.checked=true;return say('적어도 하나는 켜 두세요.')}redraw()});t.textContent=x.name;l.append(c,t);return l}))}
  foilChips($('bxFoil'),ds.map(x=>x.foil),()=>work('은박을 다시 칠하는 중…',async()=>{await all(d=>rebuild(d,false));say('은박 표시를 바꿨어요.')}));if(busy)for(const b of $('bxFoil').querySelectorAll('button'))b.disabled=true;
  const o=$('bxCur');o.hidden=ds.length<2;o.replaceChildren(...ds.map((x,i)=>new Option(x.name,i,false,i===cur)));
  if(d){for(const k of['L','R']){const b=$('bxLid'+k),L=d.L,a=L.panels[L.front][k],c=L.panels[L.front+2][k];b.disabled=busy||!a||!c;b.textContent=`${k==='L'?'왼쪽':'오른쪽'}: ${L.lid[k]===L.front?'앞면':'뒷면'} 쪽`}dims()}
  $('bxColor').hidden=$('bxBg').value!=='color';stage.style.background={none:'',white:'#fff',gray:'#ececec',color:$('bxColor').value}[$('bxBg').value];view.style.filter=$('bxShadow').checked&&!bird?'drop-shadow(0 16px 16px #0004)':'none';
}
const all=async f=>{for(const d of ds)await f(d)};
async function rebuild(d,lids){await prepare(d);if(lids)pickLids(d);d.raw=turned(d.page?d.dirty:d.src,d.L.turn);model(d)}
async function work(msg,f){if(busy)return;busy=true;say(msg);sync();try{await f()}catch(e){console.error(e);say(e.say||`처리하지 못했어요. ${e.message||''}`,true)}busy=false;sync();redraw()}

/* 열기 */
async function readOne(it){
    const d={name:it.name,on:true,guides:new Set()};
    if(it.page){
      const vp=it.page.getViewport({scale:1,rotation:it.rot});Object.assign(d,{page:it.page,rot:it.rot,w:vp.width*25.4/72,h:vp.height*25.4/72,mm:true});
      Object.assign(d,await readLines(it.page,vp));d.dirty=await render(d,false);if(d.segs.length<12)Object.assign(d,rasterLines(d.dirty,d.w,d.h));
    }else{
      const c=it.canvas,k=Math.min(1,maxTex/Math.max(c.width,c.height));d.src=c;if(k<1){d.src=mk(Math.round(c.width*k),Math.round(c.height*k));const x=d.src.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(c,0,0,d.src.width,d.src.height)}
      d.w=200;d.h=200*c.height/c.width;d.mm=false;Object.assign(d,rasterLines(d.src,d.w,d.h));
    }
    d.L=detect(d);if(d.page)d.foil=await foilOf(d.page,d.rot,d.fills.filter(f=>!d.guides.has(f.c)));return d;
}
async function add(items){ /* items: {name, page, rot} 또는 {name, canvas} */
  const me=++token,list=[];let miss=0;
  for(const it of items.slice(0,MAXD))list.push(await readOne(it));
  const tray=window.rrpFind&&list.some(d=>d.page&&window.rrpFind(d));
  const ok=list.find(d=>d.L);for(const d of list)if(!d.L){miss++;const s=ok&&Math.abs(ok.w-d.w)<2&&Math.abs(ok.h-d.h)<2;d.L=s?structuredClone(ok.L):guess(d);if(s)miss--}
  for(const d of ds)dispose(d);ds=list;cur=0;
  for(const d of ds){await rebuild(d,d.L.auto)}
  if(me!==token)return;
  setBird(false);hold=false;q.copy(angle('iso'));goal=null;zoom=1;$('bxFold').value=100;$('bxNames').checked=true;mode=miss?'2d':'3d';
  say(miss?`${miss===ds.length?'':'일부 시안에서 '}접는 선을 자동으로 찾지 못했어요. 빨간 선을 끌어 접는 자리에 맞춘 뒤 "3D 보기"를 누르세요.`:'접는 선을 찾아 상자로 접었어요. 마우스로 돌려 보세요. 어긋났으면 "면 맞추기"에서 고칠 수 있습니다.'+(ds.some(d=>d.foil?.on.size)?' 박 표시색은 은색이나 금색으로 바꿨어요.':'')+(tray?' RRP 박스 전개도로 보이는 파일이 있어요. 위에서 "RRP 박스"를 눌러 넣어 주세요.':'')+(items.length>MAXD?` (${MAXD}개까지만 열었어요.)`:''),!!miss);
}
async function files(fs){
  fs=[...fs];if(!fs.length)return;
  await work('전개도를 읽는 중…',async()=>{
    const items=[];
    for(const f of fs){
      const nm=f.name.replace(/\.[^.]+$/,'');
      try{
        if(/\.(jpe?g|png|webp)$/i.test(f.name)){const b=await createImageBitmap(f),c=mk(b.width,b.height),x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0);items.push({name:nm,canvas:c})}
        else{const doc=await app.load(new Uint8Array(await f.arrayBuffer()));for(let i=1;i<=Math.min(doc.numPages,MAXD);i++){const page=await doc.getPage(i);items.push({name:doc.numPages>1?(fs.length>1?`${nm} ${i}`:`시안 ${i}`):nm,page,rot:page.rotate})}}
      }catch(e){console.error(e);throw{say:`${f.name}: ${e.name==='PasswordException'?'열기 암호가 걸려 있어 열 수 없어요.':'읽을 수 없는 파일이에요. PDF, JPG, PNG, WEBP를 넣어 주세요.'}`}}
    }
    await add(items);
  });
}
/* 가상의 제품 전개도 */
async function demo(){
  await work('예시를 만드는 중…',async()=>{
    const{PDFDocument,rgb,StandardFonts}=PDFLib,doc=await PDFDocument.create(),M=72/25.4,pw=200,ph=160,W=120,H=40,D=28,x=40,ys=[8,8+D,8+D+H,8+2*D+H,8+2*D+2*H],B=await doc.embedFont(StandardFonts.HelveticaBold),R=await doc.embedFont(StandardFonts.Helvetica);
    for(const[c1,c2]of[[rgb(.05,.42,.5),rgb(1,.62,.2)],[rgb(.72,.16,.3),rgb(1,.82,.5)]]){
      const p=doc.addPage([pw*M,ph*M]),rect=(a,b,w,h,color)=>p.drawRectangle({x:a*M,y:(ph-b-h)*M,width:w*M,height:h*M,color}),text=(t,a,b,s,font,color)=>p.drawText(t,{x:a*M,y:(ph-b)*M,size:s,font,color}),line=(a,b,c,d)=>p.drawLine({start:{x:a*M,y:(ph-b)*M},end:{x:c*M,y:(ph-d)*M},thickness:.3,color:rgb(.14,.12,.13)});
      for(const y of[ys[1],ys[3]]){rect(x,y,W,H,c1);rect(x,y+H-9,W,9,c2);p.drawCircle({x:(x+98)*M,y:(ph-y-16)*M,size:11*M,color:c2});text('SAMPLE',x+9,y+17,30,B,rgb(1,1,1));text('Moisture cream 30 g',x+9,y+25,11,R,rgb(1,1,1))}
      text('This is a made-up product for trying the 3D box.',x+8,ys[0]+12,9,R,rgb(.2,.2,.2));text('Left side panel',x+8,ys[2]+12,9,R,rgb(.2,.2,.2));rect(x-D+3,ys[1]+3,D-6,H-6,c2);text('30 g',x-D+7,ys[1]+22,14,B,rgb(1,1,1));text('LOT',x+W+8,ys[1]+16,10,R,rgb(.2,.2,.2));text('EXP',x+W+8,ys[1]+24,10,R,rgb(.2,.2,.2));
      ys.forEach(y=>line(x,y,x+W,y));line(x+3,ys[4]+12,x+W-3,ys[4]+12);line(x,ys[4],x+3,ys[4]+12);line(x+W,ys[4],x+W-3,ys[4]+12);
      for(let i=0;i<4;i++){const a=ys[i],b=ys[i+1],w=i%2?D-1:20;for(const[e,s]of[[x,-1],[x+W,1]]){line(e,a,e,b);line(e,a,e+s*(w-4),a+1.5);line(e+s*(w-4),a+1.5,e+s*w,a+6);line(e+s*w,a+6,e+s*w,b-6);line(e+s*w,b-6,e+s*(w-4),b-1.5);line(e+s*(w-4),b-1.5,e,b)}}
    }
    const f=await app.load(await doc.save()),items=[];for(let i=1;i<=2;i++){const page=await f.getPage(i);items.push({name:`예시 ${i}`,page,rot:0})}await add(items);
  });
}

/* 저장 */
function picture(){
  const keep=hold;if(FOLD()===1)hold=false;
  const l=shown(),n=l.length,asp=stage.clientWidth/stage.clientHeight,w=n>1?(bird?2300:1800):1300,h=bird&&n>1?Math.min(Math.round(w/asp),Math.round(w/n*1.1)):Math.round(w/asp),pr=n>1?1.6:2;draw3d(w,h,pr);hold=keep;
  const c=mk(view.width,view.height),x=c.getContext('2d',{willReadFrequently:true}),bg=$('bxBg').value,k=c.width/stage.clientWidth;
  if($('bxShadow').checked&&!bird){x.shadowColor='rgba(0,0,0,.27)';x.shadowBlur=32*k;x.shadowOffsetY=16*k}x.drawImage(view,0,0);x.shadowColor='transparent';
  if(n>1&&$('bxNames').checked){x.fillStyle='#0c0c0c';x.textAlign='center';x.textBaseline='middle';x.font=`700 ${17*k}px "Noto Sans KR","Malgun Gothic",sans-serif`;for(const d of l){const[a,b,cw,ch]=d.cell.map(v=>v*pr);x.fillText(d.name,a+cw/2,bird?Math.min(b+ch-14*k,d.foot*pr+18*k):b+ch-22*k)}}
  /* 빈 가장자리를 잘라 낸다 */
  const d=x.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=0,y1=0;for(let j=0;j<c.height;j+=2)for(let i=0;i<c.width;i+=2)if(d[(j*c.width+i)*4+3]>6){if(i<x0)x0=i;if(i>x1)x1=i;if(j<y0)y0=j;if(j>y1)y1=j}
  const m=Math.round(c.width*.03),a=Math.max(0,x0-m),b=Math.max(0,y0-m),o=mk(Math.min(c.width,x1+m)-a,Math.min(c.height,y1+m)-b),y=o.getContext('2d');
  if(bg!=='none'){y.fillStyle={white:'#fff',gray:'#ececec',color:$('bxColor').value}[bg];y.fillRect(0,0,o.width,o.height)}y.drawImage(c,-a,-b);redraw();
  return new Promise((ok,no)=>o.toBlob(v=>v?ok(v):no(Error('이미지를 만들지 못했어요.')),'image/png'));
}
async function out(how){
  if(busy||!ds.length)return;
  if(mode!=='3d'){mode='3d';sync()}
  busy=true;say('만드는 중…');sync();
  try{
    const b=await picture(),l=shown(),fn=(l.length>1?(app.boxName||'상자')+'_시안비교':(app.boxName||l[0].name)+(ds.length>1?'_'+l[0].name:'')).replace(/[\\/:*?"<>|]/g,'_')+'_3D.png';busy=false;
    if(how==='png'){say('저장 확인을 기다리는 중…');say(await app.deliver(fn,b))}
    else say(await app.open([new File([b],fn)])?'PDF 맨 뒤에 새 페이지로 추가했어요. 닫으면 볼 수 있습니다.':'PDF에 추가하지 못했어요.');
  }catch(e){console.error(e);say(app.why(e),e.code!=='declined')}
  busy=false;sync();redraw();
}

/* ---------- 조작 ---------- */
let drag=null;
view.addEventListener('pointerdown',e=>{turnTo=null;drag=pos(e);goal=null;view.setPointerCapture(e.pointerId)});
view.addEventListener('pointermove',e=>{if(!drag)return;level=false;const p=pos(e);q.premultiply(spin([0,1,0],(p[0]-drag[0])*.008)).premultiply(spin([1,0,0],(p[1]-drag[1])*.008)).normalize();drag=p;redraw()});
for(const n of['pointerup','pointercancel'])view.addEventListener(n,()=>{drag=null});
view.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.4,6);redraw()},{passive:false});
const on=(i,f,e='click')=>$(i).addEventListener(e,f);
/* 화살표: 한 번 누르면 정한 각도만큼, 누르고 있으면 천천히 계속. 연달아 눌러도 각도가 정확히 쌓이도록 목표 각도에 더한다 */
const AX={u:[-1,0,0],d:[1,0,0],l:[0,-1,0],r:[0,1,0],cc:[0,0,1],cw:[0,0,-1]};
const nudge=(k,deg)=>{turnTo=null;level=false;goal=spin(AX[k],deg*Math.PI/180).multiply(goal??q.clone()).normalize();redraw()};
for(const b of dlg.querySelectorAll('[data-nudge]')){
  const k=b.dataset.nudge;let wait=0,run=0;const stop=()=>{clearTimeout(wait);cancelAnimationFrame(run);wait=run=0};
  b.addEventListener('pointerdown',e=>{
    if(e.button||!ds.length)return;b.setPointerCapture(e.pointerId);stop();nudge(k,+$('bxStep').value);
    wait=setTimeout(()=>{if(goal){q.copy(goal);goal=null}let a=performance.now();const go=n=>{const dt=Math.min(.05,Math.max(0,(n-a)/1000));a=n;q.premultiply(spin(AX[k],dt*28*Math.PI/180)).normalize();redraw();run=requestAnimationFrame(go)};run=requestAnimationFrame(go)},420);
  });
  for(const n of['pointerup','pointercancel','lostpointercapture','blur'])b.addEventListener(n,stop);
  b.addEventListener('click',e=>{if(e.detail===0&&ds.length)nudge(k,+$('bxStep').value)}); /* 키보드로 누른 경우 */
}
dlg.addEventListener('keydown',e=>{const k={ArrowUp:'u',ArrowDown:'d',ArrowLeft:'l',ArrowRight:'r'}[e.key];if(!k||mode!=='3d'||!ds.length||e.target.matches('input,select'))return;e.preventDefault();nudge(k,e.shiftKey?1:+$('bxStep').value)});
try{const v=localStorage.getItem('pdf-bxStep');if(v)$('bxStep').value=v}catch{}
$('bxStep').addEventListener('change',()=>{try{localStorage.setItem('pdf-bxStep',$('bxStep').value)}catch{}});
for(const b of dlg.querySelectorAll('[data-ang]'))b.addEventListener('click',()=>{turnTo=null;if(+$('bxFold').value>=100||b.dataset.ang==='bird')hold=false;const v=b.dataset.ang==='bird';setBird(v);if(v){high=14;play++;$('bxFold').value=100}goal=angle(b.dataset.ang);zoom=1;redraw()});
for(const b of dlg.querySelectorAll('[data-side]'))b.addEventListener('click',()=>{side=b.dataset.side;for(const o of dlg.querySelectorAll('[data-side]'))o.setAttribute('aria-pressed',o===b);level=true;goal=angle('bird');redraw()});
for(const b of dlg.querySelectorAll('[data-eye]')){const s=+b.dataset.eye;eye3d.hold(b,()=>setEye(eyeNow()+s*$('bxStep').value),d=>setEye(eyeNow()+s*d*24,true))}
on('bxThick',()=>{$('bxThickV').textContent=$('bxThick').value+'%';redraw()},'input');on('bxRef',redraw,'change');
for(const i of['bxOpen','bxOpen2'])on(i,()=>$('bxFile').click());
const load=fs=>{app.boxName=fs[0]?.name.replace(/\.[^.]+$/,'');return files(fs)};
on('bxFile',e=>{const f=[...e.target.files];e.target.value='';if(f.length)load(f)},'change');on('bxDemo',()=>{app.boxName='예시';demo()});
on('bxT3',()=>{mode='3d';sync();redraw()});on('bxT2',()=>{mode='2d';sync();redraw()});
on('bxFold',redraw,'input');
on('bxPlay',()=>{const me=++play,to=turnTo??(goal??q).clone(),from=angle('front'),a=performance.now(),go=()=>{if(me!==play||!dlg.open){if(me===play)turnTo=null;return}const n=performance.now()-a,t=clamp((n-900)/3600,0,1);$('bxFold').value=t*100;if(turnTo)q.copy(from).slerp(to,ease(t,.12,.85));redraw();if(t<1)requestAnimationFrame(go);else turnTo=null};goal=null;turnTo=to;zoom=1;hold=true;if(matchMedia('(prefers-reduced-motion:reduce)').matches){turnTo=null;$('bxFold').value=+$('bxFold').value<50?100:0;return redraw()}go()});on('bxFold',()=>{play++;turnTo=null},'pointerdown');
on('bxHide',()=>work('그림을 다시 만드는 중…',async()=>{await all(d=>rebuild(d,false));say($('bxHide').checked?'칼선과 안내선을 숨겼어요.':'칼선과 안내선을 표시했어요.')}),'change');
for(const i of['bxBg','bxColor','bxShadow','bxNames'])on(i,()=>{sync();redraw()},'input');
for(const k of['L','R'])on('bxLid'+k,()=>{const L=ds[cur].L;L.lid[k]=L.lid[k]===L.front?L.front+2:L.front;model(ds[cur]);sync();redraw()});
on('bxCur',e=>{cur=+e.target.value;sync();redraw()},'change');
on('bxAuto',()=>work('다시 찾는 중…',async()=>{const d=ds[cur],L=detect(d);if(!L)return say('접는 선을 자동으로 찾지 못했어요. 빨간 선을 끌어 맞춰 주세요.',true);d.L=L;await rebuild(d,true);say('접는 선을 다시 찾았어요.')}));
on('bxTurn',()=>work('전개도를 돌리는 중…',async()=>{const d=ds[cur],t=!d.L.turn,g=guess(t?{w:d.h,h:d.w}:d);g.turn=t;g.styles=d.L.styles;d.L=g;await rebuild(d,false);setBird(false);q.copy(angle('iso'));say('전개도를 돌렸어요. 빨간 선을 접는 자리에 맞춰 주세요.')}));
for(const i of['bxW','bxH','bxD'])on(i,()=>{
  const d=ds[cur],v=['bxW','bxH','bxD'].map(k=>+$(k).value);if(!d||v.some(x=>!(x>0)))return;const L=d.L,s=L.front?[v[2],v[1],v[2],v[1]]:[v[1],v[2],v[1],v[2]],k=d.mm?1:(L.y[4]-L.y[0])/(2*(v[1]+v[2])),mid=(L.panels[0].xL+L.panels[0].xR)/2;
  L.y=[L.y[0]];for(const x of s)L.y.push(L.y.at(-1)+x*k);L.panels.forEach((p,n)=>{const a=p.L&&p.xL-p.L.x,b=p.R&&p.R.x-p.xR;p.xL=mid-v[0]*k/2;p.xR=mid+v[0]*k/2;for(const[f,x]of[[p.L,p.xL-a],[p.R,p.xR+b]])if(f){f.x=x;f.a=L.y[n]+2;f.b=L.y[n+1]-2}});model(d);sync();redraw();
},'change');
on('bxPng',()=>out('png'));on('bxPdf',()=>out('pdf'));
const shut=()=>{play++;token++;for(const d of ds)dispose(d);ds=[];mode='3d';$('bxName').textContent='';say('');dlg.close();view3d.tube.clear();view3d.rrp.clear()};
on('bxClose',()=>{if(!busy)shut()});dlg.addEventListener('cancel',e=>{if(e.target!==dlg)return;e.preventDefault();if(!busy)shut()});
dlg.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();$('board').classList.remove('over');const f=[...e.dataTransfer.files];if(f.length&&!busy)load(f)});
addEventListener('resize',()=>{if(dlg.open)redraw()});
const enter=async()=>{
  dlg.showModal();sync();if(ds.length)return redraw();
  await work('3D 화면을 준비하는 중…',async()=>{
    await app.script('three.min.js');if(!start3d())throw{say:'이 브라우저에서는 3D를 표시할 수 없어요. 크롬이나 엣지의 최신 버전에서 열어 주세요.'};say('');
    const p=app.picked().slice(0,MAXD);if(!p.length)return;app.boxName=p[0].s.name;const items=[];
    for(const o of p){const name=p.length>1?`시안 ${items.length+1}`:o.s.name;if(o.s.im||o.crop)items.push({name,canvas:await app.pageCanvas(o)});else{const page=await o.s.doc.getPage(o.i+1);items.push({name,page,rot:(page.rotate+o.rot)%360})}}
    await add(items);
  });
};
/* RRP 박스가 단상자를 읽을 때 쓰는 도구. 모형은 이 화면의 것과 따로 만든다 */
window.boxKit={levels,readLines,foilOf,foilPaint,foilChips,redo:d=>rebuild(d,false).then(()=>{for(const j of d.model.joints)j(1)}),
  async ready(){await app.script('three.min.js');return start3d()},
  async read(it){const d=await readOne(it);if(!d.L)return null;await rebuild(d,d.L.auto);for(const j of d.model.joints)j(1);return d},dispose};
(window.view3d??={}).box={enter,leave:()=>{play++;dlg.close()},busy:()=>busy,clear:()=>{play++;for(const d of ds)dispose(d);ds=[];mode='3d';say('')}};
}
