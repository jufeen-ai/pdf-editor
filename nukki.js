/* 배경지우기 앱. 원본 색(S)은 그대로 두고 불투명도(A)만 고친다. 화면에는 mask 캔버스로 A를 비춘다 */
{
const $=i=>document.getElementById(i),app=window.pdfApp,dlg=$('nk'),stage=$('nkStage'),view=$('nkView'),vx=view.getContext('2d');
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const layer=mk(1,1),lx=layer.getContext('2d'),MAXPX=40e6;
let W=0,H=0,S,A,clean,cx,mask,mx,name='',tool='lasso',past=[],future=[],dirty=false,busy=false;
let z=1,ox=0,oy=0,fit=1,ptr=null,stroke=null,after=null;

const say=(t,bad)=>{$('nkMsg').textContent=t;$('nkMsg').classList.toggle('bad',!!bad)};
function sync(){
  const on=W>0;$('nkEmpty').hidden=on;view.hidden=!on;
  for(const b of dlg.querySelectorAll('[data-need]'))b.disabled=!on||busy;
  $('nkUndo').disabled=!past.length||busy;$('nkRedo').disabled=!future.length||busy;$('nkOpen').disabled=$('nkOpen2').disabled=$('nkDemo').disabled=busy;
  for(const b of dlg.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',b.dataset.tool===tool);
  $('nkTolBox').hidden=tool!=='wand';$('nkBrushBox').hidden=tool!=='erase'&&tool!=='keep';
  $('nkColor').hidden=$('nkBg').value!=='color';$('nkSelBox').hidden=tool!=='lasso';$('nkKeepSel').disabled=$('nkCutSel').disabled=busy||!!cur||!shapes.length;$('nkDelPt').disabled=!cur&&!active;$('nkUnsel').disabled=!cur&&!shapes.length;$('nkUndo').disabled=(!past.length&&!cur)||busy;
  view.style.cursor={wand:'crosshair',lasso:'crosshair',hand:'grab'}[tool]||'none';
  $('nkHint').textContent={lasso:'제품 가장자리에 점을 찍으면 선이 윤곽에 붙습니다. 첫 점을 다시 클릭하면 선택됩니다. Alt를 누르고 찍으면 직선, Backspace는 점 취소입니다.',wand:'지울 배경을 클릭하세요. 떨어진 배경은 따로 클릭합니다.',erase:'지울 곳을 문지르세요.',keep:'잘못 지워진 곳을 문지르면 원본이 되살아납니다.',hand:'끌어서 옮깁니다. 마우스 휠로 확대하고 축소합니다.'}[tool];
}

/* 화면 */
let checker;
function draw(){
  if(!W)return;
  const r=Math.min(2,devicePixelRatio||1),w=Math.round(stage.clientWidth*r),h=Math.round(stage.clientHeight*r);
  if(view.width!==w||view.height!==h){view.width=layer.width=w;view.height=layer.height=h}
  const k=z*r,x=ox*r,y=oy*r;
  for(const c of[lx,vx]){c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';c.clearRect(0,0,w,h);c.imageSmoothingEnabled=k<3;c.imageSmoothingQuality='medium'}
  lx.setTransform(k,0,0,k,x,y);lx.drawImage(mask,0,0);lx.globalCompositeOperation='source-in';lx.drawImage(clean,0,0);
  const bg=$('nkBg').value;
  if(bg==='none'){
    if(!checker){const t=mk(24,24),c=t.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,24,24);c.fillStyle='#cfcfcf';c.fillRect(0,0,12,12);c.fillRect(12,12,12,12);checker=vx.createPattern(t,'repeat')}
    vx.fillStyle=checker;
  }else vx.fillStyle=bg==='white'?'#fff':$('nkColor').value;
  vx.fillRect(x,y,W*k,H*k);
  if($('nkGhost').checked){vx.globalAlpha=.3;vx.setTransform(k,0,0,k,x,y);vx.drawImage(clean,0,0);vx.setTransform(1,0,0,1,0,0);vx.globalAlpha=1}
  vx.drawImage(layer,0,0);
  drawLasso(k,x,y,r);
  if(ptr&&(tool==='erase'||tool==='keep')){
    const q=$('nkBrush').value/2*r;for(const[c,l]of[['#fff',4],['#0c0c0c',2]]){vx.beginPath();vx.arc(ptr[0]*r,ptr[1]*r,q,0,7);vx.strokeStyle=c;vx.lineWidth=l;vx.stroke()}
  }
}
let queued=false;const redraw=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;if(cur&&ptr&&tool==='lasso'&&!stroke){const p=toImg(ptr);hot=hit(p);preview=wire(cur.pts.at(-1).p,hot?.first&&cur.pts.length>2?cur.pts[0].p:inside(alt?p:snap(p)),alt,false)}draw()})}};
function home(){fit=Math.min((stage.clientWidth-40)/W,(stage.clientHeight-40)/H);z=fit;ox=(stage.clientWidth-W*z)/2;oy=(stage.clientHeight-H*z)/2;redraw()}
function zoom(f,x=stage.clientWidth/2,y=stage.clientHeight/2){const n=Math.min(Math.max(z*f,fit*.5),Math.max(16,fit));ox=x-(x-ox)*n/z;oy=y-(y-oy)*n/z;z=n;redraw()}

/* 반투명한 가장자리에는 옛 배경색이 섞여 있다. 안쪽 불투명한 색을 밖으로 번지게 해서 테두리에 배경색이 비치지 않게 한다 */
function tidy(x,y,w,h){
  const x0=Math.max(0,x-14),y0=Math.max(0,y-14),x1=Math.min(W,x+w+14),y1=Math.min(H,y+h+14),rw=x1-x0,rh=y1-y0;if(rw<1||rh<1)return;
  const im=cx.createImageData(rw,rh),d=im.data,ok=new Uint8Array(rw*rh);let todo=[];
  for(let j=0;j<rh;j++){const o=((y0+j)*W+x0);d.set(S.subarray(o*4,(o+rw)*4),j*rw*4);for(let i=0;i<rw;i++){const a=A[o+i];if(a>=250)ok[j*rw+i]=1;else if(a)todo.push(j*rw+i)}}
  for(let pass=0;pass<12&&todo.length;pass++){
    const rest=[],hit=[];
    for(const q of todo){
      const i=q%rw,j=(q-i)/rw;let r=0,g=0,b=0,n=0;
      for(let v=j?-1:0;v<=1&&j+v<rh;v++)for(let u=i?-1:0;u<=1&&i+u<rw;u++){const t=q+v*rw+u;if(ok[t]){r+=d[t*4];g+=d[t*4+1];b+=d[t*4+2];n++}}
      if(n){d[q*4]=r/n;d[q*4+1]=g/n;d[q*4+2]=b/n;hit.push(q)}else rest.push(q);
    }
    if(!hit.length)break;for(const q of hit)ok[q]=1;todo=rest;
  }
  cx.putImageData(im,x0,y0);
}
/* A의 한 구역을 mask 캔버스에 옮긴다 */
function toMask(x,y,w,h){
  const im=mx.createImageData(w,h),d=new Uint32Array(im.data.buffer);
  for(let j=0;j<h;j++)for(let i=0,o=(y+j)*W+x;i<w;i++)d[j*w+i]=A[o+i]<<24|0xffffff;
  mx.putImageData(im,x,y);
}
const cut=(x,y,w,h)=>{const o=new Uint8ClampedArray(w*h);for(let j=0;j<h;j++)o.set(A.subarray((y+j)*W+x,(y+j)*W+x+w),j*w);return o};
const paste=(b,x,y,w,h)=>{for(let j=0;j<h;j++)A.set(b.subarray(j*w,(j+1)*w),(y+j)*W+x)};
/* 바뀐 구역만 기록한다 */
function commit(x,y,w,h,next){
  past.push({x,y,w,h,old:cut(x,y,w,h),next});future=[];let sum=0,i=past.length;while(i--&&(sum+=past[i].next.length*2)<400e6);past=past.slice(Math.max(0,i+1,past.length-40));
  if(!past.length)past=[];paste(next,x,y,w,h);toMask(x,y,w,h);tidy(x,y,w,h);dirty=true;sync();redraw();
}
function travel(from,to,key){const s=from.pop();if(!s||busy)return;to.push(s);paste(s[key],s.x,s.y,s.w,s.h);toMask(s.x,s.y,s.w,s.h);tidy(s.x,s.y,s.w,s.h);dirty=true;sync();redraw()}
const undo=()=>travel(past,future,'old'),redo=()=>travel(future,past,'next');

/* 색으로 지우기: 클릭한 색과 비슷하고 서로 이어진 부분 */
function wand(px,py){
  if(px<0||py<0||px>=W||py>=H)return;
  const s=(py*W+px)*4,r=S[s],g=S[s+1],b=S[s+2],tol=+$('nkTol').value,soft=tol*.5+6;
  if(!A[py*W+px])return say('이미 지워진 곳이에요. 되살리려면 복원 붓을 쓰세요.');
  const far=q=>{const i=q*4,x=S[i]-r,y=S[i+1]-g,v=S[i+2]-b;return Math.sqrt((x*x+y*y+v*v)/3)};
  const seen=new Uint8Array(W*H),out=new Uint8ClampedArray(A);let st=[py*W+px],x0=W,y0=H,x1=0,y1=0;seen[st[0]]=1;
  while(st.length){
    const q=st.pop(),x=q%W,y=(q-x)/W;out[q]=0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
    for(const[t,in_]of[[q-1,x>0],[q+1,x<W-1],[q-W,y>0],[q+W,y<H-1]])if(in_&&!seen[t]){
      seen[t]=1;const f=far(t);
      if(f<=tol||!A[t])st.push(t);else if(f<tol+soft){out[t]=Math.min(out[t],255*(f-tol)/soft);const u=t%W,v=(t-u)/W;if(u<x0)x0=u;if(u>x1)x1=u;if(v<y0)y0=v;if(v>y1)y1=v}
    }
  }
  const w=x1-x0+1,h=y1-y0+1,n=new Uint8ClampedArray(w*h);for(let j=0;j<h;j++)n.set(out.subarray((y0+j)*W+x0,(y0+j)*W+x0+w),j*w);
  commit(x0,y0,w,h,n);say('덜 지워졌으면 범위를 넓히고, 제품까지 지워졌으면 실행 취소 뒤 범위를 좁혀 보세요.');
}

/* 점으로 선택. 점과 점 사이는 윤곽이 뚜렷한 곳을 지날수록 싸지는 길 찾기로 잇는다 (intelligent scissors).
   먼저 긴 변 1000px로 줄인 윤곽 지도(E)에서 길을 찾고, 원본 해상도에서 윤곽에 한 번 더 맞춘다 */
let E=null,shapes=[],cur=null,preview=null,active=null,hot=null,alt=false;
function edges(){
  if(E)return E;
  const k=Math.min(1,1000/Math.max(W,H)),w=Math.max(3,Math.round(W*k)),h=Math.max(3,Math.round(H*k)),c=mk(w,h),x=c.getContext('2d',{willReadFrequently:true});
  x.imageSmoothingQuality='high';x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(clean0,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h),hist=new Uint32Array(1500);
  for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
    const q=j*w+i;let m=0;
    for(let n=0;n<3;n++){const v=(a,b)=>d[(q+b*w+a)*4+n],gx=v(1,-1)+2*v(1,0)+v(1,1)-v(-1,-1)-2*v(-1,0)-v(-1,1),gy=v(-1,1)+2*v(0,1)+v(1,1)-v(-1,-1)-2*v(0,-1)-v(1,-1);m=Math.max(m,gx*gx+gy*gy)}
    g[q]=Math.sqrt(m);hist[Math.min(1499,g[q]|0)]++;
  }
  let top=1499,n=0;while(top>40&&(n+=hist[top])<w*h*.03)top--;
  /* 주변에서 가장 강한 윤곽과 견준 값을 섞어, 배경과 색이 비슷한 흐린 윤곽도 따라가게 한다 */
  const R=6,t=new Float32Array(w*h),lm=new Float32Array(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){let m=0;for(let u=Math.max(0,i-R);u<=Math.min(w-1,i+R);u++)if(g[j*w+u]>m)m=g[j*w+u];t[j*w+i]=m}
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){let m=0;for(let u=Math.max(0,j-R);u<=Math.min(h-1,j+R);u++)if(t[u*w+i]>m)m=t[u*w+i];lm[j*w+i]=m}
  const cost=new Uint8Array(w*h);for(let q=0;q<w*h;q++){const s=.5*g[q]/Math.max(lm[q],24)+.5*Math.min(1,g[q]/top);cost[q]=3+60*(1-s)*(1-s)}
  return E={w,h,k,g,cost};
}
const col=(x,y,n)=>{x=Math.min(W-1,Math.max(0,x));y=Math.min(H-1,Math.max(0,y));const i=x|0,j=y|0,u=x-i,v=y-j,a=(j*W+i)*4+n,r=i<W-1?4:0,b=j<H-1?W*4:0;return(S[a]*(1-u)+S[a+r]*u)*(1-v)+(S[a+b]*(1-u)+S[a+b+r]*u)*v};
const step2=(x,y,dx,dy)=>{let s=0;for(let n=0;n<3;n++)s+=Math.abs(col(x+dx,y+dy,n)-col(x-dx,y-dy,n));return s};

/* 클릭한 곳 가까이에 있는 윤곽으로 점을 옮긴다 */
function snap([x,y]){
  const e=edges(),r=Math.max(1.5,12/z*e.k),cx_=x*e.k,cy_=y*e.k;let best=0,bx=x,by=y;
  for(let j=Math.max(1,Math.floor(cy_-r));j<=Math.min(e.h-2,cy_+r);j++)for(let i=Math.max(1,Math.floor(cx_-r));i<=Math.min(e.w-2,cx_+r);i++){
    const l=Math.hypot(i+.5-cx_,j+.5-cy_);if(l>r)continue;const v=e.g[j*e.w+i]*(1-.6*l/r);if(v>best){best=v;bx=(i+.5)/e.k;by=(j+.5)/e.k}
  }
  if(best<24)return[x,y];
  const m=Math.ceil(1/e.k);let b2=0,o=[bx,by];if(m>1)for(let j=-m;j<=m;j++)for(let i=-m;i<=m;i++){const v=step2(bx+i,by+j,1,0)+step2(bx+i,by+j,0,1);if(v>b2){b2=v;o=[bx+i,by+j]}}
  return o;
}
const inside=([x,y])=>[Math.min(W,Math.max(0,x)),Math.min(H,Math.max(0,y))];

/* a에서 b까지 윤곽을 따라가는 길. 직선에서 너무 멀어지면 비싸진다 */
function route(a,b){
  const e=edges(),fx=v=>Math.min(e.w-1,Math.max(0,v*e.k|0)),fy=v=>Math.min(e.h-1,Math.max(0,v*e.k|0)),ax=fx(a[0]),ay=fy(a[1]),bx=fx(b[0]),by=fy(b[1]),L=Math.hypot(bx-ax,by-ay);
  if(L<3)return[a,b];
  const p=Math.ceil(L*.45+8),x0=Math.max(0,Math.min(ax,bx)-p),y0=Math.max(0,Math.min(ay,by)-p),x1=Math.min(e.w-1,Math.max(ax,bx)+p),y1=Math.min(e.h-1,Math.max(ay,by)+p),w=x1-x0+1,h=y1-y0+1;
  const dist=new Int32Array(w*h).fill(1e9),from=new Int8Array(w*h).fill(-1),B=Array.from({length:256},()=>[]),nx=(by-ay)/L,ny=-(bx-ax)/L,half=L*.5+8;
  const DX=[1,-1,0,0,1,1,-1,-1],DY=[0,0,1,-1,1,-1,1,-1],goal=(by-y0)*w+bx-x0;let s=(ay-y0)*w+ax-x0,left=1;dist[s]=0;B[0].push(s);
  for(let c=0;left;c++){
    const bk=B[c&255];
    while(bk.length){
      const q=bk.pop();left--;if(dist[q]!==c)continue;if(q===goal){left=0;break}
      const i=q%w,j=(q-i)/w;
      for(let n=0;n<8;n++){
        const u=i+DX[n],v=j+DY[n];if(u<0||v<0||u>=w||v>=h)continue;
        const f=((u+x0-ax)*nx+(v+y0-ay)*ny)/half,t=v*w+u,m=Math.min(170,e.cost[(v+y0)*e.w+u+x0]+22*f*f),d=c+(n>3?m*1.414:m)+.5|0;
        if(d<dist[t]){dist[t]=d;from[t]=n;B[d&255].push(t);left++}
      }
    }
  }
  const path=[];for(let q=goal;q!==s&&from[q]>=0;){const i=q%w,j=(q-i)/w;path.push([(i+x0+.5)/e.k,(j+y0+.5)/e.k]);q-=DY[from[q]]*w+DX[from[q]]}
  path.reverse();path.pop();return[a,...smooth([a,...path,b],2).slice(1,-1),b];
}
const smooth=(p,r)=>p.map((o,i)=>{const m=Math.min(r,i,p.length-1-i);if(!m)return o;let x=0,y=0;for(let k=-m;k<=m;k++){x+=p[i+k][0];y+=p[i+k][1]}return[x/(2*m+1),y/(2*m+1)]});
/* 원본 해상도에서 길의 수직 방향으로 색이 가장 크게 바뀌는 자리에 맞춘다 */
function refine(p){
  if(p.length<5)return p;const r=Math.ceil(1.6/edges().k)+1,off=[],nor=[];
  p.forEach((o,i)=>{
    const a=p[Math.max(0,i-3)],b=p[Math.min(p.length-1,i+3)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l;nor.push([nx,ny]);let best=0,at=0;
    for(let t=-r;t<=r;t+=.5){const v=step2(o[0]+nx*t,o[1]+ny*t,nx,ny)*(1-.45*Math.abs(t)/r);if(v>best){best=v;at=t}}
    off.push(best<14?0:at);
  });
  const med=off.map((_,i)=>off.slice(Math.max(0,i-3),i+4).sort((a,b)=>a-b)),mv=med.map(a=>a[a.length>>1]),q=mv.map((_,i)=>{const s=mv.slice(Math.max(0,i-1),i+2);return s.reduce((a,b)=>a+b)/s.length});
  const out=p.map((o,i)=>i&&i<p.length-1?[o[0]+nor[i][0]*q[i],o[1]+nor[i][1]*q[i]]:o);return smooth(out,1);
}
const wire=(a,b,straight,fine)=>{if(straight)return[a,b];const p=route(a,b);return fine?refine(p):p};
/* pts[i].raw: 그 점으로 들어오는 선이 직선이다. segs[i]는 pts[i]에서 다음 점까지 */
function rewire(s,i,fine){const n=s.pts.length;for(const k of[(i-1+n)%n,i])if(s.closed||k<n-1){const b=s.pts[(k+1)%n];s.segs[k]=wire(s.pts[k].p,b.p,b.raw,fine)}}
function trace(c,s){c.beginPath();c.moveTo(...s.pts[0].p);for(const g of s.segs)for(let i=1;i<g.length;i++)c.lineTo(g[i][0],g[i][1])}

const near=(p,q,px)=>Math.hypot(p[0]-q[0],p[1]-q[1])*z<=px;
function hit(p){
  if(cur&&near(cur.pts[0].p,p,12))return{first:true};
  if(cur)return null;
  for(const s of shapes)for(let i=0;i<s.pts.length;i++)if(near(s.pts[i].p,p,9))return{s,i};
  for(const s of shapes)for(let k=0;k<s.segs.length;k++){
    const g=s.segs[k];for(let j=1;j<g.length;j++){const a=g[j-1],b=g[j],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.min(1,Math.max(0,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1))),o=[a[0]+dx*t,a[1]+dy*t];if(near(o,p,6))return{s,k,j,o}}
  }
  return null;
}
function lassoDown(p,raw){
  const h=hit(p);active=null;
  if(h?.first){
    if(cur.pts.length<3)return say('점을 3개 이상 찍은 뒤 첫 점을 클릭하세요.');
    cur.pts[0].raw=raw;cur.closed=true;cur.segs.push(wire(cur.pts.at(-1).p,cur.pts[0].p,raw,true));shapes.push(cur);cur=preview=null;
    say('영역을 선택했어요. 점을 끌어 다듬거나, 다른 제품을 이어서 선택하세요. 다 됐으면 "선택한 부분만 남기기"를 누르세요.');
  }else if(h){
    let i=h.i;
    if(i===undefined){const g=h.s.segs[h.k],n={p:h.o,raw:h.s.pts[(h.k+1)%h.s.pts.length].raw};i=h.k+1;h.s.pts.splice(i,0,n);h.s.segs.splice(h.k,1,[...g.slice(0,h.j),h.o],[h.o,...g.slice(h.j)])}
    active={s:h.s,i};stroke={pt:true,s:h.s,i,moved:false,at:ptr};
  }else{
    const q=inside(raw?p:snap(p));
    if(!cur){cur={pts:[{p:q,raw:false}],segs:[],closed:false};say('윤곽을 따라 점을 찍고, 끝나면 큰 첫 점을 클릭하세요.')}
    else if(!near(cur.pts.at(-1).p,q,3)){cur.segs.push(wire(cur.pts.at(-1).p,q,raw,true));cur.pts.push({p:q,raw})}
    preview=null;
  }
  sync();
}
function dropPoint(){
  if(cur){cur.pts.pop();cur.segs.pop();if(!cur.pts.length)cur=null;preview=null}
  else if(active){
    const{s,i}=active;active=null;
    if(s.pts.length<=3)shapes=shapes.filter(x=>x!==s);
    else{s.pts.splice(i,1);s.segs.splice(i,1);const n=s.pts.length,k=(i-1+n)%n,b=s.pts[(k+1)%n];s.segs[k]=wire(s.pts[k].p,b.p,b.raw,true)}
  }
  sync();redraw();
}
function unselect(){shapes=[];cur=preview=active=hot=null;sync();redraw()}
/* 선택을 불투명도로 바꾼다. 남길 때는 안쪽으로, 지울 때는 바깥쪽으로 아주 조금 물려 옛 배경색이 남지 않게 한다 */
function applyLasso(keep){
  if(busy||cur||!shapes.length)return;
  const c=mk(W,H),x=c.getContext('2d'),inset=Math.min(1.6,.5+Math.max(W,H)/4000);x.lineJoin='round';x.lineWidth=inset*2;
  for(const s of shapes){trace(x,s);x.closePath();x.fill('evenodd')}
  if(!keep)for(const s of shapes){trace(x,s);x.closePath();x.stroke()}
  else if(shapes.length===1){x.globalCompositeOperation='destination-out';trace(x,shapes[0]);x.closePath();x.stroke()}
  else{
    /* 겹친 영역의 안쪽 선이 파이지 않도록 하나씩 만들어 합친다 */
    x.clearRect(0,0,W,H);const t=mk(W,H),y=t.getContext('2d');y.lineJoin='round';y.lineWidth=inset*2;
    for(const s of shapes){y.globalCompositeOperation='source-over';y.clearRect(0,0,W,H);trace(y,s);y.closePath();y.fill('evenodd');y.globalCompositeOperation='destination-out';y.stroke();x.drawImage(t,0,0)}
  }
  const o=mk(W,H),v=o.getContext('2d',{willReadFrequently:true});v.filter='blur(.6px)';v.drawImage(c,0,0);
  const d=v.getImageData(0,0,W,H).data,n=new Uint8ClampedArray(W*H);for(let i=0;i<n.length;i++){const m=d[i*4+3];n[i]=A[i]*(keep?m:255-m)/255}
  shapes=[];active=hot=null;commit(0,0,W,H,n);say(keep?'선택한 부분만 남겼어요.':'선택한 부분을 지웠어요.');
}
function drawLasso(k,x,y,r){
  const all=cur?[...shapes,cur]:shapes;if(!all.length)return;
  const line=()=>{for(const[c,l]of[['#fff',4],['#e4002b',2]]){vx.strokeStyle=c;vx.lineWidth=l*r/k;vx.stroke()}};
  vx.setTransform(k,0,0,k,x,y);vx.lineJoin='round';
  for(const s of all){trace(vx,s);if(s.closed){vx.closePath();vx.fillStyle='rgba(228,0,43,.14)';vx.fill('evenodd')}line()}
  if(cur&&preview){vx.beginPath();preview.forEach((p,i)=>i?vx.lineTo(p[0],p[1]):vx.moveTo(p[0],p[1]));vx.setLineDash([7*r/k,5*r/k]);line();vx.setLineDash([])}
  vx.setTransform(1,0,0,1,0,0);
  for(const s of all)s.pts.forEach((q,i)=>{
    const first=s===cur&&!i,on=active?.s===s&&active.i===i||first&&hot?.first,R=(first?8:4.5)*r;
    vx.beginPath();vx.arc(q.p[0]*k+x,q.p[1]*k+y,R,0,7);vx.fillStyle=on?'#e4002b':'#fff';vx.fill();vx.strokeStyle=on?'#fff':'#e4002b';vx.lineWidth=2*r;vx.stroke();
  });
}

/* 열기 */
let clean0;
function start(src,nm){
  const k=Math.min(1,Math.sqrt(MAXPX/(src.width*src.height)));W=Math.max(1,Math.round(src.width*k));H=Math.max(1,Math.round(src.height*k));name=nm;
  clean0=mk(W,H);const c=clean0.getContext('2d',{willReadFrequently:true});c.imageSmoothingQuality='high';c.drawImage(src,0,0,W,H);src.close?.();
  S=c.getImageData(0,0,W,H).data;A=new Uint8ClampedArray(W*H);for(let i=0;i<W*H;i++)A[i]=S[i*4+3];
  clean=mk(W,H);cx=clean.getContext('2d');cx.drawImage(clean0,0,0);mask=mk(W,H);mx=mask.getContext('2d');toMask(0,0,W,H);tidy(0,0,W,H);
  past=[];future=[];dirty=false;E=null;shapes=[];cur=preview=active=hot=null;$('nkName').textContent=`${name}, ${W} × ${H}`;sync();home();
  say(k<1?'이미지가 아주 커서 4천만 화소로 줄였어요.':'제품 가장자리에 점을 찍어 시작하세요.');
}
async function file(f){
  if(!f||busy)return;
  try{start(await createImageBitmap(f),f.name.replace(/\.[^.]+$/,''))}catch(e){console.error(e);say(`${f.name}: 이미지로 읽을 수 없어요. JPG, PNG, WEBP를 넣어 주세요.`,true)}
}
/* 처음 써 보는 사람을 위한 예시: 그라데이션 배경 위의 크림 튜브 */
function demo(){
  const c=mk(1200,900),x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,900);g.addColorStop(0,'#e9e6df');g.addColorStop(1,'#cfc9bd');x.fillStyle=g;x.fillRect(0,0,1200,900);
  x.fillStyle='#0002';x.beginPath();x.ellipse(610,800,230,26,0,0,7);x.fill();
  const t=x.createLinearGradient(440,0,760,0);t.addColorStop(0,'#1c6f8c');t.addColorStop(.35,'#58b7d3');t.addColorStop(1,'#155469');x.fillStyle=t;
  x.beginPath();x.moveTo(430,110);x.lineTo(770,110);x.lineTo(725,690);x.lineTo(475,690);x.fill();x.fillStyle='#134b5e';x.fillRect(430,96,340,34);
  x.fillStyle='#f7f7f5';x.beginPath();x.roundRect(490,690,220,112,12);x.fill();x.fillStyle='#d9d9d4';for(let i=0;i<14;i++)x.fillRect(500+i*15,700,5,92);
  x.fillStyle='#fff';x.font='700 64px sans-serif';x.textAlign='center';x.fillText('CREAM',600,360);x.font='30px sans-serif';x.fillText('50 g',600,420);start(c,'예시');
}
/* 저장하지 않은 작업이 있으면 먼저 묻는다 */
function guard(next){if(!dirty&&!cur&&!shapes.length)return next();after=next;$('nkAsk').hidden=false;$('nkKeep').focus()}
const close=()=>guard(()=>{W=H=0;E=null;shapes=[];cur=preview=active=hot=null;S=A=clean=clean0=mask=null;past=[];future=[];dirty=false;$('nkName').textContent='';say('');dlg.close()});

/* 내보내기 */
function result(){
  let x0=0,y0=0,x1=W,y1=H;
  if($('nkTrim').checked){x0=W;y0=H;x1=y1=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(A[y*W+x]>8){if(x<x0)x0=x;if(x>=x1)x1=x+1;if(y<y0)y0=y;if(y>=y1)y1=y+1}if(x1<=x0)throw Error('남은 부분이 없어요. 복원 붓이나 실행 취소로 되살려 주세요.')}
  const c=mk(x1-x0,y1-y0),x=c.getContext('2d'),bg=$('nkBg').value;x.drawImage(mask,-x0,-y0);x.globalCompositeOperation='source-in';x.drawImage(clean,-x0,-y0);
  if(bg!=='none'){x.globalCompositeOperation='destination-over';x.fillStyle=bg==='white'?'#fff':$('nkColor').value;x.fillRect(0,0,c.width,c.height)}
  return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('이미지가 너무 커서 만들지 못했어요.')),'image/png'));
}
async function out(how){
  if(busy||!W)return;busy=true;say('만드는 중…');sync();
  try{
    const b=await result(),fn=`${name.replace(/[\\/:*?"<>|]/g,'_')}_배경제거.png`;busy=false;
    if(how==='png'){say('저장 확인을 기다리는 중…');say(await app.deliver(fn,b));dirty=false}
    else if(await app.open([new File([b],fn)])){say('PDF 맨 뒤에 새 페이지로 추가했어요. 닫으면 볼 수 있습니다.');dirty=false}
    else say('PDF에 추가하지 못했어요.',true);
  }catch(e){console.error(e);say(app.why(e),e.code!=='declined')}
  busy=false;sync();
}

/* 조작 */
const pos=e=>{const r=view.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]},toImg=([x,y])=>[(x-ox)/z,(y-oy)/z];
function dab(a,b){
  const w=$('nkBrush').value/z;mx.globalCompositeOperation=tool==='erase'?'destination-out':'source-over';mx.strokeStyle='#fff';mx.lineWidth=w;mx.lineCap='round';
  mx.beginPath();mx.moveTo(...a);mx.lineTo(b[0]+.001,b[1]);mx.stroke();mx.globalCompositeOperation='source-over';
  const s=stroke,m=w/2+2;s.x0=Math.min(s.x0,a[0]-m,b[0]-m);s.y0=Math.min(s.y0,a[1]-m,b[1]-m);s.x1=Math.max(s.x1,a[0]+m,b[0]+m);s.y1=Math.max(s.y1,a[1]+m,b[1]+m);
}
view.addEventListener('pointerdown',e=>{
  if(!W||busy||stroke)return;ptr=pos(e);alt=e.altKey;const hand=tool==='hand'||e.button===1||e.button===2;view.setPointerCapture(e.pointerId);
  if(hand)stroke={hand:true,p:ptr,ox,oy};
  else if(tool==='lasso')lassoDown(toImg(ptr),e.altKey);
  else if(tool==='wand')wand(...toImg(ptr).map(Math.floor));
  else{stroke={last:toImg(ptr),x0:1e9,y0:1e9,x1:-1e9,y1:-1e9};dab(stroke.last,stroke.last)}
  redraw();
});
view.addEventListener('pointermove',e=>{
  ptr=pos(e);alt=e.altKey;
  if(stroke?.pt){
    if(!stroke.moved&&Math.hypot(ptr[0]-stroke.at[0],ptr[1]-stroke.at[1])<3)return;
    stroke.moved=true;const q=toImg(ptr);stroke.s.pts[stroke.i].p=inside(alt?q:snap(q));rewire(stroke.s,stroke.i,false);
  }else if(stroke?.hand){ox=stroke.ox+ptr[0]-stroke.p[0];oy=stroke.oy+ptr[1]-stroke.p[1]}
  else if(stroke)for(const c of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]){const p=toImg(pos(c));dab(stroke.last,p);stroke.last=p}
  redraw();
});
function lift(){
  const s=stroke;stroke=null;if(s?.pt){if(s.moved)rewire(s.s,s.i,true);sync();redraw();return}if(!s||s.hand)return;
  const x=Math.max(0,Math.floor(s.x0)),y=Math.max(0,Math.floor(s.y0)),w=Math.min(W,Math.ceil(s.x1))-x,h=Math.min(H,Math.ceil(s.y1))-y;if(w<1||h<1)return;
  const d=mx.getImageData(x,y,w,h).data,n=new Uint8ClampedArray(w*h);for(let i=0;i<n.length;i++)n[i]=d[i*4+3];commit(x,y,w,h,n);
}
view.addEventListener('pointerup',lift);view.addEventListener('pointercancel',lift);
view.addEventListener('pointerleave',()=>{ptr=null;redraw()});view.addEventListener('contextmenu',e=>e.preventDefault());
view.addEventListener('wheel',e=>{e.preventDefault();if(W)zoom(Math.exp(-e.deltaY*.0015),...pos(e))},{passive:false});
addEventListener('resize',()=>{if(dlg.open&&W)home()});

const on=(i,f,e='click')=>$(i).addEventListener(e,f);
for(const b of dlg.querySelectorAll('[data-tool]'))b.addEventListener('click',()=>{tool=b.dataset.tool;sync();redraw()});
for(const i of['nkOpen','nkOpen2'])on(i,()=>$('nkFile').click());
on('nkFile',e=>{const f=e.target.files[0];e.target.value='';if(f)guard(()=>file(f))},'change');
on('nkDemo',demo);on('nkKeepSel',()=>applyLasso(true));on('nkCutSel',()=>applyLasso(false));on('nkDelPt',dropPoint);on('nkUnsel',unselect);on('nkUndo',()=>cur?dropPoint():undo());on('nkRedo',redo);on('nkClose',close);
on('nkReset',()=>{const n=new Uint8ClampedArray(W*H);for(let i=0;i<n.length;i++)n[i]=S[i*4+3];commit(0,0,W,H,n);say('원본으로 되돌렸어요.')});
on('nkIn',()=>zoom(1.4));on('nkOut',()=>zoom(1/1.4));on('nkFit',home);
for(const i of['nkBg','nkColor','nkGhost'])on(i,()=>{sync();redraw()},'input');
on('nkPng',()=>out('png'));on('nkPdf',()=>out('pdf'));
on('nkKeep',()=>{$('nkAsk').hidden=true;after=null});on('nkGo',()=>{const f=after;$('nkAsk').hidden=true;after=null;dirty=false;f?.()});
dlg.addEventListener('cancel',e=>{if(e.target!==dlg)return;e.preventDefault();if(!$('nkAsk').hidden)$('nkKeep').click();else if(cur||shapes.length){unselect();say('선택을 취소했어요.')}else close()});
dlg.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&(k==='z'||k==='y')){e.preventDefault();k==='y'||e.shiftKey?redo():cur?dropPoint():undo()}
  else if((e.key==='Backspace'||e.key==='Delete')&&(cur||active)){e.preventDefault();dropPoint()}
  else if(e.key==='Alt'){e.preventDefault();alt=true;redraw()}
  else if(e.key==='['||e.key===']'){$('nkBrush').value=+$('nkBrush').value+(e.key===']'?6:-6);redraw()}
});
dlg.addEventListener('keyup',e=>{if(e.key==='Alt'){e.preventDefault();alt=false;redraw()}});
/* 끌어다 놓은 파일은 누끼 화면이 열려 있으면 여기서 받는다 */
dlg.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();$('board').classList.remove('over');const f=e.dataTransfer.files[0];if(f)guard(()=>file(f))});

on('nukki',async()=>{
  dlg.showModal();sync();const p=app.picked()[0];if(!p)return say('');
  say('페이지를 불러오는 중…');
  try{start(await app.pageCanvas(p),p.s.name)}catch(e){console.error(e);say('이 페이지를 불러오지 못했어요.',true)}
});
}
