// Materiales de la escena (shaders): niebla, túnel, escalones, tarjetas, vidrio, gel y partículas.
window.VB = {};
VB.materiales = (() => {
  const CAB = `#version 300 es
precision highp float;
`;
  const RUIDO = `
float azar(float n){return fract(sin(n*127.1)*43758.5453);}
float azar2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(azar2(i),azar2(i+vec2(1,0)),f.x),mix(azar2(i+vec2(0,1)),azar2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){s+=a*ruido(p);p=m*p;a*=.5;}return s;}
`;
  // Una sola iluminación para vidrio y gel: ventana lila arriba a la izquierda, tira fina a la derecha y rebote desde abajo.
  const ENTORNO = `
float caja(vec3 R,vec3 d,vec2 t,float s){d=normalize(d);float k=dot(R,d);if(k<=.05)return 0.;vec3 x=normalize(cross(vec3(0,1,0),d)),y=cross(d,x);vec2 q=abs(vec2(dot(R,x),dot(R,y))/k)-t;return (1.-smoothstep(-s,s,q.x))*(1.-smoothstep(-s,s,q.y));}
vec3 entorno(vec3 R,vec3 tinte){
  vec3 c=vec3(.97,.93,1.)*caja(R,vec3(-.72,.62,.30),vec2(.34,.62),.16)*1.15;
  c+=vec3(.92,.86,1.)*caja(R,vec3(.86,.44,.12),vec2(.09,.46),.07)*.85;
  c+=mix(tinte,vec3(.85,.75,1.),.25)*smoothstep(.1,-1.,R.y)*.42;
  c+=vec3(.55,.42,.72)*smoothstep(-.2,.9,R.y)*.10;
  return c;
}
`;
  const PANTALLA = CAB + `in vec2 a;void main(){gl_Position=vec4(a,0,1);}`;

  return {
    niebla: [PANTALLA, CAB + RUIDO + `
uniform vec2 uRes;uniform float uT;uniform vec2 uDes;out vec4 o;
void main(){vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  float d=fbm(p*1.3+uDes*.35+vec2(uT*.010,uT*.004));
  float a=fbm(p*1.7+uDes*.5+d*1.5+vec2(-uT*.013,uT*.006));
  float b=fbm(p*3.4+uDes+a*1.2+vec2(uT*.021,-uT*.009));
  o=vec4(a,b,d,1);}`],

    fondo: [PANTALLA, CAB + RUIDO + `
uniform vec2 uRes;uniform float uT,uTun,uSal,uNie;uniform vec4 uLuz;uniform vec3 uFondo,uProf,uLila,uTono;uniform vec2 uMira;uniform sampler2D uNiebla;out vec4 o;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes,p=(gl_FragCoord.xy-.5*uRes)/uRes.y*2.;
  vec4 n=texture(uNiebla,uv);
  float bruma=smoothstep(.30,.78,n.r)*.75+smoothstep(.45,.80,n.g)*.30;
  vec3 base=mix(uFondo,uProf*1.06,clamp(bruma*.9+.10,0.,1.));
  // Resplandor ancho alrededor de la luz, como en el brief
  float gr=length((gl_FragCoord.xy-uLuz.xy)/uRes.y);base=mix(base,uProf*1.25+uLila*.10,exp(-gr*gr*3.4)*(.50+.55*n.r)*min(uLuz.w*1.6,1.)*.95);
  base+=uTono*bruma*bruma*.20*uNie;
  // Luz lila: núcleo, halo y bruma encendida alrededor
  float d=length(gl_FragCoord.xy-uLuz.xy)/max(uLuz.z,.5);
  float halo=1./(1.+d*d*.055),nuc=exp(-d*d*.9);
  vec3 c=base+uLila*halo*halo*uLuz.w*(.36+.4*n.r);
  float pot=smoothstep(.35,.95,uLuz.w);c=mix(c,vec3(.965,.92,1.),clamp((nuc*1.25+.55*exp(-d*.75))*uLuz.w*pot,0.,1.));
  if(uTun>.001){
    vec2 m=p-uMira*.10;float r=length(m);
    vec3 t=mix(uFondo*.78,uProf*.95,smoothstep(.12,1.5,r)*.8+n.r*.25);
    // El centro queda más oscuro para leer
    t=mix(t,uFondo*.72,(1.-smoothstep(.12,.95,length(m*vec2(.72,1.45))))*.80*(1.-uSal));
    t+=uLila*.16*exp(-r*r*14.)*(1.-uSal);
    float R=r/max(uSal*uSal*2.6,.02);
    t=mix(t,vec3(.93,.87,1.),clamp(exp(-R*R*1.6)*uSal*1.35,0.,1.));
    t+=uLila*uSal*.45/(1.+r*r*3.);
    c=mix(c,t,uTun);
  }
  // La luz crece hasta un lila claro, sin fogonazo blanco
  c=min(c,mix(vec3(1.),vec3(.80,.69,.93),max(smoothstep(.03,.22,uLuz.z/uRes.y)*(1.-uTun),smoothstep(.1,.6,uSal)*uTun)));
  c*=1.-.28*smoothstep(.75,1.9,length(p*vec2(uRes.y/uRes.x*1.15,1.)));
  o=vec4(c+(azar2(gl_FragCoord.xy+fract(uT))-.5)/160.,1);
}`],

    // Escalones: placas de vidrio oscuro con canto encendido
    paso: [CAB + `
layout(location=0) in vec3 a;layout(location=1) in vec3 nor;
uniform vec4 uPaso[12];uniform vec3 uDim,uCam;uniform vec4 uOjo;uniform mat3 uRot;out vec3 L,N,P;flat out float G;flat out float I;
void main(){vec4 s=uPaso[gl_InstanceID];L=a;N=nor;P=s.xyz+a*uDim;G=s.w;I=float(gl_InstanceID);vec3 v=uRot*(P-uCam);
  gl_Position=vec4(v.x*uOjo.x,v.y*uOjo.y,-v.z*1.002-.2,-v.z);}`,
    CAB + `
in vec3 L,N,P;flat in float G;flat in float I;uniform vec3 uDim,uLila,uProf,uFoco;uniform vec4 uSombra;uniform float uAlfa;out vec4 o;
void main(){
  vec2 q,t;if(N.y>.5){q=L.xz;t=uDim.xz;}else if(abs(N.z)>.5){q=L.xy;t=uDim.xy;}else{q=L.zy;t=uDim.zy;}
  vec2 e=(.5-abs(q))*t,w=fwidth(q*t);float borde=min(e.x/max(w.x,1e-4),e.y/max(w.y,1e-4));
  float linea=1.-smoothstep(.7,2.0,borde),luz=clamp(1.6/(1.+.035*dot(P-uFoco,P-uFoco)),0.,1.);
  vec3 c;float al;
  if(N.y>.5){float fondo=.5-L.z;c=mix(uProf*.8,uLila,.14+.30*fondo*fondo+luz*.42);al=.50+.2*luz;
    float d=length((P.xz-uSombra.xz)*vec2(1.,1.5))/uSombra.w,arriba=max(0.,uSombra.y-P.y);
    float cerca=step(abs(P.y-uSombra.y),4.)*exp(-arriba*2.6/uSombra.w);
    c*=1.-.62*exp(-d*d*1.5)*cerca*step(-.1,uSombra.y-P.y+.05);
    float an=abs(d-1.1-(1.-G)*3.2);c+=vec3(.95,.86,1.)*G*(.55*exp(-an*an*9.)+.30*exp(-d*d*.6));
  }else if(N.z>.5){c=mix(uLila*.95,uProf,smoothstep(.5,-.5,L.y));al=.72;c+=G*uLila*.45;}
  else{c=mix(uProf,uLila,.25+.3*luz);al=.5;}
  c=mix(c,vec3(.93,.86,1.),linea*(.50+.35*luz));al=mix(al,.95,linea);
  o=vec4(c,al*uAlfa);
}`],

    // Láminas: los trabajos que flotan sueltos. uMez las convierte en el color de la ficha; uHalo dibuja el resplandor de atrás.
    lamina: [CAB + `
in vec2 a;uniform vec3 uPos,uCam;uniform vec2 uTam;uniform vec3 uGiro;uniform float uHalo;uniform vec4 uOjo;uniform mat3 uRot;out vec2 q;out float K;
void main(){q=a*uTam+a*uHalo;vec3 c=cos(uGiro),s=sin(uGiro);
  vec3 l=vec3(q.x*c.z-q.y*s.z,q.x*s.z+q.y*c.z,0.);l=vec3(l.x,l.y*c.y,l.y*s.y);l=vec3(l.x*c.x+l.z*s.x,l.y,l.z*c.x-l.x*s.x);
  K=c.x*c.y;vec3 v=uRot*(uPos+l-uCam);gl_Position=vec4(v.x*uOjo.x,v.y*uOjo.y,-v.z*1.002-.2,-v.z);}`,
    CAB + `
in vec2 q;in float K;uniform sampler2D uTex;uniform vec2 uTam,uUv;uniform float uAlfa,uRadio,uMez,uHalo;uniform vec3 uCol;out vec4 o;
void main(){vec2 d=abs(q)-(uTam-uRadio);float s=length(max(d,0.))+min(max(d.x,d.y),0.)-uRadio;
  if(uHalo>0.){float h=1.-clamp(s/uHalo,0.,1.);o=vec4(uCol,h*h*h*uAlfa);return;}
  float w=fwidth(s),m=1.-smoothstep(-w,w*.3,s);vec2 u=q/uTam*uUv;vec3 c=texture(uTex,vec2(u.x*.5+.5,.5-u.y*.5)).rgb;
  c*=.70+.30*K;c+=vec3(.9,.82,1.)*.16*smoothstep(-w*2.6,-w*.6,s);o=vec4(mix(c,uCol,uMez),m*uAlfa);}`],

    copia: [PANTALLA, CAB + `
uniform sampler2D uEsc;uniform vec2 uRes;uniform vec4 uOnda;uniform float uOndaA;out vec4 o;
void main(){vec2 f=gl_FragCoord.xy,d=f-uOnda.xy;float l=max(length(d),1.),k=(l-uOnda.z)/uOnda.w;
  float g=exp(-k*k)*uOndaA;vec2 u=(f-d/l*g*26.*(uRes.y/900.))/uRes;
  vec3 c=texture(uEsc,u).rgb;o=vec4(c+vec3(.80,.68,.95)*g*.16*smoothstep(-.6,.8,-k),1);}`],

    // Vidrio líquido. Refracta la escena que tiene detrás.
    vidrio: [CAB + `
in vec2 a;uniform vec2 uC,uRes;uniform float uR;out vec2 q;void main(){q=a*1.32;gl_Position=vec4((uC+q*uR)/uRes*2.-1.,0,1);}`,
    CAB + RUIDO + ENTORNO + `
in vec2 q;uniform sampler2D uEsc;uniform vec2 uC,uRes,uPin;uniform float uR,uT,uSem,uHund,uRoto,uAlfa,uAct;uniform vec3 uTinte;out vec4 o;
void main(){
  float an=atan(q.y,q.x),lq=max(length(q),1e-4);vec2 dir=q/lq;
  float w=1.+.009*sin(2.*an+uT*.9+uSem)+.007*sin(3.*an-uT*1.2+uSem*2.);
  // Pinchazo: la superficie se hunde en el punto de contacto y pierde tensión
  float lp=length(uPin);vec2 dpin=lp>.01?uPin/lp:vec2(0,1);
  w-=uHund*.20*lp*exp(-dot(dir-dpin,dir-dpin)*5.);w+=uHund*.035*sin(an*3.+uSem+uT*22.);
  w+=uRoto*.05*sin(an*5.+uT*30.);
  float r=lq/w,aa=max(fwidth(r),.002);
  float dentro=1.-smoothstep(1.-aa,1.+aa*.3,r);
  // Halo suave de color, solo afuera
  float halo=exp(-max(r-1.,0.)*9.)*(.10+.24*uAct)*(1.-uRoto)*(1.-dentro)*smoothstep(1.32,1.05,lq);
  if(dentro<=0.){o=vec4(mix(uTinte,vec3(.85,.75,1.),.3),halo*uAlfa);return;}
  vec2 p=q/w;float z=sqrt(max(0.,1.-min(r*r,1.)));vec3 n=vec3(p,z);
  vec2 dp=p-uPin;float g=exp(-dot(dp,dp)/.10);
  n.xy+=dp*g*uHund*4.6;
  float hueco=uRoto*2.35,dh=length(dp)+(.10*sin(atan(dp.y,dp.x)*6.+uSem*3.)+.05*sin(atan(dp.y,dp.x)*11.))*smoothstep(0.,.35,uRoto);
  n.xy+=normalize(dp+1e-4)*sin((dh-hueco)*26.)*exp(-abs(dh-hueco)*5.)*.35*step(.001,uRoto);
  n=normalize(n);
  // Lente: el centro deja ver el fondo, el borde lo comprime y lo da vuelta
  float r5=pow(r,5.);vec2 l=p*(.90-.80*r5)-(n.xy-p)*.30;
  float ab=.012+.035*r5;vec2 e=uR/uRes,b=uC/uRes;
  vec3 c=vec3(texture(uEsc,b+l*(1.-ab)*e).r,texture(uEsc,b+l*e).g,texture(uEsc,b+l*(1.+ab)*e).b);
  c=c*mix(vec3(1.),.45+uTinte*.9,.42)+uTinte*(.035+.05*uAct);
  c*=1.-.40*smoothstep(.62,.93,r)*(1.-smoothstep(.93,1.,r));
  float F=pow(1.-z,3.);vec3 V=vec3(0,0,1),R=reflect(-V,n);
  c+=entorno(R,uTinte)*(.42+.75*F);
  // Reflejo interno, invertido y más débil: da espesor
  vec3 n2=normalize(vec3(-p*.86,z+.12));c+=entorno(reflect(-V,n2),uTinte)*.13*(1.-r5);
  // Canto fino: el color vive en el borde, con más cuerpo abajo
  float abajo=smoothstep(.55,-.95,p.y+.25*p.x);
  c+=uTinte*smoothstep(.70,1.,r)*(.22+.72*abajo+.35*uAct);
  c+=mix(uTinte,vec3(1.),.62)*smoothstep(.945,.985,r)*(.24+.42*abajo+.40*smoothstep(.1,.95,dot(dir,normalize(vec2(-.7,.7))))+.3*uAct);
  c+=.045*(.5+.5*cos(6.283*(vec3(0.,.33,.67)+z*1.5+.12*sin(an*2.+uT*.25+uSem))))*smoothstep(.45,.95,r);
  float al=dentro;
  if(uRoto>0.){float fh=smoothstep(hueco-.02,hueco+.03,dh);al*=fh;c+=mix(uTinte,vec3(1.),.7)*exp(-pow((dh-hueco)/.075,2.))*.85;al*=1.-smoothstep(.72,1.,uRoto);}
  o=vec4(c,al*uAlfa);
}`],

    // Gel: la guía. Volumen real con peso, compresión, estiramiento y ojos.
    gel: [CAB + `
in vec2 a;uniform vec2 uC,uRes;uniform float uR;out vec2 q;void main(){q=a*2.1;gl_Position=vec4((uC+q*uR)/uRes*2.-1.,0,1);}`,
    CAB + ENTORNO + `
in vec2 q;uniform sampler2D uEsc;uniform vec2 uC,uRes,uMira;uniform float uR,uT,uSy,uGiro,uApoyo,uCurva,uPest,uAlfa,uBrilla;uniform vec3 uLila;out vec4 o;
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
vec3 local(vec3 p){float c=cos(uGiro),s=sin(uGiro);p.xy=mat2(c,-s,s,c)*p.xy;p.x-=uCurva*p.y*p.y*.35;return p;}
float mapa(vec3 p){
  p=local(p);float sx=1./sqrt(uSy);vec3 e=vec3(p.x/sx,p.y/uSy,p.z/sx);
  e*=1.+.018*sin(e.x*5.+uT*2.1)*sin(e.y*4.-uT*1.7);
  float d=(length(e)-1.)*min(sx,uSy)*.92;
  // Apoyado: se derrama un poco y la base queda plana
  if(uApoyo>.01){float b=uSy*.74;vec3 f=vec3(p.x/(sx*1.16),(p.y+b*.80)/(.34*uSy+.06),p.z/(sx*1.16));float falda=(length(f)-1.)*.32;
    d=mix(d,smin(d,falda,.30),uApoyo);d=mix(d,-smin(-d,p.y+b,.10),uApoyo);}
  return d;
}
void main(){
  if(dot(q,q)>4.2){o=vec4(0);return;}
  vec3 ro=vec3(q,2.4);float t=0.,m=9.;bool hit=false;
  for(int i=0;i<34;i++){float d=mapa(ro-vec3(0,0,t));m=min(m,d);if(d<.004){hit=true;break;}t+=d*.92;if(t>4.8)break;}
  float px=1./uR,al=hit?1.:1.-smoothstep(0.,px*1.8,m-.004);
  if(al<=0.){float h=exp(-m*5.5)*.20*uBrilla;o=vec4(uLila,h*uAlfa);return;}
  vec3 p=ro-vec3(0,0,hit?t:2.4);vec2 e=vec2(.012,-.012);
  vec3 n=normalize(e.xyy*mapa(p+e.xyy)+e.yyx*mapa(p+e.yyx)+e.yxy*mapa(p+e.yxy)+e.xxx*mapa(p+e.xxx));if(!hit)n=normalize(vec3(q,.05));
  float F=pow(1.-clamp(n.z,0.,1.),2.6),alto=clamp(p.y*.5+.5,0.,1.);
  // Cuerpo translúcido: más denso abajo, encendido donde la luz lo atraviesa
  vec3 hondo=vec3(.36,.22,.53),claro=mix(uLila,vec3(1.),.16);
  vec3 c=mix(hondo,claro,smoothstep(.02,.92,alto*.85+n.y*.22));
  vec2 u=(uC+(q-n.xy*.55)*uR)/uRes;c=mix(c,texture(uEsc,u).rgb*1.25+uLila*.30,.24*n.z);
  float pasa=pow(clamp(dot(normalize(vec3(.55,-.62,.25)),n),0.,1.),1.6);c+=vec3(.86,.62,.98)*pasa*.42;
  c+=vec3(.92,.80,1.)*F*.42;
  // Burbujitas atrapadas adentro
  for(int i=0;i<4;i++){float k=float(i);vec2 b=vec2(sin(k*2.4+1.)*.46,cos(k*1.7)*.32-.12+.05*sin(uT*.7+k*2.));float r=.045+.022*sin(k*3.1);float d=length(q-b-n.xy*.10);c+=vec3(.95,.88,1.)*(smoothstep(r,r*.72,d)*.10+smoothstep(.016,0.,abs(d-r))*.20)*n.z;}
  c+=entorno(reflect(vec3(0,0,-1),n),uLila)*(.55+.6*F);
  // Ojos, pegados a la superficie
  vec3 l=local(p);l.y/=mix(1.,uSy,.8);
  if(l.z>0.)for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec2 d=(l.xy-vec2(s*.255+uMira.x*.34,.17+uMira.y*.22))/vec2(.082*(1.-.25*abs(uMira.x)),.135*max(uPest,.07));float k=length(d),w=fwidth(k);
    c=mix(c,vec3(.115,.075,.17),1.-smoothstep(1.-w,1.+w,k));
    c+=vec3(1.)*(1.-smoothstep(.20,.34,length(d-vec2(-.28,.42))))*step(.5,uPest)*.95;}
  o=vec4(c,al*uAlfa);
}`],

    polvo: [CAB + `
layout(location=0) in vec2 a;layout(location=1) in vec4 s;
uniform vec3 uOff,uCaja;uniform vec4 uOjo;uniform vec2 uRes;uniform float uCapa,uTun,uVel,uT;out vec2 q;out float A;flat out float B;flat out float C;
vec3 lugar(float z){vec3 p=mod(s.xyz*uCaja-uOff,uCaja);p.xy-=uCaja.xy*.5;p.z=-p.z+z;if(uTun>.01){float r=max(length(p.xy),.01),R=mix(1.1,5.2,pow(fract(s.w*7.3),1.3));p.xy=mix(p.xy,p.xy/r*R,uTun);}return p;}
void main(){vec3 p=lugar(0.);float d=-p.z;bool cerca=d<5.;
  if(d<.35||cerca!=(uCapa>.5)){gl_Position=vec4(2,2,2,1);return;}
  vec2 c=p.xy*uOjo.xy/d,c2=p.xy*uOjo.xy/(d+uVel);vec2 px=(c-c2)*uRes*.5;float L=length(px);vec2 u=L>.5?px/L:vec2(1,0);
  float foco=cerca?mix(1.,3.2,1.-uTun):1.,r=(.010+.022*s.w*s.w)*foco*uOjo.y*uRes.y*.5/d;r=clamp(r,.8,uRes.y*.022);
  vec2 e=u*a.x*(r+L*.5)+vec2(-u.y,u.x)*a.y*r;q=a;B=cerca?1.-uTun*.6:0.;C=s.w;
  gl_Position=vec4(c-px/uRes*step(.5,L)+e/uRes*2.,0,1);
  A=smoothstep(uCaja.z,uCaja.z*.72,d)*smoothstep(.35,1.4,d)*(.55+.45*sin(uT*(.5+s.w)+s.w*40.))*(cerca?mix(.17,.7,uTun):.9);}`,
    CAB + `in vec2 q;in float A;flat in float B;flat in float C;uniform vec3 uLila;uniform float uAlfa;out vec4 o;
void main(){float r=length(q);float nit=exp(-r*r*3.8)*smoothstep(1.,.8,r),bok=(1.-smoothstep(.72,1.,r))*(.6+.5*r);o=vec4(mix(uLila,vec3(.96,.92,1.),.25+.6*C),mix(nit,bok*.8,B)*A*uAlfa);}`],
  };
})();
