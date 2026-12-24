/* 3D 튜브 앱: 튜브 시안 → 3D. 검은 바(아이마크)의 가로 위치가 뒷면 중앙, 둘레 절반만큼 떨어진 곳이 앞면 중앙이고, 바가 있는 쪽 끝이 접착부다 */
{
let T=null;
const $=i=>document.getElementById('tu-'+i),J=pdfjsLib,app=window.pdfApp,dlg=document.getElementById('tu'),mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c},clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const say=(t,bad)=>{$('msg').textContent=t;$('msg').classList.toggle('bad',!!bad)};

/* ---------- 시안 읽기 ---------- */
async function read(pg,rotation){
  const vp=pg.getViewport({scale:1,rotation}),O=J.OPS,{fnArray:F,argsArray:R}=await pg.getOperatorList(),mul=J.Util.transform,K=25.4/72;
  let st={m:vp.transform.map(v=>v*K),sc:'#000000',fc:'#000000'},path=[];const stack=[],segs=[],bars=[],hex=a=>'#'+[0,1,2].map(i=>Math.round(a[i]).toString(16).padStart(2,'0')).join(''),pt=(x,y)=>[st.m[0]*x+st.m[2]*y+st.m[4],st.m[1]*x+st.m[3]*y+st.m[5]];
  const lum=c=>[1,3,5].reduce((s,i)=>s+parseInt(c.slice(i,i+2),16),0)/3;
  const stroke=()=>{for(const s of path)for(let i=1;i<s.length;i++)if(!s[i].c&&st.sc!=='#ffffff')segs.push({a:s[i-1].p,b:s[i].p,s:st.sc})};
  const fill=()=>{if(path.length!==1||lum(st.fc)>70)return;const s=path[0];if(s.some(v=>v.c)||s.length<4||s.length>6)return;const x=s.map(v=>v.p[0]),y=s.map(v=>v.p[1]),r={x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y)},on=(v,a,b)=>Math.min(Math.abs(v-a),Math.abs(v-b))<.12;
    if(s.every(v=>on(v.p[0],r.x0,r.x1)&&on(v.p[1],r.y0,r.y1)))bars.push(r)};
  for(let i=0;i<F.length;i++){const f=F[i],a=R[i];
    if(f===O.save)stack.push({...st});else if(f===O.restore){if(stack.length)st=stack.pop()}else if(f===O.transform)st.m=mul(st.m,a);
    else if(f===O.paintFormXObjectBegin){stack.push({...st});if(a[0])st.m=mul(st.m,a[0])}else if(f===O.paintFormXObjectEnd){if(stack.length)st=stack.pop()}
    else if(f===O.setStrokeRGBColor)st.sc=hex(a);else if(f===O.setFillRGBColor)st.fc=hex(a);
    else if(f===O.constructPath){path=[];let n=0,sp=null;const c=a[1],go=(x,y,cv)=>{const p={p:pt(x,y),c:cv};sp?sp.push(p):path.push(sp=[p])};
      for(const o of a[0]){if(o===O.moveTo){path.push(sp=[{p:pt(c[n],c[n+1])}]);n+=2}else if(o===O.lineTo){go(c[n],c[n+1]);n+=2}else if(o===O.curveTo){go(c[n+4],c[n+5],true);n+=6}else if(o===O.curveTo2||o===O.curveTo3){go(c[n+2],c[n+3],true);n+=4}else if(o===O.closePath){if(sp)sp.push({p:sp[0].p})}
        else if(o===O.rectangle){const[x,y,w,h]=c.slice(n,n+4);n+=4;path.push([[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]].map(v=>({p:pt(...v)})));sp=null}}}
    else if(f===O.stroke||f===O.closeStroke)stroke();else if(f===O.fill||f===O.eoFill)fill();
    else if([O.fillStroke,O.eoFillStroke,O.closeFillStroke,O.closeEOFillStroke].includes(f)){fill();stroke()}}
  const text=(await pg.getTextContent()).items.map(i=>i.str).join(' ');return{vp,w:vp.width*K,h:vp.height*K,segs,bars,text};
}
const union=r=>{r.sort((a,b)=>a[0]-b[0]);const o=[];for(const[a,b]of r){const l=o.at(-1);l&&a<=l[1]?l[1]=Math.max(l[1],b):o.push([a,b])}return o};
function frames(segs,w,h){
  const by=new Map();for(const s of segs){if(!by.has(s.s))by.set(s.s,[]);by.get(s.s).push(s)}const out=[];
  const axis=(set,i)=>{const o=[];for(const s of set)if(Math.abs(s.a[i]-s.b[i])<.3&&Math.abs(s.a[1-i]-s.b[1-i])>1.2){const v=(s.a[i]+s.b[i])/2,c=[Math.min(s.a[1-i],s.b[1-i]),Math.max(s.a[1-i],s.b[1-i])],l=o.find(q=>Math.abs(q.v-v)<.4);l?l.r.push(c):o.push({v,r:[c]})}for(const l of o){l.r=union(l.r);l.n=l.r.reduce((s,[a,b])=>s+b-a,0)}return o.sort((a,b)=>b.n-a.n).slice(0,30).sort((a,b)=>a.v-b.v)},cov=(l,a,b)=>l.r.reduce((s,[x,y])=>s+Math.max(0,Math.min(y,b)-Math.max(x,a)),0)/(b-a);
  for(const[s,set]of by){const X=axis(set,0),Y=axis(set,1);for(let a=0;a<X.length;a++)for(let b=a+1;b<X.length;b++){const x0=X[a].v,x1=X[b].v;if(x1-x0<25)continue;const ys=Y.filter(l=>cov(l,x0,x1)>.75);for(let c=0;c<ys.length;c++)for(let e=c+1;e<ys.length;e++){const y0=ys[c].v,y1=ys[e].v;if(y1-y0<25||(x1-x0)*(y1-y0)>w*h*.985)continue;if(cov(X[a],y0,y1)>.75&&cov(X[b],y0,y1)>.75)out.push({x0,x1,y0,y1,s})}}}
  return out;
}
/* 튜브 몸통 고르기: 적혀 있는 지름과 치수, 그리고 한쪽 끝에 붙은 검은 바가 단서다 */
function pick(d){
  const F=frames(d.segs,d.w,d.h),t=d.text,m=t.match(/(\d{2}(?:\.\d+)?)\s*[ΦØφ⌀∅]/)||t.match(/[ΦØφ⌀∅]\s*(\d{2}(?:\.\d+)?)/),dia=m?+m[1]:0,sz=[...t.matchAll(/(\d{2,3}(?:\.\d+)?)\s*(?:mm)?\s*[x×X*]\s*(\d{2,3}(?:\.\d+)?)/g)].map(v=>[+v[1],+v[2]]);let best=null;
  const mark=r=>{let b=null;for(const q of d.bars){const w=q.x1-q.x0,h=q.y1-q.y0,L=Math.max(w,h),S=Math.min(w,h);if(L<3||L>25||S<.8||S>9||L/S<1.4||q.x0<r.x0-.5||q.x1>r.x1+.5||q.y0<r.y0-.5||q.y1>r.y1+.5)continue;
      const g=h>=w?[['top',q.y0-r.y0],['bottom',r.y1-q.y1]]:[['left',q.x0-r.x0],['right',r.x1-q.x1]];for(const[side,gap]of g)if(gap<12&&(!b||gap<b.gap))b={side,gap:Math.max(0,gap),q}}return b};
  for(const r of F){
    const w=r.x1-r.x0,h=r.y1-r.y0,k=mark(r);let s=Math.sqrt(w*h)/200;const c=Math.PI*dia;if(k)s+=3;if(dia){const x=k?(k.side==='top'||k.side==='bottom'?w:h):Math.abs(w-c)<Math.abs(h-c)?w:h;if(Math.abs(x-c)<c*.008)s+=4}if(sz.some(([a,b])=>Math.abs(a-w)<.8&&Math.abs(b-h)<.8||Math.abs(a-h)<.8&&Math.abs(b-w)<.8))s+=3;
    if(!best||s>best.s0)best={s0:s,r,k};
  }
  if(!best||best.s0<=2.9)return null;
  /* 안내선: 몸통을 거의 끝에서 끝까지 가로지르거나 세로지르는 곧은 선의 색 (재단선, 융착선, 중앙선, 여백선) */
  const q=best.r,W=q.x1-q.x0,H=q.y1-q.y0,by=new Map();
  for(const s of d.segs)for(const i of[0,1]){const v=s.a[i],lo=i?q.y0:q.x0,hi=i?q.y1:q.x1,a=Math.min(s.a[1-i],s.b[1-i]),b=Math.max(s.a[1-i],s.b[1-i]),A=i?q.x0:q.y0,B=i?q.x1:q.y1;if(Math.abs(v-s.b[i])>.3||v<lo-.6||v>hi+.6||Math.min(b,B)-Math.max(a,A)<(B-A)*.85)continue;if(!by.has(s.s))by.set(s.s,[]);by.get(s.s).push({i,v})}
  if(!by.has(q.s))by.set(q.s,[]);best.guides=by;best.dia=dia;return best;
}
/* 안내선 색으로 긋는 순간을 건너뛰며 그려서 재단선을 뺀다 */
async function paint(pg,scale,skip,rotation,foil){
  const vp=pg.getViewport({scale,rotation}),c=mk(vp.width,vp.height),x=c.getContext('2d',{alpha:false,willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);const P=CanvasRenderingContext2D.prototype,S=P.stroke;
  if(skip?.size)P.stroke=function(...a){if(skip.has(this.strokeStyle))return;return S.apply(this,a)};try{await boxKit.foilPaint(foil?.on,scale*72/25.4,()=>pg.render({canvasContext:x,viewport:vp}).promise)}finally{P.stroke=S}return c;
}

/* ---------- 상태 ---------- */
/* D: {src(캔버스), k(px/mm), r(영역 mm), side(접착부 방향), back(뒷면 중앙, 영역 폭의 비율), bar(검은 바 mm), gap} */
let D=null,art=null,tex=null,mode='3d',q=null,goal=null,zoom=1,pose=null,level=false,lk=0,high=0,floor=null,cap='short',finish='white',custom='#1a335c',ren,cam,scene,rootG=null,busy=false;
/* 접착부가 위로 오도록 돌린 몸통 그림 */
function flatten(){
  const{r,k,src,side}=D,w=(r.x1-r.x0)*k,h=(r.y1-r.y0)*k,tn=side==='left'||side==='right',c=mk(tn?h:w,tn?w:h),x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  x.save();if(side==='bottom'){x.translate(w,h);x.rotate(Math.PI)}else if(side==='left'){x.translate(h,0);x.rotate(Math.PI/2)}else if(side==='right'){x.translate(0,w);x.rotate(-Math.PI/2)}
  x.drawImage(src,r.x0*k,r.y0*k,w,h,0,0,w,h);
  if(D.bar&&$('hideBar').checked){const b=D.bar;x.fillStyle='#fff';x.fillRect((b.x0-r.x0-.3)*k,(b.y0-r.y0-.3)*k,(b.x1-b.x0+.6)*k,(b.y1-b.y0+.6)*k)}
  x.restore();if(D.gap>.4&&$('blank').checked){x.fillStyle='#fff';x.fillRect(0,0,c.width,(D.gap+.12)*k)}
  /* 겹쳐 붙이는 튜브는 겹치는 여유를 잘라, 실제 둘레만큼만 감는다 */
  let o=c;if(D.wrap&&D.wrap.side===side){o=mk(D.wrap.w*k,c.height);o.getContext('2d',{willReadFrequently:true}).drawImage(c,-D.wrap.x*k,0)}
  art=o;D.W=o.width/k;D.L=o.height/k;
}

/* ---------- 재질 ---------- */
const VS=`attribute vec2 mm;attribute float seal;varying vec2 vUv,vM;varying vec3 vN;varying vec3 vP,vA;varying float vS,vY;void main(){vA=normalMatrix*vec3(0.,1.,0.);vUv=uv;vM=mm;vS=seal;vY=abs(normal.y);vN=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}`;
const FS=`uniform sampler2D map;uniform float useMap,gloss,metal,ribs,groove;uniform vec3 color;varying vec2 vUv,vM;varying vec3 vN,vP,vA;varying float vS,vY;
/* 금속 광택: 실제 은색 팁 사진에서 읽은 색 배열(LUT)을 팁 둘레에 입힌다. x는 보이는 폭에서의 위치(-1~1, 양수가 조명 쪽)라 각도를 바꿔도 빛줄기가 길이 방향으로 유지된다 */
uniform sampler2D lut;vec3 sheen(float x){return pow(texture2D(lut,vec2(.0078+.9844*(.5+.5*clamp(x,-1.,1.)),clamp((37.-vM.y)/37.,.125,.875))).rgb,vec3(2.2));}
float sb(float x,float a,float b,float e){return smoothstep(a-e,a+e,x)-smoothstep(b-e,b+e,x);}
void main(){
  vec3 n=normalize(vN),e=normalize(-vP),l=normalize(vec3(-.25,.78,.62));if(dot(n,e)<0.)n=-n;
  if(ribs>0.&&vY<.4){float a=fract(vM.x*ribs);n=normalize(n+.55*(a<.5?-1.:1.)*smoothstep(0.,.25,abs(a-.5))*normalize(cross(n,vec3(.001,1.,0.)))*.5);}
  float f=dot(n,l),s=clamp(.84+.22*f,.55,1.02);s*=mix(.74,1.,smoothstep(0.,.62,dot(n,e)));
  if(vS>.5)s*=.93+.07*smoothstep(.2,.5,abs(fract(vM.x*1.2)-.5)*1.5);
  if(ribs>0.&&vY<.4)s*=.84+.16*smoothstep(.1,.5,abs(fract(vM.x*ribs)-.5)*1.5);
  if(groove>0.){s*=1.-.45*exp(-pow((vM.y-groove)/.22,2.));}
  vec3 c=color;if(useMap>.5)c*=texture2D(map,vUv).rgb;
  if(metal>.5){vec3 a=normalize(vA),t=cross(a,e);float q=length(t);t/=max(q,.001);float x=dot(n,t),w=.5+.5*clamp(dot(t,l)*4.,-1.,1.);
    vec3 m=mix(sheen(-x),sheen(x),w),p=mix(vec3(.30,.29,.28),vec3(.80,.82,.82),smoothstep(-.3,1.,f));
    /* 끝면처럼 축을 향한 면과, 팁을 정면으로 볼 때는 부드러운 명암으로 */
    m=mix(p,m,smoothstep(.12,.5,q)*(1.-smoothstep(.55,.9,abs(dot(n,a)))));
    /* 색 있는 금속은 어두운 곳일수록 색이 진해진다 */
    float y=dot(m,vec3(.3,.6,.1));c=pow(c,vec3(1.+.4*(1.-smoothstep(.1,.6,y))))*m*1.04;c=mix(c,vec3(1.),.35*smoothstep(.86,1.,y));}
  else{c*=pow(s,2.2);vec3 h=normalize(l+e);c+=gloss*(.5*pow(max(dot(n,h),0.),60.)+.25*sb(reflect(-e,n).y,.62,.9,.08));}
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
  #include <encodings_fragment>
}`;
const LUT='d4d0cdd1d1d1d0d4d5d3d8d9d5dadbd6dbdcd7dbdcd7dadbd7dadbd8dadbd8dbdbd8dbdbd8dbdbd8dbdbd7dbdbd7dbdbd6dadad7dadbd8dbdbdadcdddfe1e1e6e8e8edefefeaebebd5d6d5b3b2b1918f8d807c7a85817d9b9793b7b3afcecbc8dcdbd8dededbd2d3d0bec0beb1b2b1b3b4b4c6c7c7dfe0e0f0f1f2f5f7f9f3f6faf2f7faf6f9fcf8fafcf2f4f6e2e4e5c9cccbafb3b09b9f9990928b8b8a8287837b837d74807a7186807796928aacaba5bfbfbec4c7c8bec3c6b5babdb0b5b8dadbdcd4d6d8d1d5d6d2d7d8d4dadbd6dbddd6dcddd6dcddd6dcdcd6dcdcd6dcdcd6dddcd6dddbd6dddbd7dddcd7dddcd8dcdcd8dddcdadddddcdfdfdfe2e2e6e8e9edeff0eceeeed6d6d6adacab85838175747182817e9d9c99b6b5b1c6c5c1cbcac6c3c2beb3b3afa8a8a3adada9c2c2bfdededcf3f3f3fcfcfcfcfcfcfafafbfcfcfcfefefefefefef8f9f9eaebead3d5d2babbb6a5a59d96948b8d897f878076837c7188807799948db4b2aecbcccbd4d7d7cfd3d4c6cbccc2c4c4c6c1bfcaced0c9cecfcfd4d5d5dadcd7ddded7ddded7ddded7ddddd7ddddd7ddddd7ddddd7dcddd7dcdcd7dcdcd7dcdcd7dddcd7dddcd8dfdddbe1dfdfe4e2e3e6e5e7eaeaeef1f0edefefd3d4d4a1a1a17473726b6866837e7ca29b97b4aea9bbb7b1b6b5afa8a9a39798908f8f859a9a8fb7b7aedadbd6f4f5f3fdfdfdfcfcfcf8f9f9f8f9f9fbfcfcf8f8f8e6e6e5cbcbc7b1b0aa9f9d949591888f8b808b847a847c727c73697b71678d867daeaca6cbcdcbd5dadacfd5d6c5cbccbec4c5c2c6c6bbc1c2ccd2d3d7dcdedadfe1dae0e0dadfe0dadfe0d9dfe0d9dfe0d9dfe0d9dfdfd9dfdfd9dfdfd9dfdfd9dfdfd9dfdfdae0e0dce2e1e0e4e3e4e6e5e7e8e8eaebebeff1f1eef0f1d0d1d29393946665646f6b69948e8ab0aaa5b7b3aeaba9a496968f82837b77776d76766b8182779a9c93bdc0bae0e3e0f7f8f8fdfefefefefefefefefdfdfdf2f2f1dadbd8c0c0baabaaa09d998d958e828e867a8a8176867d727f766b776d637c736a97918bbcbbb8d2d6d6d3d8dacacfd1c1c6c8bec3c5';let lutTex=null;const lut=()=>{if(!lutTex){const d=new Uint8Array(1024);for(let i=0;i<256;i++){for(let c=0;c<3;c++)d[i*4+c]=parseInt(LUT.substr(i*6+c*2,2),16);d[i*4+3]=255}lutTex=new T.DataTexture(d,64,4);lutTex.minFilter=lutTex.magFilter=T.LinearFilter;lutTex.needsUpdate=true}return lutTex};
const mat=o=>new T.ShaderMaterial({vertexShader:VS,fragmentShader:FS,side:o.side??T.FrontSide,uniforms:{lut:{value:lut()},map:{value:o.tex??null},useMap:{value:o.tex?1:0},color:{value:new T.Color(o.color??'#fff').convertSRGBToLinear()},gloss:{value:o.gloss??0},metal:{value:o.metal?1:0},ribs:{value:o.ribs??0},groove:{value:o.groove??0}}});
function grid(nu,nv,at){
  const P=[],N=[],U=[],S=[],M=[],I=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const o=at(i,j);P.push(...o.p);N.push(...(o.n??[0,0,1]));U.push(...(o.uv??[0,0]));S.push(o.seal?1:0);M.push(...o.mm)}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;I.push(a,c,b,b,c,d)}
  const g=new T.BufferGeometry(),F=(a,n)=>new T.Float32BufferAttribute(a,n);g.setAttribute('position',F(P,3));g.setAttribute('normal',F(N,3));g.setAttribute('uv',F(U,2));g.setAttribute('seal',F(S,1));g.setAttribute('mm',F(M,2));g.setIndex(I);return g;
}
/* 회전체. p: [반지름, y] 위에서 아래로. 꺾인 모서리는 점을 겹쳐 넣어 날을 세운다 */
function lathe(p,o){
  const n=p.length-1,N=p.map((_,k)=>{const f=i=>{const a=p[i],b=p[i+1];if(!a||!b||Math.hypot(b[0]-a[0],b[1]-a[1])<1e-6)return null;const l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[-(b[1]-a[1])/l,(b[0]-a[0])/l]},u=f(k-1),v=f(k);if(!u||!v)return u||v||[1,0];const s=[u[0]+v[0],u[1]+v[1]],l=Math.hypot(...s)||1;return[s[0]/l,s[1]/l]}),y0=p[0][1];
  return new T.Mesh(grid(72,n,(i,j)=>{const a=i/72*Math.PI*2,s=Math.sin(a),c=Math.cos(a);return{p:[s*p[j][0],p[j][1],c*p[j][0]],n:[s*N[j][0],N[j][1],c*N[j][0]],mm:[i/72,y0-p[j][1]]}}),mat({...o,side:T.DoubleSide}));
}
const arc=(cx,cy,r,a,b,n=6)=>Array.from({length:n+1},(_,k)=>{const t=a+(b-a)*k/n;return[cx+r*Math.cos(t),cy+r*Math.sin(t)]}),Q=Math.PI/2;

/* ---------- 팁 샘플. y=0이 튜브 어깨, 아래로 내려간다. R은 튜브 반지름 ---------- */
const CAPS={
  short:{name:'짧은 원뿔형',make:(R,o)=>[lathe([[R*.68,0],[R*.70,-.5],...arc(R*.5-1.2,-20+1.2,1.2,0,-Q),[0,-20]],{...o,ribs:o.metal?0:48})],len:20},
  cone:{name:'긴 원뿔형',make:(R,o)=>[lathe([[R*.755,0],[R*.76,-.3],[R*.715,-2.6],[R*.685,-5],[R*.659,-7.6],[R*.60,-13],[R*.545,-19],[R*.49,-26],...arc(R*.42-1.1,-36+1.1,1.1,0,-Q),[0,-36]],o)],len:36},
  screw:{name:'돌림형',make:(R,o)=>[lathe([[R*.66,0],[R*.68,-.4],...arc(R*.68-1,-15+1,1,0,-Q),[0,-15]],{...o,ribs:44})],len:15},
  stand:{name:'세우는 넓은 캡',make:(R,o)=>[lathe([[R*.96,.6],[R*.985,0],...arc(R*.985-1.4,-24+1.4,1.4,0,-Q),[0,-24]],o)],len:24},
  flip:{name:'플립형',make:(R,o)=>{const a=lathe([[R*.96,.6],[R*.985,0],[R*.985,-9]],o),b=lathe([[R*.95,-9],[R*.95,-9.6]],{...o,metal:false,color:'#77797c'}),c=lathe([[R*.985,-9.6],...arc(R*.985-2.4,-25+2.4,2.4,0,-Q),[0,-25]],o),g=new T.Group(),t=lathe([[0,.0],...arc(3.2-.6,-.6,.6,Q,0),[3.2,-1.6]],o);t.rotation.x=Q;t.scale.set(1,1,.45);t.position.set(0,-10.4,R*.985+.9);g.add(a,b,c,t);return[g]},len:25},
  nozzle:{name:'뾰족 노즐형',make:(R,o)=>[lathe([[R*.68,0],[R*.7,-.4],...arc(R*.7-1,-10+1,1,0,-Q),[R*.36,-10]],{...o,ribs:44}),lathe([[R*.36,-10],[R*.33,-11],[R*.15,-36],...arc(R*.15-.6,-38+.6,.6,0,-Q),[0,-38]],o)],len:38}};
const FIN={silver:{name:'은색',color:'#ffffff',metal:1,sw:'linear-gradient(#cdd2d3,#7d746a 16%,#fdfdfb 38%,#8a857d 52%,#dde1e1 60%,#dadfe0)'},gold:{name:'금색',color:'#f8cd78',metal:1,sw:'linear-gradient(#94692a 12%,#fff0c8 30%,#9a6f2d 48%,#dcb263 60%,#e3ba6c)'},white:{name:'흰색',color:'#ffffff',gloss:.25},black:{name:'검정',color:'#1b1c1f',gloss:.3},custom:{name:'직접 고르기',gloss:.25}};
const look=()=>{const f=FIN[finish];return{color:finish==='custom'?custom:f.color,metal:f.metal||(finish==='custom'&&$('capMetal').checked),gloss:f.gloss??0}};

/* ---------- 튜브 몸통 ---------- */
function build(){
  if(rootG)rootG.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});tex?.dispose();
  tex=new T.CanvasTexture(art);tex.encoding=T.sRGBEncoding;tex.wrapS=T.RepeatWrapping;tex.anisotropy=ren.capabilities.getMaxAnisotropy();
  const C=D.W,L=D.L,R=C/2/Math.PI,crimp=+$('crimp').value,nu=128,nv=72,N=720,rings=[],per=(a,b)=>{const h=((a-b)/(a+b))**2;return Math.PI*(a+b)*(1+3*h/(10+Math.sqrt(4-3*h)))};
  for(let j=0;j<=nv;j++){
    const y=j<=8?crimp*j/8:crimp+(L-crimp)*(j-8)/(nv-8),t=clamp((y-crimp)/(L-crimp),0,1),b=Math.max(.3,R*Math.sin(Math.min(1,t/.9)*Q)**.94);let lo=R*.8,hi=R*1.6;for(let n=0;n<34;n++){const m=(lo+hi)/2;per(m,b)<C?lo=m:hi=m}const a=(lo+hi)/2;
    const cum=[0];let px=0,pz=-b;for(let n=1;n<=N;n++){const h=n/N*2*Math.PI,x=-a*Math.sin(h),z=-b*Math.cos(h);cum.push(cum[n-1]+Math.hypot(x-px,z-pz));px=x;pz=z}
    const ring=[];let n=0;for(let i=0;i<=nu;i++){const g=cum[N]*i/nu;while(n<N-1&&cum[n+1]<g)n++;const h=(n+clamp((g-cum[n])/(cum[n+1]-cum[n]||1),0,1))/N*2*Math.PI;ring.push([-a*Math.sin(h),-b*Math.cos(h)])}
    rings.push({y,ring});
  }
  const g=new T.Group(),nrm=(i,j)=>{const w=k=>(k+nu)%nu,A=rings[j].ring[w(i-1)],B=rings[j].ring[w(i+1)],p=rings[Math.max(0,j-1)],n=rings[Math.min(nv,j+1)],u=[B[0]-A[0],0,B[1]-A[1]],v=[n.ring[w(i)][0]-p.ring[w(i)][0],-(n.y-p.y),n.ring[w(i)][1]-p.ring[w(i)][1]],c=[v[1]*u[2]-v[2]*u[1],v[2]*u[0]-v[0]*u[2],v[0]*u[1]-v[1]*u[0]],l=Math.hypot(...c)||1;return c.map(q=>q/l)};
  /* 고리는 뒤 가운데에서 시작해 왼쪽, 앞, 오른쪽으로 돈다. 그래서 시작점의 그림 위치가 검은 바의 위치다 */
  const gl=$('surf').value==='gloss'?.55:.06,base=$('base').value,y0=L/2+CAPS[cap].len/2;
  g.add(new T.Mesh(grid(nu,nv,(i,j)=>{const o=rings[j],p=o.ring[i];return{p:[p[0],y0-o.y,p[1]],n:nrm(i,j),uv:[D.back+i/nu,1-o.y/L],seal:o.y<crimp-.01,mm:[i/nu*C,o.y]}}),mat({tex,color:base,gloss:gl,side:T.DoubleSide})));
  /* 어깨: 둥글게 말려 들어가 목까지 */
  const s=new T.Group();s.position.y=y0-L;const e=Math.min(3,R*.22);s.add(lathe([[R,.02],...arc(R-e,0,e,0,-Q*.82,8),[R*.62,-e-1]],{color:base,gloss:gl}));
  const c=new T.Group();c.position.y=y0-L-e*.72;c.add(...CAPS[cap].make(R,look()));g.add(s,c);
  rootG=new T.Group();rootG.add(g);D.size=Math.hypot(L+CAPS[cap].len,C/2)/2;ground();
}
/* ---------- 바닥에 놓기 ----------
   lie: 앞면이 위로, back: 뒷면이 위로, stand: 팁을 바닥에 대고 선다. 눕힌 튜브는 납작한 접착부도 바닥에 닿게 살짝 기운다 */
const base=p=>p==='stand'?new T.Quaternion():spin([0,0,1],-Math.atan(D.W/2/Math.PI/D.L)*180/Math.PI).multiply(spin([1,0,0],p==='back'?90:-90)).multiply(flatQ());
const rotOf=()=>(goal??q).clone().multiply(base(pose).invert()),span=()=>pose==='stand'?[0,60]:[5,90];
function setPose(p){pose=p;level=!!p;if(!p){lk=0;lift()}else ground();for(const b of dlg.querySelectorAll('[data-pose]'))b.setAttribute('aria-pressed',!!p&&(b.dataset.pose==='stand')===(p==='stand'));sync()}
function setEye(h,now,y){
  /* 처음 누르면 지금 보이는 모습에 가장 가까운 자세로 바닥에 놓는다 */
  if(!pose){const g=goal??q,u=new T.Vector3(0,1,0).applyQuaternion(g),f=new T.Vector3(0,0,1).applyQuaternion(g);setPose(u.y>.7?'stand':f.z<-.05?'back':'lie');const d=h-high;high=eye3d.read(T,rotOf()).e;h=high+d}
  y??=eye3d.read(T,rotOf()).y;high=clamp(h,...span());level=true;const g=eye3d.rot(T,high,y).multiply(base(pose));if(now){q.copy(g);goal=null}else goal=g;redraw();
}
const eyeNow=()=>!pose?high:level?high:clamp(eye3d.read(T,rotOf()).e,...span());
function eyeText(){$('eye').querySelector('output').textContent=!pose?'바닥에 놓기':!level?'기울어진 상태':high<.5?'정면 (0도)':high>89.5?'바로 위 (90도)':`위에서 ${Math.round(high)}도`}
/* 바닥에 닿은 높이와 그림자. 닿은 자리는 진하고 좁게, 튜브 전체는 옅고 넓게 */
function lift(){rootG?.getObjectByName('floor')?.removeFromParent();if(floor){floor.mesh.geometry.dispose();floor.mesh.material.map.dispose();floor.mesh.material.dispose();floor=null}}
function ground(){
  if(!pose||!rootG)return;lift();
  const b=base(pose),v=new T.Vector3(),all=[];rootG.quaternion.identity();rootG.updateMatrixWorld(true);rootG.traverse(o=>{const p=o.geometry?.attributes.position;if(p)for(let i=0;i<p.count;i+=2)all.push(v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).applyQuaternion(b).toArray())});
  const mm=[0,1,2].map(i=>[Math.min(...all.map(a=>a[i])),Math.max(...all.map(a=>a[i]))]),lo=mm[1][0],tall=mm[1][1]-lo,w=mm[0][1]-mm[0][0],dp=mm[2][1]-mm[2][0],pad=Math.max(12,Math.min(w,dp)*.6),W=w+2*pad,H=dp+2*pad,k=640/Math.max(W,H);
  const hull=a=>{a=a.map(p=>[p[0],p[2]]).sort((p,q)=>p[0]-q[0]||p[1]-q[1]);const x=(o,p,q)=>(p[0]-o[0])*(q[1]-o[1])-(p[1]-o[1])*(q[0]-o[0]),h=l=>{const s=[];for(const p of l){while(s.length>1&&x(s.at(-2),s.at(-1),p)<=0)s.pop();s.push(p)}s.pop();return s};return[...h(a),...h(a.reverse())]};
  const c=mk(W*k,H*k),x=c.getContext('2d'),far=4000,full=hull(all),low=hull(all.filter(a=>a[1]<lo+tall*(pose==='stand'?.04:.3)));
  for(const[h,blur,a]of[[full,pad*.9,pose==='stand'?.16:.34],[low,pad*.45,.32],[low,pad*.14,.36]]){x.shadowColor=`rgba(0,0,0,${a})`;x.shadowBlur=blur*k;x.shadowOffsetX=far;x.fillStyle='#000';x.beginPath();for(const p of h)x.lineTo((p[0]-mm[0][0]+pad)*k-far,(p[1]-mm[2][0]+pad)*k);x.fill()}
  const t=new T.CanvasTexture(c),m=new T.Mesh(new T.PlaneGeometry(W,H),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false})),U=new T.Group();m.rotation.x=-Q;m.position.set((mm[0][0]+mm[0][1])/2,lo-.05,(mm[2][0]+mm[2][1])/2);U.name='floor';U.quaternion.copy(b).invert();U.add(m);rootG.add(U);
  floor={mesh:m,lo,box:mm.map(a=>2*Math.max(-a[0],a[1]))};
}
/* ---------- 화면 ---------- */
const spin=(a,d)=>new T.Quaternion().setFromAxisAngle(new T.Vector3(...a),d*Math.PI/180),flatQ=()=>spin([0,0,1],-90);
/* 사진처럼 팁이 왼쪽, 접착부가 오른쪽으로 눕는다 */
const ANG={photo:()=>spin([0,0,1],4).multiply(spin([1,0,0],14)).multiply(spin([0,1,0],18)).multiply(flatQ()),front:flatQ,back:()=>spin([1,0,0],180).multiply(flatQ()),side:()=>spin([1,0,0],90).multiply(flatQ()),stand:()=>spin([1,0,0],8).multiply(spin([0,1,0],-14)),tip:()=>spin([1,0,0],16).multiply(spin([0,1,0],62)).multiply(flatQ())};
function render(r,w,h,pr,obj,quat,size,z){
  r.setPixelRatio(pr);r.setSize(w,h,false);r.setClearColor(0,0);r.clear();scene.clear();scene.add(obj);obj.quaternion.copy(quat);cam.aspect=w/h;cam.position.z=size*1.06/z/(Math.tan(cam.fov/2*Math.PI/180)*Math.min(1,cam.aspect))+size*.1;cam.near=cam.position.z*.05;cam.far=cam.position.z*5;
  if(obj===rootG&&pose&&floor){
    const rot=quat.clone().multiply(base(pose).invert()),l=eye3d.lean(T,rot,lk),half=Math.tan(cam.fov/2*Math.PI/180),up=new T.Vector3(0,1,0).applyQuaternion(rot);cam.position.z=eye3d.fit(T,floor.box,rot,l,half,cam.aspect,1.25,1.3,0)/z;
    cam.near=cam.position.z*.05;cam.far=cam.position.z*5;floor.mesh.visible=$('shadow').checked;floor.mesh.material.opacity=clamp((up.z*cam.position.z-floor.lo)/(-floor.lo*.8),0,1);eye3d.apply(cam,l);
  }else cam.updateProjectionMatrix();
  r.render(scene,cam);
}
function draw(){
  if(!D||!dlg.open)return;if(mode==='2d')return drawFlat();
  if(goal){q.slerp(goal,.2);if(q.angleTo(goal)<.004){q.copy(goal);goal=null}}
  const to=pose&&level?1:0;lk+=(to-lk)*.2;if(Math.abs(to-lk)<.01)lk=to;eyeText();
  render(ren,$('stage').clientWidth,$('stage').clientHeight,Math.min(2,devicePixelRatio||1),rootG,q,D.size,zoom*($('stage').clientWidth<640?.76:1));if(goal||lk!==to)redraw();
}
let queued=false;const redraw=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;draw()})}};
/* 팁 샘플 그림: 지금 고른 색으로 보여 준다 */
function thumbs(){
  const w=120,h=84;for(const k in CAPS){const g=new T.Group(),i=new T.Group(),R=12.5;i.position.y=CAPS[k].len/2;i.add(...CAPS[k].make(R,look()));const e=lathe([[R,8],[R,.02],...arc(R-3,0,3,0,-Q*.82,8),[R*.62,-4]],{color:'#ffffff'});e.position.y=2.4;i.add(e);g.add(i);render(ren,w,h,2,g,spin([1,0,0],14).multiply(spin([0,1,0],14)).multiply(flatQ()),24,1);
    const c=dlg.querySelector(`[data-cap=${k}] canvas`),x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);x.drawImage(ren.domElement,0,0,c.width,c.height);g.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
}
/* 기준 확인 화면 */
let F={k:1,x:0,y:0},drag2=false;
function drawFlat(){
  const c=$('flat'),x=c.getContext('2d'),r=Math.min(2,devicePixelRatio||1),w=$('stage').clientWidth,h=$('stage').clientHeight;c.width=w*r;c.height=h*r;x.setTransform(r,0,0,r,0,0);
  F.k=Math.min((w-60)/D.W,(h-120)/D.L);F.x=(w-D.W*F.k)/2;F.y=70;x.imageSmoothingQuality='high';x.drawImage(art,F.x,F.y,D.W*F.k,D.L*F.k);x.strokeStyle='#8a8a8a';x.strokeRect(F.x,F.y,D.W*F.k,D.L*F.k);
  x.font='700 15px "Noto Sans KR","Malgun Gothic",sans-serif';x.textAlign='center';x.textBaseline='middle';
  if($('center').checked)for(const[t,v,col]of[['앞면 중앙',(D.back+.5)%1,'#0c0c0c'],['뒷면 중앙',D.back,'#0060d0']]){const X=F.x+v*D.W*F.k;x.strokeStyle=x.fillStyle=col;x.lineWidth=2.5;x.beginPath();x.moveTo(X,F.y-14);x.lineTo(X,F.y+D.L*F.k+8);x.stroke();x.fillRect(X-44,F.y-42,88,28);x.fillStyle='#fff';x.fillText(t,X,F.y-27)}
  x.fillStyle='#5c5c5c';x.fillText('팁 쪽',w/2,F.y+D.L*F.k+24);x.fillText('접착부 쪽',w/2,16);
}
const lineName=c=>{const[r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m;if(d<30)return M<90?'검은색 선':M>200?'밝은 회색 선':'회색 선';const h=M===r?((g-b)/d+6)%6*60:M===g?((b-r)/d+2)*60:((r-g)/d+4)*60;return(h<18||h>=335?'빨간색':h<45?'주황색':h<70?'노란색':h<165?'초록색':h<200?'하늘색':h<260?'파란색':h<290?'보라색':'분홍색')+' 선'};
function sync(){
  boxKit.foilChips($('foil'),[D?.foil],()=>work(async()=>{await repaint();say('은박 표시를 바꿨어요.')}));if(busy)for(const b of $('foil').querySelectorAll('button'))b.disabled=true;
  for(const b of dlg.querySelectorAll('[data-cap]'))b.setAttribute('aria-pressed',b.dataset.cap===cap);for(const b of dlg.querySelectorAll('[data-fin]'))b.setAttribute('aria-pressed',b.dataset.fin===finish);
  $('customBox').hidden=finish!=='custom';$('t3').setAttribute('aria-pressed',mode==='3d');$('t2').setAttribute('aria-pressed',mode==='2d');$('empty').hidden=!!D;$('view').hidden=$('eye').hidden=$('nudge').hidden=!D||mode!=='3d';$('flat').hidden=!D||mode==='3d';for(const e of dlg.querySelectorAll('[data-need]'))e.disabled=!D||busy;for(const i of['openBtn','open2','demo','close'])$(i).disabled=busy;for(const b of dlg.querySelectorAll('[data-go]'))b.disabled=busy;$('p3').hidden=mode!=='3d';$('p2').hidden=mode==='3d';
  $('stage').style.background={none:'',white:'#fff',gray:'#ececec'}[$('bg').value];$('view').style.filter=$('shadow').checked&&!pose?'drop-shadow(0 14px 14px #0004)':'none';
  const gl=$('lines');gl.hidden=!D;if(D)$('chips').replaceChildren(...D.colors.map((c,i)=>{const l=document.createElement('label'),e=document.createElement('input'),b=document.createElement('i'),s=document.createElement('span');l.className='opt';e.type='checkbox';e.id='tu-line'+i;e.checked=D.off.has(c);e.disabled=busy||!$('guide').checked;b.style.background=c;s.textContent=lineName(c);e.addEventListener('change',()=>{e.checked?D.off.add(c):D.off.delete(c);work(async()=>{await repaint();say('숨길 선을 바꿨어요.')})});l.append(e,b,s);return l}));
  if(D){$('side').value=D.side;$('info').textContent=`${D.name}: 지름 ${(D.W/Math.PI).toFixed(1)} mm, 둘레 ${D.W.toFixed(1)} mm, 길이 ${D.L.toFixed(0)} mm${D.over?`, 겹침 ${D.over.toFixed(1)} mm`:''}`}else $('info').textContent='';
  $('page').hidden=pages.length<2;
}
let pages=[];
const again=(f)=>{if(!D)return;if(f)flatten();build();sync();redraw()};

/* ---------- 열기 ---------- */
async function use(pg,rot,name){
  const d=await read(pg,rot),b=pick(d);if(!b)throw{say:'튜브 몸통 테두리를 찾지 못했어요. 재단선이 있는 튜브 시안 PDF를 넣어 주세요.'};
  const k=Math.min(600/25.4,6000/Math.max(d.w,d.h)),colors=[...b.guides.keys()],off=new Set(colors),foil=await boxKit.foilOf(pg,rot),src=await paint(pg,k*25.4/72,$('guide').checked?off:null,rot,foil),m=b.k;
  D={name,src,foil,k,pg,rot,colors,off,r:b.r,side:m?.side??'top',bar:m?.q??null,gap:m?.gap??0,back:0};
  if(m){const c={top:(m.q.x0+m.q.x1)/2-b.r.x0,left:b.r.y1-(m.q.y0+m.q.y1)/2,right:(m.q.y0+m.q.y1)/2-b.r.y0,bottom:b.r.x1-(m.q.x0+m.q.x1)/2}[m.side],w=m.side==='top'||m.side==='bottom'?b.r.x1-b.r.x0:b.r.y1-b.r.y0;D.back=c/w;
    /* 적힌 지름으로 구한 둘레가 시안 폭보다 1~8mm 짧으면 그만큼 겹쳐 붙이는 튜브다. 왼쪽 융착선이 있으면 거기서부터 감는다 */
    const cir=Math.PI*b.dia,over=w-cir;if(b.dia&&over>.8&&over<9){const vert=m.side==='top'||m.side==='bottom',base=vert?b.r.x0:b.r.y0,ls=[...b.guides.values()].flat().filter(g=>g.i===(vert?0:1)).map(g=>{const v=g.v-base;return m.side==='bottom'||m.side==='left'?w-v:v}).filter(v=>v>.4&&v<over+.4).sort((a,b)=>a-b),x=ls.length?Math.min(ls[0],over):over/2;D.wrap={side:m.side,x,w:cir};D.back=(((c-x)/cir)%1+1)%1;D.over=over}}
  flatten();build();mode=m?'3d':'2d';say(m?'검은 바를 뒷면 중앙으로 잡았어요. 팁 모양과 색을 골라 보세요.':'검은 바를 찾지 못했어요. 파란 선을 뒷면 중앙으로 끌어 준 뒤 "3D 보기"를 누르세요.',!m);
}
/* 여러 쪽이면 튜브가 있는 첫 쪽을 열고, 나머지는 목록에서 고른다 */
async function repaint(){D.src=await paint(D.pg,D.k*25.4/72,$('guide').checked?D.off:null,D.rot,D.foil);flatten();build()}
async function work(f){
  if(busy)return;busy=true;say('시안을 읽는 중…');sync();
  try{await f()}catch(e){console.error(e);say(e.say||(e.name==='PasswordException'?'열기 암호가 걸려 있어 열 수 없어요.':'읽을 수 없는 파일이에요. 튜브 시안 PDF를 넣어 주세요.'),true)}
  busy=false;sync();redraw();
}
async function load(data,name){
  const doc=await app.load(data),list=[];for(let i=1;i<=Math.min(doc.numPages,12);i++){const pg=await doc.getPage(i);list.push({pg,rot:pg.rotate,name:doc.numPages>1?`${name} ${i}`:name})}
  let err=null;for(let i=0;i<list.length;i++)try{await use(list[i].pg,list[i].rot,list[i].name);pages=list;$('page').replaceChildren(...list.map((p,n)=>new Option(`${n+1}쪽 시안`,n,false,n===i)));setPose(null);q.copy(ANG.photo());goal=null;zoom=1;return}catch(e){err=e}
  throw err;
}
const open=f=>{if(f)return work(async()=>{if(!/\.pdf$/i.test(f.name))throw{say:'튜브는 PDF 시안만 열 수 있어요. 재단선과 검은 바를 PDF에서 읽기 때문입니다.'};await load(new Uint8Array(await f.arrayBuffer()),f.name.replace(/\.pdf$/i,''))})};
/* 가상의 제품으로 만든 예시 */
const demo=()=>work(async()=>{
  const{PDFDocument,rgb,StandardFonts,degrees}=PDFLib,doc=await PDFDocument.create(),M=72/25.4,W=94.2,H=120,x=25,y=25,ph=170,p=doc.addPage([145*M,ph*M]),B=await doc.embedFont(StandardFonts.HelveticaBold),R=await doc.embedFont(StandardFonts.Helvetica),rect=(a,b,w,h,color)=>p.drawRectangle({x:a*M,y:(ph-b-h)*M,width:w*M,height:h*M,color}),text=(t,a,b,s,font,color)=>p.drawText(t,{x:a*M,y:(ph-b)*M,size:s,font,color,rotate:degrees(90)}),teal=rgb(.05,.42,.5),dk=rgb(.15,.15,.17);
  rect(x,y+3,W,22,teal);rect(x,y+27,W,1.6,rgb(1,.62,.2));text('SAMPLE',x+25,y+H-14,40,B,teal);text('Moisture cream 50 g',x+33,y+H-14,15,R,dk);text('This is a made-up product.',x+68,y+H-14,10,R,dk);text('Apply a small amount to clean skin.',x+74,y+H-14,10,R,dk);
  rect(x+W*.75-1,y+3,2,8,rgb(.1,.1,.1));p.drawText('Tube Diameter : 30 mm',{x:25*M,y:(ph-15)*M,size:11,font:R,color:dk});p.drawRectangle({x:x*M,y:(ph-y-H)*M,width:W*M,height:H*M,borderColor:rgb(.9,0,.07),borderWidth:1});
  await load(await doc.save(),'예시 튜브');
});
async function save(how){
  if(!D||busy)return;mode='3d';busy=true;say('만드는 중…');sync();const w=1500,h=Math.round(w*$('stage').clientHeight/$('stage').clientWidth);
  try{
    render(ren,w,h,2,rootG,q,D.size,zoom);const c=mk(w*2,h*2),x=c.getContext('2d',{willReadFrequently:true});if($('shadow').checked&&!pose){x.shadowColor='rgba(0,0,0,.27)';x.shadowBlur=70;x.shadowOffsetY=36}x.drawImage(ren.domElement,0,0);
    const d=x.getImageData(0,0,c.width,c.height).data;let a=c.width,b=c.height,e=0,f=0;for(let j=0;j<c.height;j+=2)for(let i=0;i<c.width;i+=2)if(d[(j*c.width+i)*4+3]>6){a=Math.min(a,i);e=Math.max(e,i);b=Math.min(b,j);f=Math.max(f,j)}
    const m=50,o=mk(Math.min(c.width,e+m)-Math.max(0,a-m),Math.min(c.height,f+m)-Math.max(0,b-m)),y=o.getContext('2d'),bg=$('bg').value;if(bg!=='none'){y.fillStyle=bg==='white'?'#fff':'#ececec';y.fillRect(0,0,o.width,o.height)}y.drawImage(c,-Math.max(0,a-m),-Math.max(0,b-m));
    const blob=await new Promise(r=>o.toBlob(r,'image/png')),fn=`${D.name.replace(/[\\/:*?"<>|]/g,'_')}_3D.png`;if(!blob)throw Error('이미지를 만들지 못했어요.');busy=false;
    if(how==='png'){say('저장 확인을 기다리는 중…');say(await app.deliver(fn,blob))}
    else say(await app.open([new File([blob],fn)])?'PDF 맨 뒤에 새 페이지로 추가했어요. 닫으면 볼 수 있습니다.':'PDF에 추가하지 못했어요.');
  }catch(e){console.error(e);say(app.why(e),e.code!=='declined')}
  busy=false;sync();redraw();
}

/* ---------- 조작 ---------- */
const on=(i,f,e='click')=>$(i).addEventListener(e,f);
$('caps').innerHTML=Object.entries(CAPS).map(([k,c])=>`<button data-cap="${k}"><canvas width="240" height="168"></canvas><span>${c.name}</span></button>`).join('');
$('fins').innerHTML=Object.entries(FIN).map(([k,c])=>`<button data-fin="${k}"><i style="background:${c.sw||c.color||'conic-gradient(#e4002b,#ffc400,#00a862,#0067d8,#8a2be2,#e4002b)'}"></i>${c.name}</button>`).join('');
for(const b of dlg.querySelectorAll('[data-cap]'))b.addEventListener('click',()=>{cap=b.dataset.cap;again()});
for(const b of dlg.querySelectorAll('[data-fin]'))b.addEventListener('click',()=>{finish=b.dataset.fin;thumbs();again()});
on('capColor',()=>{custom=$('capColor').value;thumbs();again()},'input');on('capMetal',()=>{thumbs();again()},'change');
for(const i of['crimp','base'])on(i,()=>again(),'input');on('surf',()=>again(),'change');for(const i of['hideBar','blank'])on(i,()=>again(true),'change');for(const i of['bg','shadow'])on(i,()=>{sync();redraw()},'change');
on('guide',()=>work(async()=>{await repaint();say($('guide').checked?'안내선을 숨겼어요.':'안내선을 표시했어요.')}),'change');on('center',()=>redraw(),'change');
on('side',()=>{D.side=$('side').value;D.gap=0;again(true)},'change');on('t3',()=>{mode='3d';sync();redraw()});on('t2',()=>{mode='2d';sync();redraw()});on('png',()=>save('png'));on('pdf',()=>save('pdf'));on('open2',()=>$('file').click());on('demo',demo);on('page',()=>{const p=pages[+$('page').value];work(async()=>{try{await use(p.pg,p.rot,p.name)}catch(e){$('page').value=String(Math.max(0,pages.findIndex(x=>x.pg===D?.pg)));throw e}})},'change');
on('openBtn',()=>$('file').click());on('file',e=>{const f=e.target.files[0];e.target.value='';open(f)},'change');
dlg.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();document.getElementById('board').classList.remove('over');open(e.dataTransfer.files[0])});
for(const b of dlg.querySelectorAll('[data-ang]'))b.addEventListener('click',()=>{setPose(null);goal=ANG[b.dataset.ang]();zoom=b.dataset.ang==='stand'?.84:1;redraw()});
const V=$('view'),pos=e=>{const r=$('stage').getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};let drag=null;
V.addEventListener('pointerdown',e=>{drag=pos(e);goal=null;V.setPointerCapture(e.pointerId)});V.addEventListener('pointermove',e=>{if(!drag)return;level=false;const p=pos(e);q.premultiply(spin([0,1,0],(p[0]-drag[0])*.45)).premultiply(spin([1,0,0],(p[1]-drag[1])*.45)).normalize();drag=p;redraw()});
for(const n of['pointerup','pointercancel'])V.addEventListener(n,()=>{drag=null});V.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.4,8);redraw()},{passive:false});
const fl=$('flat'),setBack=e=>{D.back=clamp((pos(e)[0]-F.x)/F.k/D.W,0,.9999);build();redraw()};fl.addEventListener('pointerdown',e=>{if(!$('center').checked||busy)return;drag2=true;fl.setPointerCapture(e.pointerId);setBack(e)});fl.addEventListener('pointermove',e=>{if(drag2)setBack(e)});for(const n of['pointerup','pointercancel'])fl.addEventListener(n,()=>{drag2=false});
const AX={u:[-1,0,0],d:[1,0,0],l:[0,-1,0],r:[0,1,0],cc:[0,0,1],cw:[0,0,-1]},nudge=(k,d)=>{level=false;goal=spin(AX[k],d).multiply(goal??q.clone()).normalize();redraw()};
for(const b of dlg.querySelectorAll('[data-pose]'))b.addEventListener('click',()=>{const p=b.dataset.pose;setPose(p);zoom=1;setEye(p==='stand'?14:75,false,p==='stand'?-14:14)});
for(const b of dlg.querySelectorAll('[data-eye]')){const s=+b.dataset.eye;eye3d.hold(b,()=>setEye(eyeNow()+s*$('step').value),d=>setEye(eyeNow()+s*d*24,true))}
for(const b of dlg.querySelectorAll('[data-nudge]'))b.addEventListener('click',()=>nudge(b.dataset.nudge,+$('step').value));
dlg.addEventListener('keydown',e=>{const k={ArrowUp:'u',ArrowDown:'d',ArrowLeft:'l',ArrowRight:'r'}[e.key];if(!k||!D||mode!=='3d'||e.target.matches('input,select'))return;e.preventDefault();nudge(k,e.shiftKey?1:+$('step').value)});
addEventListener('resize',()=>{if(dlg.open)redraw()});
const clear=()=>{lift();if(rootG){rootG.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});rootG=null}pose=null;level=false;lk=0;floor=null;for(const b of dlg.querySelectorAll('[data-pose]'))b.setAttribute('aria-pressed',false);D=null;art=null;pages=[];mode='3d';say('')},shut=()=>{if(busy)return;clear();dlg.close();view3d.box.clear();view3d.rrp.clear()};
on('close',shut);dlg.addEventListener('cancel',e=>{if(e.target!==dlg)return;e.preventDefault();shut()});
const enter=async()=>{
  dlg.showModal();sync();if(D)return redraw();
  if(!ren){
    busy=true;say('3D 화면을 준비하는 중…');sync();
    try{await app.script('three.min.js');T=window.THREE;ren=new T.WebGLRenderer({canvas:V,antialias:true,alpha:true,preserveDrawingBuffer:true});ren.outputEncoding=T.sRGBEncoding;cam=new T.PerspectiveCamera(16,1,1,20000);scene=new T.Scene();q=new T.Quaternion();thumbs();say('')}
    catch(e){console.error(e);ren=null;busy=false;sync();$('openBtn').disabled=$('open2').disabled=$('demo').disabled=true;return say('이 브라우저에서는 3D를 표시할 수 없어요. 크롬이나 엣지 최신 버전에서 열어 주세요.',true)}
    busy=false;sync();
  }
  const p=app.picked()[0];if(!p)return;
  work(async()=>{if(p.s.im)throw{say:'선택한 페이지는 이미지라서 재단선을 읽을 수 없어요. 튜브 시안 PDF를 열어 주세요.'};const pg=await p.s.doc.getPage(p.i+1);await use(pg,(pg.rotate+p.rot)%360,p.s.name);setPose(null);q.copy(ANG.photo());goal=null;zoom=1});
};
(window.view3d??={}).tube={enter,leave:()=>dlg.close(),busy:()=>busy,clear};
}
