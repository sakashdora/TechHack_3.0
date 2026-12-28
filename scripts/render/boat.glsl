#define NL 1
const vec3 SUN=normalize(vec3(.80,.55,.42)); const vec3 SUNC=vec3(3.1,2.85,2.6); const float SUNR=.05;
const vec3 RIM=normalize(vec3(-.8,.4,-.3)); const vec3 RIMC=vec3(.7,.8,2.2);
const float LAMPR=.03;
vec3 lampPos(int i){ return vec3(.70,.52,.36); }
vec3 lampCol(int i){ return vec3(3.4,1.35,.35)*.6; }
vec3 sky(vec3 d){ return d.y>0.? mix(vec3(.24,.22,.56),vec3(.12,.12,.42),d.y)*.7 : vec3(.10,.09,.3); }
const float YAW=.42;
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float sheer(float u){ float a=abs(u); return .27+.09*a*a+(u>0.?.42:.34)*pow(a,4.5); }
float keel(float u){ return -.16+.62*pow(abs(u),6.); }
float beam(float u){ return .37*pow(max(1.-pow(abs(u),2.5),0.),.62)+.012; }
vec3 boatSpace(vec3 p){ p.xz=rot(-YAW)*p.xz; return p; }
vec3 sailSpace(vec3 p){ vec3 q=p-vec3(.03,0,0); q.xz=rot(YAW*.55)*q.xz; return q; }
float sv(float y){ return (y-.56)/1.02; }
vec2 map(vec3 w){
  vec3 p=boatSpace(w); float u=clamp(p.x/1.27,-1.,1.); float az=abs(p.z);
  float sh=sheer(u),ke=keel(u),b=beam(u); float v=clamp((p.y-ke)/(sh-ke),0.,1.);
  float hw=b*(.30+.70*pow(v,.62)); float k=v*7.; float lap=.013*(1.-fract(k))*smoothstep(1.,.9,abs(u));
  vec2 r=vec2(1e3,0);
  float outer=(az-hw-lap)*.62; float ends=abs(p.x)-1.27;
  float hull=max(max(outer,(p.y-sh)*.75),max((ke-p.y)*.5,ends));
  float inner=max(az-hw+.03,(sh-.075)-p.y); hull=max(hull,-inner*.6);
  r=vec2(hull*.8,0.);
  // deck beams and planks sit inside
  // gunwale, second rail, studs
  float hwT=b; vec2 e=vec2(az-hwT-.004,p.y-sh); float rail=max(length(max(abs(e)-vec2(.02,.013),0.))-.008,ends)*.6; if(rail<r.x) r=vec2(rail,1.);
  float v2=.80; float y2=mix(ke,sh,v2); float hw2=b*(.30+.70*pow(v2,.62)); vec2 e2=vec2(az-hw2-.012,p.y-y2); float r2=max(length(max(abs(e2)-vec2(.008,.012),0.))-.005,ends+.05)*.6; if(r2<r.x) r=vec2(r2,1.);
  { float sx=(fract(p.x/.115)-.5)*.115; float y3=mix(ke,sh,.90); float hw3=b*(.30+.70*pow(.90,.62)); float s=(length(vec3(sx,p.y-y3,az-hw3-.012))-.017)*.7; s=max(s,abs(p.x)-1.12); if(s<r.x) r=vec2(s,2.); }
  // stem and stern posts, curling inwards
  { float c=1e3; vec3 a=vec3(1.225,.30,0); vec3 e=vec3(-1.225,.28,0);
    for(int i=1;i<=7;i++){ float t=float(i)/7.; vec3 n=vec3(1.225+.10*sin(t*2.75)-.05*t*t,.30+.68*t-.03*t*t,0); c=min(c,cap(p,a,n,mix(.036,.024,t))); a=n;
      n=vec3(-1.225-.10*sin(t*2.75)+.05*t*t,.28+.57*t,0); c=min(c,cap(p,e,n,mix(.036,.024,t))); e=n; }
    if(c*.9<r.x) r=vec2(c*.9,.5);
    float g=min(length(p-vec3(1.21,.985,0))-.040,length(p-vec3(-1.215,.88,0))-.036); if(g<r.x) r=vec2(g,2.); }
  // bamboo-ribbed thatch canopy aft
  { vec3 q=p-vec3(-.68,.30,0); float L=length(vec2(q.z*.95,q.y*.88)); float th=.012+.004*sin(atan(q.y,q.z)*70.); float c=max(abs(L-.27)-th,max(abs(q.x)-.33-.05*q.y,-q.y))*.7; if(c<r.x) r=vec2(c,3.);
    float rx=(fract(q.x/.16+.5)-.5)*.16; float rb=max(length(vec2(L-.288,rx))-.012,max(abs(q.x)-.36,-q.y))*.7; if(rb<r.x) r=vec2(rb,4.); }
  // mast, yards, rigging
  { float m=cap(p,vec3(-.02,.1,-.02),vec3(-.02,1.80,-.02),.021); vec3 s=sailSpace(p); 
    m=min(m,cap(s,vec3(-.57,1.585,-.0),vec3(.57,1.585,-.0),.018)); m=min(m,cap(s,vec3(-.60,.555,-.0),vec3(.60,.555,-.0),.017)); if(m*.9<r.x) r=vec2(m*.9,4.);
    vec3 mh=vec3(-.02,1.74,-.02); float a=.0042; float c=min(cap(p,mh,vec3(1.27,.74,0),a),cap(p,mh,vec3(-1.27,.62,0),a)); c=min(c,min(cap(p,mh,vec3(-.2,.29,.35),a),cap(p,mh,vec3(.22,.29,.35),a))); c=min(c,min(cap(p,mh,vec3(-.2,.29,-.35),a),cap(p,mh,vec3(.22,.29,-.35),a)));
    c=min(c,cap(s,vec3(.6,.555,0),vec3(.7,.33,.2),a)); c=min(c,cap(s,vec3(-.6,.555,0),vec3(-.55,.30,.1),a)); if(c<r.x) r=vec2(c,5.); 
    // sail
    float t=sv(s.y); float tc=clamp(t,0.,1.); float hwS=mix(.565,.535,tc)-.035*sin(PI*tc); float xs=clamp(s.x/hwS,-1.,1.);
    float bel=.34*pow(max(1.-xs*xs,0.),.75)*pow(sin(PI*clamp(tc*.93+.035,0.,1.)),.7); bel+=.006*sin(xs*26.+tc*3.)*(1.-.6*sin(PI*tc))+.008*sin(xs*9.+tc*7.);
    float sl=max((abs(s.z-bel-.02)-.004)*.5,max(abs(s.x)-hwS,abs(t-.5)-.49)*.8); if(sl<r.x) r=vec2(sl,6.);
    // pennant
    vec3 f=s-vec3(-.02,1.76,0); float fu=clamp(f.x/.46,0.,1.); float fz=.05*sin(fu*8.)*fu; float fd=max(abs(f.z-fz)-.004,max(abs(f.y+.02*sin(fu*6.))-.062*(1.-fu*.85),max(-f.x,f.x-.46)))*.6; if(fd<r.x) r=vec2(fd,7.); }
  // deck cargo: clay pots
  { vec3 q=p-vec3(.38,.30,.12); float c=length(q*vec3(1,1.1,1))-.075; c=min(c,length((p-vec3(.52,.31,.06))*vec3(1,1.1,1))-.06); c=min(c,max(length(q.xz)-.035,abs(q.y-.08)-.02)); if(c*.85<r.x) r=vec2(c*.85,8.); 
    vec3 l=p-vec3(.74,.40,.10); }
  r.x=max(r.x,-w.y-.03);
  return r; }
Mat material(float id,vec3 w,vec3 n){
  Mat m; m.rough=.6; m.metal=0.; m.emit=vec3(0); m.bump=.25; m.thin=0.; vec3 p=boatSpace(w);
  float u=clamp(p.x/1.27,-1.,1.);
  if(id<.75){ float v=(p.y-keel(u))/(sheer(u)-keel(u)); float k=floor(v*7.); float seam=smoothstep(.0,.1,fract(v*7.));
    float g=fbm(vec3(p.x*3.5+k*13.,p.y*38.,p.z*38.)); vec3 a=mix(vec3(.20,.075,.03),vec3(.52,.225,.085),g*1.1); a*=.82+.36*h31(vec3(k,floor(p.x*1.6+k*.37),3.)); 
    float bj=abs(fract(p.x*1.6+k*.37)-.5); a*=mix(.45,1.,smoothstep(.497,.488,bj)); a*=mix(.35,1.,seam); a*=mix(.42,1.,smoothstep(-.02,.16,w.y)); m.alb=a; m.rough=mix(.28,.55,smoothstep(0.,.2,w.y)); m.bump=.35; }
  else if(id<1.5){ float g=fbm(vec3(p.x*5.,p.yz*40.)); m.alb=mix(vec3(.75,.42,.10),vec3(.98,.66,.22),g); m.rough=.35; m.metal=.55; m.bump=.1; }
  else if(id<2.5){ m.alb=vec3(1.,.74,.32); m.metal=1.; m.rough=.2; m.bump=0.; }
  else if(id<3.5){ float g=fbm(vec3(p.x*60.,atan(p.y-.3,p.z)*9.,2.)); m.alb=mix(vec3(.30,.18,.07),vec3(.74,.53,.26),g); m.rough=.95; m.bump=.8; }
  else if(id<4.5){ float g=fbm(p*vec3(20.,5.,20.)); m.alb=mix(vec3(.22,.10,.045),vec3(.46,.25,.11),g); }
  else if(id<5.5){ m.alb=vec3(.55,.42,.27); m.bump=0.; }
  else if(id<6.5){ vec3 s=sailSpace(p); float t=sv(s.y); float x=s.x/.56;
    float weave=.96+.05*sin(s.x*900.)*sin(s.y*900.); float st1=fbm(vec3(s.xy*5.,1.)); vec3 a=vec3(.90,.80,.62)*mix(.84,1.08,st1)*weave;
    a*=1.-.16*smoothstep(.012,.0,abs(fract(x*3.+.5)-.5)*.33); vec3 red=vec3(.56,.055,.03);
    float tt=t+.004*sin(x*30.); a=mix(a,red*mix(.8,1.1,st1),step(abs(tt-.125),.05)+step(abs(tt-.875),.05)); a=mix(a,red,step(abs(tt-.20),.007)+step(abs(tt-.80),.007));
    vec2 q=vec2(s.x-.0,(t-.5)*1.02); float dm=abs(q.x)+abs(q.y); vec2 cl=floor(q/.021+.5)*.021; dm=abs(cl.x)+abs(cl.y);
    if(dm<.232) a=red*mix(.85,1.1,st1); if(dm<.172) a=vec3(.93,.60,.13)*mix(.85,1.08,st1); if(dm<.108) a=red; if(dm<.045) a=vec3(.93,.60,.13);
    m.alb=a; m.rough=.95; m.bump=.12; m.thin=.38; }
  else if(id<7.5){ m.alb=vec3(.95,.60,.10); m.rough=.8; m.thin=.5; m.bump=0.; }
  else { m.alb=vec3(.55,.22,.09)*mix(.8,1.15,fbm(p*22.)); m.rough=.75; }
  return m; }
const float CY=.95, CD=11., FZ=0.; const float NEARZ=9.2; const float FAR=13.5;
