/* 시소 농구 물리 — 게임·검사(node chk.js) 공용. 단위: 미터·초·킬로그램, x 오른쪽 +, y 위 +, 지면 y=0.
 ① 추 낙하:        v_w = √(2·g·Δh)   (Δh = 층 높이 + 손 높이 − 시소 왼쪽 끝 높이)
 ② 시소 정지 자세: 기다릴 때 θr = asin(h/L2) (공 쪽 끝이 땅), 발사 끝 θs = asin(h/L1) (추 쪽 끝이 땅)
 ③ 충돌(받침점 기준 각운동량 보존 + 반발계수 e_w):
      r⊥ = L1·cosθr,  I = I_판 + m_b·L2²,  I_판 = M·(L²/12 + (L/2−L1)²)
      ω0 = (1+e_w)·m_w·v_w·r⊥ / (I + m_w·r⊥²)
 ④ 회전 중 중력(에너지):  ½Iω² = ½Iω0² − g·(m_b·L2 + M·(L/2−L1))·(sinθr + sinθs)
 ⑤ 공 발사 속력 v_b = ω·L2.  방향: 판에 수직이면 공이 받침점 너머 뒤로 날아가므로,
      공은 판 끝의 비스듬한 컵에 앉아 있고 컵 벽이 수직 방향을 앞쪽으로 꺾음 → 발사각 α = CUP + θs
      (받침점이 추 쪽 → θs 큼 → 높게, 공 쪽 → 낮게)
 ⑥ 비행: a = (0, −g) − k·|v|·v,  k = ½ρ·Cd·A/m_b (ρ=1.2, Cd=0.47, A=πr²)  — 바람 없음
 ⑦ 충돌: 접촉 법선 n에 대해 v_n' = −e·v_n, v_t' = μ·v_t (테 e=0.6, 백보드 e=0.75, 손 e=0.5, 바닥 e=0.7)
 ⑧ 골: 공 중심이 테 높이를 아래로 지날 때 앞·뒤 테 사이. 클린 = 테 접촉 없음.
 ⑨ 적분: 고정 1/240초 단계 → 같은 입력이면 늘 같은 결과.                                         */
var P={g:9.81,DT:1/240,L:1.6,HIT:0.14,XL:0.75,h:0.3,M:1.0,mb:0.6,R:0.12,ew:0.5,CUP:24*Math.PI/180,
 L1MIN:0.4,L1MAX:1.2,FLOOR:[0,1.2,2.2,3.2],HAND:0.45,RIM:0.225,RIMR:0.02,BOARDH:0.4,
 E_RIM:0.6,E_BOARD:0.75,E_HAND:0.5,E_FLOOR:0.7,MU:0.85};
P.k=0.5*1.2*0.47*Math.PI*P.R*P.R/P.mb;
P.th_r=function(L1){return Math.asin(P.h/(P.L-L1));};
P.th_s=function(L1){return Math.asin(P.h/L1);};
P.leftY=function(L1){return P.h+(L1-P.HIT)*Math.sin(P.th_r(L1));};   /* 12-10 추는 판 왼쪽 끝이 아니라 흰 줄 두 개 자리(끝에서 HIT m)에 떨어짐 */
P.launch=function(L1,fl,kg){var L2=P.L-L1,tr=P.th_r(L1),ts=P.th_s(L1),
 dh=P.FLOOR[fl]+P.HAND-P.leftY(L1),vw=Math.sqrt(2*P.g*dh),rp=(L1-P.HIT)*Math.cos(tr),
 I=P.M*(P.L*P.L/12+Math.pow(P.L/2-L1,2))+P.mb*L2*L2,
 w0=(1+P.ew)*kg*vw*rp/(I+kg*rp*rp),w2=w0*w0-2*P.g*(P.mb*L2+P.M*(P.L/2-L1))*(tr+0,Math.sin(tr)+Math.sin(ts))/I;
 var w=Math.sqrt(Math.max(0,w2)),v=w*L2,a=P.CUP+ts,px=P.XL+L1;
 return{x:px+L2*Math.cos(ts)+P.R*Math.sin(ts)*0,y:P.h+L2*Math.sin(ts)+P.R,vx:v*Math.cos(a),vy:v*Math.sin(a),
   z:0.06*Math.sin(L1*1234.5+fl*7.3),v:v,a:a,vw:vw,w:w};};
P.hit=function(b,px,py,rad,e){var dx=b.x-px,dy=b.y-py,d=Math.hypot(dx,dy),m=P.R+rad;if(d>=m||d===0)return 0;
 var nx=dx/d,ny=dy/d,vn=b.vx*nx+b.vy*ny;b.x=px+nx*m;b.y=py+ny*m;
 if(vn<0){var tx=-ny,ty=nx,vt=b.vx*tx+b.vy*ty;vn=-e*vn;vt*=P.MU;b.vx=vn*nx+vt*tx;b.vy=vn*ny+vt*ty;}return 1;};
// 선분(x1,y1)-(x2,y2)에 가장 가까운 점과 충돌
P.seg=function(b,x1,y1,x2,y2,e){var dx=x2-x1,dy=y2-y1,t=((b.x-x1)*dx+(b.y-y1)*dy)/(dx*dx+dy*dy);t=Math.max(0,Math.min(1,t));return P.hit(b,x1+t*dx,y1+t*dy,0,e);};
// hp={x:백보드 면, y:테 높이}, df={x, top}
P.step=function(b,hp,df){var dt=P.DT,sp=Math.hypot(b.vx,b.vy),oy=b.y,ev=null;
 b.vx+=(-P.k*sp*b.vx)*dt;b.vy+=(-P.g-P.k*sp*b.vy)*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
 if(P.seg(b,hp.x,hp.y-0.15,hp.x,hp.y+P.BOARDH,P.E_BOARD))ev="board";
 var fx=hp.x-2*P.RIM-0.03,bx=hp.x-0.03;           // 앞 테·뒤 테
 if(P.hit(b,fx,hp.y,P.RIMR,P.E_RIM)||P.hit(b,bx,hp.y,P.RIMR,P.E_RIM)){b.rim=1;ev="rim";}
 if(df&&!b.hand){for(var s=-1;s<=1;s+=2)if(P.hit(b,df.x+s*0.10,df.top,0.08,P.E_HAND)){b.hand=1;ev="hand";}
  if(P.seg(b,df.x,0,df.x,df.top-0.12,P.E_HAND)){b.hand=1;ev="hand";}
  if(b.hand){b.vx*=0.3;if(b.vy>0)b.vy=0;}}   // 12-13 수비수에 한 번 맞으면 손끝에서 통통거리지 않고 바로 바닥으로
 if(oy>=hp.y&&b.y<hp.y&&b.vy<0&&b.x>fx&&b.x<bx&&!b.goal){b.goal=1;ev="goal";}
 if(b.y<P.R){b.y=P.R;if(b.vy<0){b.vy=-b.vy*P.E_FLOOR;b.vx*=P.MU;}if(Math.abs(b.vy)<0.6)b.done=1;ev=ev||"floor";}
 if(b.x<-0.5||b.x>5.2)b.done=1;
 if(oy>=hp.y&&b.y<hp.y&&b.vy<0&&!b.cross){b.cross=b.x;}   // 테 높이 처음 내려 지난 x (힌트용)
 b.top=Math.max(b.top||0,b.y);return ev;};
P.shoot=function(L1,fl,kg,hp,df,keep){var b=P.launch(L1,fl,kg);b.rim=0;b.path=keep?[]:null;
 for(var i=0;i<240*6&&!b.done;i++){P.step(b,hp,df);if(keep)b.path.push([b.x,b.y]);if(b.goal&&!keep&&i>0)break;}return b;};
// 빗나간 뒤 부드러운 힌트
/* 12-10 사장님 「심판 충고가 안 맞는다 맨날 조금만 더 멀리」 — 테·백보드에 튕긴 뒤가 아니라, 부딪치지 않았다면 날아갔을 길로 판정 */
P.hint2=function(L1,fl,kg,b,hp){if(b.hand)return"w1";var q=P.launch(L1,fl,kg),rc=hp.x-0.03-P.RIM,x=q.x,y=q.y,vx=q.vx,vy=q.vy,top=y,cr=null;
 for(var i=0;i<2400;i++){var sp=Math.hypot(vx,vy);vx-=P.k*sp*vx*P.DT;vy+=(-P.g-P.k*sp*vy)*P.DT;var oy=y;x+=vx*P.DT;y+=vy*P.DT;top=Math.max(top,y);if(oy>=hp.y&&y<hp.y&&vy<0){cr=x;break;}if(y<0)break;}
 if(cr==null||top<hp.y+0.05)return"w2";return cr>rc?"w3":"w4";};
P.hint=function(b,hp){var fx=hp.x-2*P.RIM;if(b.hand)return"w1";if(b.top<hp.y)return"w2";
 if(b.cross==null||b.cross>fx+P.RIM)return"w3";return"w4";};
P.isGoal=function(L1,fl,kg,hp,df){return P.shoot(L1,fl,kg,hp,df).goal;};
// 단계별 골대 놓기: 무작위 발사 하나를 골라 그 궤적 내려오는 곳에 테 가운데 → 정확히 풀림. 수비수는 검사.
P.place=function(lv,kg,prev,rnd){rnd=rnd||Math.random;
 for(var t=0;t<200;t++){var fl=1+Math.floor(rnd()*3),L1=P.L1MIN+rnd()*(P.L1MAX-P.L1MIN),b=P.launch(L1,fl,kg),pts=[];
  var bb={x:b.x,y:b.y,vx:b.vx,vy:b.vy};
  for(var i=0;i<240*4;i++){var sp=Math.hypot(bb.vx,bb.vy);bb.vx-=P.k*sp*bb.vx*P.DT;bb.vy+=(-P.g-P.k*sp*bb.vy)*P.DT;bb.x+=bb.vx*P.DT;bb.y+=bb.vy*P.DT;
   if(bb.vy<-0.5&&bb.x>2.9&&bb.x<4.1&&bb.y>1.1&&bb.y<2.9)pts.push([bb.x,bb.y]);if(bb.y<0)break;}
  if(!pts.length)continue;var p=pts[Math.floor(rnd()*pts.length)],hp={x:p[0]+P.RIM+0.03,y:p[1]};
  if(hp.x>4.35)continue;
  if(prev&&Math.hypot(prev.x-hp.x,prev.y-hp.y)<0.35)continue;
  var df=null,okk=0;for(var j=0;j<12&&!okk;j++){if(lv>=2)df={x:2.75+rnd()*Math.max(0.05,hp.x-0.85-2.75),top:0.9+rnd()*0.9};okk=P.isGoal(L1,fl,kg,hp,df);}
  if(!okk)continue;
  return{hp:hp,df:df,sol:{fl:fl,L1:L1}};}
 return null;};
if(typeof module!="undefined")module.exports=P;
