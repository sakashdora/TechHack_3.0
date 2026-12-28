vec3 nrm(vec3 p,float e){ vec2 k=vec2(1,-1); return normalize(k.xyy*map(p+k.xyy*e).x+k.yyx*map(p+k.yyx*e).x+k.yxy*map(p+k.yxy*e).x+k.xxx*map(p+k.xxx*e).x); }
bool march(vec3 o,vec3 d,float t0,float tm,float eps,out float t,out float id){ t=t0; id=-1.; for(int i=0;i<340;i++){ vec2 h=map(o+d*t); if(h.x<eps&&h.y>-.5){ id=h.y; return true; } t+=max(h.x,eps*.6); if(t>tm) return false; } return false; }
float vis(vec3 p,vec3 d,float tm){ float t,id; if(march(p,d,.004,tm,.0012,t,id)) return id>11.9&&id<12.1?1.:0.; return 1.; }
vec3 cosDir(vec3 n){ float a=rnd()*2.*PI,z=rnd()*2.-1.; return normalize(n+vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z)*.999); }
vec3 jit(vec3 d,float r){ float a=rnd()*2.*PI,z=rnd()*2.-1.; return normalize(d+r*pow(rnd(),.333)*vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z)); }
vec3 brdf(Mat m,vec3 n,vec3 v,vec3 l){ float nl=dot(n,l); if(nl<=0.) return m.thin*m.alb*-nl/PI; vec3 h=normalize(v+l); float a=m.rough*m.rough,a2=a*a; float nh=max(dot(n,h),0.),nv=max(dot(n,v),.05);
  float D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.)); float k=a*.5; float G=1./((nv*(1.-k)+k)*(nl*(1.-k)+k)*4.); vec3 F0=mix(vec3(.04),m.alb,m.metal); vec3 F=F0+(1.-F0)*pow(1.-max(dot(v,h),0.),5.);
  return (m.alb*(1.-m.metal)/PI+min(D*G,30.)*F)*nl; }
vec4 trace(vec3 o,vec3 d){ vec3 L=vec3(0),T=vec3(1); float t,id; float alpha=0.; float t0=NEARZ,tm=FAR; float eps=.0009;
  for(int b=0;b<4;b++){
    if(!march(o,d,t0,tm,eps,t,id)){ if(b>0) L+=T*sky(d); break; }
    if(b==0) alpha=1.; vec3 p=o+d*t; vec3 n=nrm(p,b==0?.0011:.003); vec3 ng=n; if(dot(n,d)>0.) { n=-n; ng=n; }
    Mat m=material(id,p,n); if(dot(m.emit,vec3(1))>0.){ if(b==0||id>20.) L+=T*m.emit; break; }
    if(m.bump>0.&&b==0){ float e=.004; float q=55.; float c=fbm(p*q*.35)+.35*ns(p*q*2.); vec3 g=vec3(fbm((p+vec3(e,0,0))*q*.35)+.35*ns((p+vec3(e,0,0))*q*2.),fbm((p+vec3(0,e,0))*q*.35)+.35*ns((p+vec3(0,e,0))*q*2.),fbm((p+vec3(0,0,e))*q*.35)+.35*ns((p+vec3(0,0,e))*q*2.))-c; n=normalize(n-m.bump*.012*(g-n*dot(g,n))/e); }
    vec3 v=-d, s=p+ng*.004; vec3 l=jit(SUN,SUNR); vec3 f=brdf(m,n,v,l); if(dot(f,f)>0.) L+=T*f*SUNC*PI*.62*vis(dot(ng,l)<0.?p-ng*.012:s,l,12.);
    l=jit(RIM,.12); f=brdf(m,n,v,l); if(dot(f,f)>0.) L+=T*f*RIMC*PI*.5*vis(dot(ng,l)<0.?p-ng*.012:s,l,12.);
    int i=int(rnd()*float(NL)); vec3 lp=jit(vec3(0),1.)*LAMPR+lampPos(i)-p; float r=length(lp); l=lp/r; f=brdf(m,n,v,l); if(dot(f,f)>0.) L+=T*min(f*lampCol(i)*float(NL)/(r*r+.004),vec3(8.))*vis(s,l,r-.06);
    vec3 F0=mix(vec3(.04),m.alb,m.metal); float ps=m.metal>.3?.8:.12*(1.-m.rough); 
    if(rnd()<ps){ vec3 rd=reflect(d,n); d=normalize(rd+m.rough*m.rough*(cosDir(rd)-rd)); if(dot(d,ng)<=0.) break; T*=F0/ps*(m.metal>.3?1.:.6); }
    else { d=cosDir(n); T*=m.alb*(1.-m.metal)/(1.-ps); }
    o=s; t0=.002; tm=14.; eps=.0018; float q=max(T.x,max(T.y,T.z)); if(b>1){ if(rnd()>q) break; T/=q; } }
  return vec4(min(L,vec3(12.)),alpha); }
void main(){ uvec2 px=uvec2(gl_FragCoord.xy); st=px.x*1973u+px.y*9277u*4099u+uSeed*26699u; rnd(); rnd();
  vec2 q=(gl_FragCoord.xy+vec2(rnd(),rnd())-.5)/uRes; vec2 s=mix(uView.xy,uView.zw,q); vec3 o=vec3(0,CY,CD+FZ); vec3 d=normalize(vec3(s,FZ)-o); vec4 c=trace(o,d); if(any(isnan(c))) c=vec4(0); outColor=c; }
