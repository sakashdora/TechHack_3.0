// Prize podium: three anodised metal blocks with light channels. With CHIPS defined, only the processors that float above them.
#define NL 3
const vec3 SUN=normalize(vec3(-.7,.65,.5)); const vec3 SUNC=vec3(2.3,2.1,2.6); const float SUNR=.09;
const vec3 RIM=normalize(vec3(.85,.4,.05)); const vec3 RIMC=vec3(.8,.7,2.4);
const float LAMPR=.12;
const vec3 B0=vec3(0.,1.3,2.02), B1=vec3(-2.32,.99,1.56), B2=vec3(2.32,.99,1.30); // x, half width, height
vec3 blk(int i){ return i==0?B0:(i==1?B1:B2); }
vec3 tone(int i){ return i==0?vec3(1.,.36,.07):(i==1?vec3(1.,.66,.20):vec3(.48,.40,1.)); }
float csize(int i){ return i==0?.80:(i==1?.61:.55); }
vec3 cpos(int i){ vec3 b=blk(i); return vec3(b.x,b.z+(i==0?1.45:1.22),.35); }
#ifdef CHIPS
vec3 lampPos(int i){ return cpos(i)+vec3(0,.42,.45)*csize(i); }
vec3 lampCol(int i){ return tone(i)*.10; }
#else
vec3 lampPos(int i){ vec3 b=blk(i); return vec3(b.x,b.z+.32,.35); }
vec3 lampCol(int i){ return tone(i)*.55; }
#endif
vec3 sky(vec3 d){ vec3 c=d.y>0.?mix(vec3(.16,.13,.42),vec3(.10,.09,.34),d.y):vec3(.10,.08,.26);
  c+=vec3(1.5,1.45,1.9)*smoothstep(.16,.0,abs(d.x+.55-.25*d.y))*smoothstep(-.1,.3,d.y); c+=vec3(.7,.5,1.6)*smoothstep(.12,.0,abs(d.x-.7))*smoothstep(-.2,.2,d.y); return c; }
float sg(vec2 p,vec2 a,vec2 b){ vec2 pa=p-a,ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
vec3 chipSpace(vec3 p,int i){ vec3 q=(p-cpos(i))/csize(i); float c=cos(.62),s=sin(.62); q.yz=mat2(c,-s,s,c)*q.yz; q.xz=mat2(.7071,-.7071,.7071,.7071)*q.xz; return q; }
vec2 chip(vec3 q){
  vec2 r=vec2(bx3(q,vec3(.97,.035,.97))-.015,1.);
  float s=bx3(q-vec3(0,.085,0),vec3(.60,.05,.60))-.022; float win=max(bx2(q.xz,vec2(.36))-.03,.085-q.y); s=max(s,-win); if(s<r.x) r=vec2(s,2.);
  s=bx3(q-vec3(0,.075,0),vec3(.355,.012,.355))-.004; if(s<r.x) r=vec2(s,3.);
  // leads on all four sides
  vec2 a=abs(q.xz); vec2 e=a.x>a.y?vec2(a.x,q.z):vec2(a.y,q.x); float id=clamp(floor(e.y/.13+.5),-6.,6.); float ly=e.y-id*.13;
  s=min(bx3(vec3(e.x-1.05,q.y-.005,ly),vec3(.09,.012,.030)),min(bx3(vec3(e.x-1.135,q.y+.055,ly),vec3(.012,.07,.030)),bx3(vec3(e.x-1.18,q.y+.115,ly),vec3(.055,.012,.030))))-.006; if(s*.85<r.x) r=vec2(s*.85,10.);
  // capacitors
  vec3 c=vec3(a.x,q.y-.07,a.y); if(c.x<c.z) c=c.zyx; float k=clamp(floor(c.z/.14+.5),0.,3.); vec3 cc=vec3(c.x-.78,c.y,c.z-k*.14-.0); s=bx3(cc,vec3(.045,.022,.024))-.006; if(s<r.x) r=vec2(s,abs(cc.x)>.028?10.:4.);
  return r; }
vec2 block(vec3 p,vec3 b,int i){
  vec3 q=p-vec3(b.x,b.z*.5,.15); vec3 h=vec3(b.y,b.z*.5+.1,1.35); float d=bx3(q+vec3(0,.1,0),h-.09)-.09; 
  float w=b.y,y=p.y,x=abs(p.x-b.x); float top=b.z;
  // seam under the cap
  d=max(d,-(max(abs(y-(top-.17))-.012,-(bx3(q+vec3(0,.1,0),h-.09)-.09+.035))));
  // light channel: up the sides, a 45 degree jog, then over the top edge to the ring
  float xa=w-.13,xb=w-.29,ya=top-.52; float l=min(sg(vec2(x,y),vec2(xa,-.3),vec2(xa,ya)),min(sg(vec2(x,y),vec2(xa,ya),vec2(xb,ya+.16)),sg(vec2(x,y),vec2(xb,ya+.16),vec2(xb,top+.3))));
  float fz=p.z-1.5; float ch=max(l-.021,-(fz+.03)); d=max(d,-ch); vec2 r=vec2(d*.9,0.);
  float em=max(l-.017,max(abs(fz+.026)-.008,y-top+.03)); if(em<r.x) r=vec2(em,21.+float(i));
  // node where the channel bends
  float nd=max(length(vec2(x-xa,y-.42))-.05,abs(fz+.002)-.012); if(nd<r.x) r=vec2(nd,10.);
  // emitter on top
  vec3 t=p-vec3(b.x,top,.35); float R=length(t.xz); float disc=max(R-.62*min(1.,w),abs(t.y-.03)-.035)-.012; if(disc<r.x) r=vec2(disc,6.);
  float ring=max(abs(R-.47*min(1.,w))-.035,abs(t.y-.085)-.012); ring=min(ring,max(R-.16,abs(t.y-.085)-.012)); if(ring<r.x) r=vec2(ring,21.+float(i));
  return r; }
vec2 map(vec3 p){ vec2 r=vec2(1e3,0);
  for(int i=0;i<3;i++){
#ifdef CHIPS
    float S=csize(i); vec3 q=chipSpace(p,i); float b=length(q)-1.75; if(b>.2){ if(b*S<r.x) r=vec2(b*S,-1.); } else { vec2 c=chip(q); c.x*=S*.9; if(c.y>2.5&&c.y<3.5) c.y=31.+float(i); if(c.x<r.x) r=c; }
#else
    vec2 c=block(p,blk(i),i); if(c.x<r.x) r=c;
#endif
  } return r; }
Mat material(float id,vec3 p,vec3 n){ Mat m; m.rough=.34; m.metal=1.; m.emit=vec3(0); m.bump=0.; m.thin=0.; m.alb=vec3(.13,.105,.33);
  if(id>30.5){ int i=int(id-30.5); vec3 q=chipSpace(p,i); vec2 g=q.xz/.18; vec2 f=abs(fract(g)-.5); float line=smoothstep(.40,.46,max(f.x,f.y)); float cell=h31(vec3(floor(g)+20.,float(i)*3.));
    float core=smoothstep(.20,.17,max(abs(q.x),abs(q.z))); m.emit=tone(i)*mix(mix(.35,1.1,cell),1.9,core)*(1.-.85*line); return m; }
  if(id>20.5){ m.emit=tone(int(id-20.5))*1.7; return m; }
  if(id>9.5){ m.alb=vec3(1.,.70,.30); m.rough=.24; return m; }
  if(id<.5){ float br=ns(vec3(p.x*3.,p.y*260.,p.z*3.)); m.alb*=.90+.2*br; m.rough=.36+.10*br; return m; }
  if(id>5.5){ m.alb=vec3(.10,.09,.2); m.rough=.3; return m; }
  if(id>3.5){ m.alb=vec3(.55,.42,.30); m.metal=0.; m.rough=.5; return m; }
  if(id>1.5){ m.alb=vec3(.62,.60,.78); m.rough=.27; return m; }
  int ci=p.x<-1.2?1:(p.x>1.2?2:0); vec3 q=chipSpace(p,ci); vec2 a=abs(q.xz); vec2 e=a.x>a.y?vec2(a.x,q.z):vec2(a.y,q.x); float tr=step(abs(fract(e.y/.065)-.5),.17)*step(.63,e.x)*step(e.x,.95)*step(.02,q.y);
  m.metal=tr; m.alb=mix(vec3(.05,.035,.17),vec3(1.,.68,.28),tr); m.rough=mix(.38,.3,tr); return m; }
const float CY=5.6, CD=27., FZ=1.5; const float NEARZ=22.5; const float FAR=34.;
