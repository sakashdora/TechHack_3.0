#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes; uniform vec4 uView; uniform uint uSeed;
out vec4 outColor;
#define PI 3.14159265
uint st;
float rnd(){ st=st*747796405u+2891336453u; uint w=((st>>((st>>28u)+4u))^st)*277803737u; return float((w>>22u)^w)/4294967296.; }
float h31(vec3 p){ uvec3 q=uvec3(ivec3(floor(p))+32768); uint n=q.x*1597334677u^q.y*3812015801u^q.z*2798796415u; n=(n^(n>>15u))*2246822519u; return float(n^(n>>13u))/4294967296.; }
float ns(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*ns(p); p=p*2.03+7.1; a*=.5; } return s; }
float bx2(vec2 p,vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
float bx3(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
struct Mat{ vec3 alb; float rough; float metal; vec3 emit; float bump; float thin; };
