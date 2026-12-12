#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <vector>
using namespace std;
struct C { float r,g,b; };
C operator+(C a,C b){return {a.r+b.r,a.g+b.g,a.b+b.b};}
C operator*(C a,float s){return {a.r*s,a.g*s,a.b*s};}
C mix(C a,C b,float t){t=clamp(t,0.f,1.f);return a*(1-t)+b*t;}
float sat(float x){return clamp(x,0.f,1.f);}
float smooth(float a,float b,float x){float t=sat((x-a)/(b-a));return t*t*(3-2*t);}
float rnd(int x,int y,int f=0){uint32_t n=(uint32_t)(x*374761393u+y*668265263u+f*1442695041u);n=(n^(n>>13))*1274126177u;return ((n^(n>>16))&0xffffff)/16777215.f;}
float glow(float x,float y,float cx,float cy,float sx,float sy){float a=(x-cx)/sx,b=(y-cy)/sy;return expf(-2.3f*(a*a+b*b));}
void blend(C &p,C c,float a){p=mix(p,c,sat(a));}
void rect(vector<C>&im,int W,int H,int x0,int y0,int x1,int y1,C c){
 x0=max(0,x0);y0=max(0,y0);x1=min(W,x1);y1=min(H,y1);
 for(int y=y0;y<y1;y++)for(int x=x0;x<x1;x++)im[y*W+x]=c;
}
void disc(vector<C>&im,int W,int H,float cx,float cy,float r,C c,float alpha=1){
 int x0=max(0,(int)(cx-r-1)),x1=min(W,(int)(cx+r+2)),y0=max(0,(int)(cy-r-1)),y1=min(H,(int)(cy+r+2));
 for(int y=y0;y<y1;y++)for(int x=x0;x<x1;x++){float d=hypotf(x+.5f-cx,y+.5f-cy);if(d<r)blend(im[y*W+x],c,alpha*(1-smooth(r*.75f,r,d)));}
}
void line(vector<C>&im,int W,int H,float x0,float y0,float x1,float y1,float thick,C c,float a=1){
 int n=max(1,(int)ceilf(max(fabsf(x1-x0),fabsf(y1-y0))));
 for(int i=0;i<=n;i++){float t=i/(float)n;disc(im,W,H,x0+(x1-x0)*t,y0+(y1-y0)*t,thick,c,a);}
}
void glyph(vector<C>&im,int W,int H,char ch,int x,int y,int s,C col){
 static const char* font[26]={
 "01110""10001""10001""11111""10001""10001""10001","11110""10001""10001""11110""10001""10001""11110",
 "01111""10000""10000""10000""10000""10000""01111","11110""10001""10001""10001""10001""10001""11110",
 "11111""10000""10000""11110""10000""10000""11111","11111""10000""10000""11110""10000""10000""10000",
 "01111""10000""10000""10111""10001""10001""01111","10001""10001""10001""11111""10001""10001""10001",
 "11111""00100""00100""00100""00100""00100""11111","00111""00010""00010""00010""10010""10010""01100",
 "10001""10010""10100""11000""10100""10010""10001","10000""10000""10000""10000""10000""10000""11111",
 "10001""11011""10101""10101""10001""10001""10001","10001""11001""10101""10011""10001""10001""10001",
 "01110""10001""10001""10001""10001""10001""01110","11110""10001""10001""11110""10000""10000""10000",
 "01110""10001""10001""10001""10101""10010""01101","11110""10001""10001""11110""10100""10010""10001",
 "01111""10000""10000""01110""00001""00001""11110","11111""00100""00100""00100""00100""00100""00100",
 "10001""10001""10001""10001""10001""10001""01110","10001""10001""10001""10001""10001""01010""00100",
 "10001""10001""10001""10101""10101""10101""01010","10001""10001""01010""00100""01010""10001""10001",
 "10001""10001""01010""00100""00100""00100""00100","11111""00001""00010""00100""01000""10000""11111"};
 if(ch>='A'&&ch<='Z'){const char*p=font[ch-'A'];for(int yy=0;yy<7;yy++)for(int xx=0;xx<5;xx++)if(p[yy*5+xx]=='1')for(int dy=0;dy<s;dy++)for(int dx=0;dx<s;dx++)if(x+(xx*s+dx)>=0&&x+(xx*s+dx)<W&&y+(yy*s+dy)>=0&&y+(yy*s+dy)<H)blend(im[(y+yy*s+dy)*W+x+xx*s+dx],col,1);}
}
void render(int frame,int W,int H){
 float t=frame/24.f; vector<C> im(W*H);
 C gold{1.f,.59f,.19f},teal{.12f,.72f,.72f},warm{1.f,.68f,.34f};
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){float v=y/(float)H;im[y*W+x]=mix(C{.009f,.022f,.043f},C{.018f,.044f,.061f},v);}
 for(int i=0;i<17;i++){int x=(i*83+19)%W,w=24+(i*17)%47,h=36+(i*31)%78;rect(im,W,H,x,84-h,x+w,88,C{.012f,.027f,.042f});for(int j=0;j<5;j++)if(rnd(i,j)>.28f)rect(im,W,H,x+4+j*7,88-h+8,x+7+j*7,88-h+13,C{.11f,.20f,.23f});}
 rect(im,W,H,105,73,535,204,C{.018f,.036f,.052f});
 rect(im,W,H,116,84,524,197,C{.032f,.055f,.067f});
 rect(im,W,H,126,94,514,190,C{.012f,.024f,.036f});
 rect(im,W,H,134,101,506,186,C{.045f,.075f,.081f});
 for(int side=0;side<2;side++){int x0=143+side*188;rect(im,W,H,x0,111,x0+164,181,C{.13f,.10f,.067f});rect(im,W,H,x0+5,116,x0+159,176,C{.27f,.19f,.105f});rect(im,W,H,x0+7,118,x0+157,173,C{.16f,.14f,.11f});for(int x=x0+18;x<x0+155;x+=34)rect(im,W,H,x,120,x+2,172,C{.55f,.35f,.16f});rect(im,W,H,x0,178,x0+164,182,C{.65f,.36f,.13f});}
 rect(im,W,H,194,69,446,112,C{.012f,.024f,.037f});
 rect(im,W,H,198,73,442,108,C{.045f,.072f,.081f});
 rect(im,W,H,198,73,442,76,gold);
 const char* word="CLOUDL";int total=6*24+20;int sx=(W-total)/2;
 for(int i=0;i<6;i++)glyph(im,W,H,word[i],sx+i*24+(i>=5?12:0),79,4,gold);
 rect(im,W,H,103,69,537,73,teal);
 for(int x=111;x<532;x+=18)line(im,W,H,x,74,x+12,90,1.2f,(x/18)%2?gold:teal,.5f);
 rect(im,W,H,273,124,367,190,C{.012f,.025f,.036f});
 rect(im,W,H,281,132,359,188,C{.18f,.14f,.09f});
 rect(im,W,H,288,137,352,182,C{.24f,.19f,.12f});
 rect(im,W,H,316,132,319,188,C{.62f,.39f,.16f});
 for(int y=196;y<H;y++)for(int x=0;x<W;x++){
  float v=(y-196.f)/(H-196.f),grain=rnd(x/3,y/2,frame/3);
  float puddle=smooth(.22f,.72f,grain+.22f*sinf(x*.037f+t*1.7f));
  C c=mix(C{.012f,.025f,.038f},C{.028f,.052f,.064f},puddle*.52f);
  float reflX=(x-W*.5f)/(1+v*2.2f);
  float signRef=expf(-fabsf(reflX)*.027f)*(.42f+.58f*puddle);
  float wave=sinf(x*.071f+t*2.3f+y*.18f)*.5f+.5f;
  c=c+gold*(signRef*wave*.34f)+teal*(expf(-fabsf(reflX-118)*.024f)*wave*.19f);
  float headX=W*(.12f+.75f*smooth(0,6,t));
  c=c+warm*(glow(x,y,headX,210,46,25)*.28f);
  c=c*(.88f+.15f*grain);im[y*W+x]=c;
 }
 float hx=W*(.12f+.75f*smooth(0,6,t));
 disc(im,W,H,hx,210,5,warm,.9f);
 for(int k=0;k<8;k++){float yy=205+k*6;float xx=hx+(k%2?1:-1)*(k*1.7f);line(im,W,H,xx,yy,xx+sin(t*2+k)*5,yy+3,1.0f-k*.07f,gold,.25f);}
 for(int i=0;i<430;i++){float rx=rnd(i,1)*W,base=rnd(i,2)*H;float speed=35+rnd(i,3)*95;float y=fmodf(base+speed*t,H);float x=rx-10*t*(.4f+rnd(i,4));float len=2+rnd(i,5)*8;line(im,W,H,x,y,x-1.5f,y+len,.45f,C{.30f,.48f,.55f},.23f);}
 for(int y=65;y<117;y++)for(int x=185;x<455;x++){float a=glow(x,y,320,91,100,22)*.12f;im[y*W+x]=im[y*W+x]+gold*a;}
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){float nx=x/(float)W-.5f,ny=y/(float)H-.5f;float vig=1-.45f*(nx*nx+ny*ny);float n=(rnd(x,y,frame)-.5f)*.012f;C &c=im[y*W+x];c=c*vig+C{n,n,n};}
 printf("P6\n%d %d\n255\n",W,H);
 for(auto c:im){unsigned char rgb[3]={(unsigned char)(255*powf(sat(c.r),.78f)),(unsigned char)(255*powf(sat(c.g),.78f)),(unsigned char)(255*powf(sat(c.b),.78f))};fwrite(rgb,1,3,stdout);}
}
int main(){const int W=640,H=360;for(int f=0;f<144;f++)render(f,W,H);return 0;}
