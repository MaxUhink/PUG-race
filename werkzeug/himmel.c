// Himmel mit Quellwolken als 360-Grad-Bild (nur obere Halbkugel + schmaler Dunststreifen). gcc -O3 -march=native -ffast-math -fopenmp himmel.c -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
static unsigned h3(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*2147483647u*0u+z*1274126177u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static float v3(int x,int y,int z){return (h3(x,y,z)&0xffffff)/16777215.f;}
static float ns(float x,float y,float z){int i=floorf(x),j=floorf(y),k=floorf(z);float u=x-i,v=y-j,w=z-k;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
#define L(a,b,t) ((a)+((b)-(a))*(t))
return L(L(L(v3(i,j,k),v3(i+1,j,k),u),L(v3(i,j+1,k),v3(i+1,j+1,k),u),v),L(L(v3(i,j,k+1),v3(i+1,j,k+1),u),L(v3(i,j+1,k+1),v3(i+1,j+1,k+1),u),v),w);}
static float fbm(float x,float y,float z,int o){float s=0,a=.5;for(int i=0;i<o;i++){s+=a*ns(x,y,z);x=x*2.03f+17;y=y*2.03f+5;z=z*2.03f+31;a*=.5f;}return s;}
static const float B=1.0f,T=2.5f;                       // Wolkenschicht (km)
static float dens(float x,float y,float z,int o){float h=(y-B)/(T-B);if(h<0||h>1)return 0;float cov=ns(x*.62f+3,z*.62f+9,7.7f)*.72f+ns(x*1.7f,z*1.7f,2.2f)*.28f;
 float shape=fbm(x*2.3f,y*2.6f,z*2.3f,o);float prof=fminf(1,h*7)*powf(1-h,.55f);float d=(cov-.63f)*1.8f+(shape-.47f)*1.5f-(1-prof)*.42f;return d>0?fminf(d*3.2f,1):0;}
int main(int c,char**a){int W=4096,H=1024;float*o=malloc(W*H*12);float sx=-.40f,sy=.80f,sz=-.25f;float l=sqrtf(sx*sx+sy*sy+sz*sz);sx/=l;sy/=l;sz/=l;
#pragma omp parallel for schedule(dynamic,4)
for(int j=0;j<H;j++)for(int i=0;i<W;i++){float el=(1-(j+.5f)/H)*(float)M_PI*.5f,az=((i+.5f)/W-.5f)*2*(float)M_PI;float dx=cosf(el)*cosf(az),dy=sinf(el),dz=cosf(el)*sinf(az);
 float mu=dx*sx+dy*sy+dz*sz,t=powf(1-dy,3.2f);float r=.12f+.80f*t,g=.34f+.62f*t,b=.86f+.16f*t;float gl=powf(fmaxf(mu,0),60)*.35f+powf(fmaxf(mu,0),900)*6;r+=gl;g+=gl*.93f;b+=gl*.8f;
 float R=0,G=0,Bb=0,tr=1;if(dy>.035f){float t0=B/dy,t1=T/dy;int N=72;float st=(t1-t0)/N,jit=(h3(i,j,1)&1023)/1023.f;float ph=.75f+.9f*powf(fmaxf(mu,0),6);
  for(int k=0;k<N&&tr>.02f;k++){float s=t0+(k+jit)*st,x=dx*s,y=dy*s,z=dz*s;float d=dens(x+40,y,z+13,5);if(d<=0)continue;float od=0;for(int q=1;q<=5;q++){float e=.045f*q*q*.6f;od+=dens(x+40+sx*e,y+sy*e,z+13+sz*e,3)*.045f*(q*1.2f);}
   float li=(expf(-od*11)*.85f+expf(-od*2.6f)*.30f)*ph,pw=1-.35f*expf(-d*5),hh=(y-B)/(T-B),ex=1-expf(-d*fminf(st,.12f)*26);float am=.55f+.32f*hh;
   R+=tr*ex*(li*1.28f*pw+am*1.0f);G+=tr*ex*(li*1.16f*pw+am*1.02f);Bb+=tr*ex*(li*.98f*pw+am*1.08f);tr*=1-ex;}
  float f=expf(-powf(.10f/dy,1.7f));float al=(1-tr)*f;R=r*(1-al)+R*f;G=g*(1-al)+G*f;Bb=b*(1-al)+Bb*f;}else{R=r;G=g;Bb=b;}
 float*p=o+(j*W+i)*3;p[0]=R;p[1]=G;p[2]=Bb;}
fwrite(o,4,W*H*3,stdout);}
