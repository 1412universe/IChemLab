/* ============================================================
 * world3d.js — Three.js 3D 实验室世界模型引擎
 * 移植自 lab-world-model-v4.html，适配 ChemWorld 的 DEVICES 数组与 char 对象
 * 暴露 window.World3D 类，由 app.js 在 3D 模式下调用
 * ============================================================ */
(function(global){
'use strict';

// THREE 由 CDN 全局注入，此处直接引用
const T = global.THREE || (typeof THREE!=='undefined'?THREE:null);
if(!T){ console.error('[world3d] THREE 未加载'); return; }

// ============================================================
// 材质 (PBR)
// ============================================================
function mat(color, metalness=.3, roughness=.5){
  return new T.MeshStandardMaterial({ color, metalness, roughness });
}
const M={
  white: mat(0xfdfdfd,.08,.62),
  cream: mat(0xf4f1eb,.06,.68),
  lightGray: mat(0xd8dde3,.42,.4),
  darkGray: mat(0x4a5568,.52,.36),
  metal: mat(0xaeb8c4,.78,.26),
  darkMetal: mat(0x647080,.72,.3),
  lightMetal: mat(0xc8d0dc,.7,.3),
  chrome: mat(0xd0d6de,.88,.14),
  glass: new T.MeshPhysicalMaterial({
    color:0xc4dcf0,metalness:.08,roughness:.04,
    transparent:true,opacity:.25,side:T.DoubleSide,
    clearcoat:1,clearcoatRoughness:.02,
  }),
  glassDark: new T.MeshPhysicalMaterial({
    color:0x78909c,metalness:.12,roughness:.06,
    transparent:true,opacity:.38,side:T.DoubleSide,
  }),
  screen: new T.MeshStandardMaterial({color:0x0f172a,metalness:.6,roughness:.15,emissive:0x1e293b,emissiveIntensity:.4}),
  screenOn: new T.MeshStandardMaterial({color:0x1e293b,metalness:.5,roughness:.12,emissive:0x10b981,emissiveIntensity:.55}),
  red: mat(0xe53e3e,.32,.42),
  orange: new T.MeshStandardMaterial({color:0xea580c,metalness:.35,roughness:.38,emissive:0xea580c,emissiveIntensity:.15}),
  yellow: mat(0xeab308,.28,.48),
  blue: mat(0x2563eb,.38,.33),
  purple: mat(0x7c3aed,.33,.38),
  black: mat(0x111827,.18,.68),
  dark: mat(0x1e293b,.5,.3),
};

// ============================================================
// 几何辅助
// ============================================================
function box(p,w,h,d,m){ const msh=new T.Mesh(new T.BoxGeometry(w,h,d),m||M.white);
  if(p)msh.position.set(...p); msh.castShadow=true;msh.receiveShadow=true; return msh; }
function cyl(p,r,h,m,rx=0,ry=0,rz=0){ const msh=new T.Mesh(new T.CylinderGeometry(r,r,h,20),m||M.white);
  msh.position.set(...p); msh.rotation.set(rx,ry,rz); msh.castShadow=true;msh.receiveShadow=true; return msh; }
function sph(p,r,m){ const msh=new T.Mesh(new T.SphereGeometry(r,16,16),m||M.white);
  msh.position.set(...p); msh.castShadow=true; return msh; }
function torus(p,r,t,m,rx=0,ry=0,rz=0){ const msh=new T.Mesh(new T.TorusGeometry(r,t,12,24),m||M.metal);
  msh.position.set(...p); msh.rotation.set(rx,ry,rz); msh.castShadow=true; return msh; }
function add(g,obj){ g.add(obj); return obj; }

// ============================================================
// 设备 Builder (移植自 v4)
// ============================================================
function makeGlovebox(g){
  add(g,box([0,36,0],56,72,48,M.cream));
  const glass=add(g,new T.Mesh(new T.BoxGeometry(52,54,44,M.glass)));
  glass.position.set(0,36+27,0);
  [[0,36+54,-22],[0,36+54,22],[-26,36+27,0],[26,36+27,0],[0,36+55,0]].forEach(p=>{
    const f=p[2]===0?
      box([p[0],p[1],p[2]],p[2]===0?1:52,p[2]===0?1:1,p[2]===0?44:1,M.darkMetal):
      box([p[0],p[1],p[2]],p[0]===0?1:52,1,p[1]===0?1:44,M.darkMetal);
    g.add(f);
  });
  [-1,1].forEach(s=>add(g,torus([s*16,36+22,23],7,2,M.chrome,Math.PI/2,0,0)));
  add(g,box([18,36+58,0],28,8,22,M.white));
  add(g,box([18,36+61,0],22,4,14,M.screenOn));
  [-1,1].forEach(s=>add(g,cyl([s*38,30,0],4,32,M.lightGray)));
}
function makeTubeFurnace(g){
  add(g,box([0,10,-8],96,20,34,M.darkMetal));
  const body=cyl([0,30,0],16,76,M.cream,0,0,Math.PI/2);
  body.castShadow=true;body.receiveShadow=true;g.add(body);
  [-1,1].forEach(s=>{ add(g,cyl([s*40,30,0],18,4,M.chrome,0,0,Math.PI/2));
    add(g,cyl([s*43,30,0],8,2,M.glass,0,0,Math.PI/2));
  });
  for(let i=-4;i<=4;i++) add(g,torus([i*9,30,0],2.2,.8,M.orange,Math.PI/2,0,0));
  add(g,box([50,30,-10],20,24,18,M.white));
  add(g,box([50,36,-10],16,10,12,M.screenOn));
  add(g,cyl([42,48,0],1.2,28,M.metal));
}
function makeMuffle(g){
  add(g,box([0,25,0],52,50,44,M.cream));
  add(g,box([0,22,23],38,34,2,M.darkMetal));
  add(g,box([0,26,24.5],24,18,1,M.screen));
  add(g,cyl([14,22,26],1.5,18,M.chrome,0,Math.PI/2,0));
  add(g,cyl([0,53,0],6,26,M.darkMetal));
  add(g,box([0,51,0],32,4,32,M.darkMetal));
  add(g,box([28,20,0],14,32,26,M.white));
  add(g,box([28,28,0],10,12,18,M.screenOn));
  add(g,box([28,19,0],8,2,14,M.yellow));
  add(g,sph([28,38,0],2,M.red));
}
function makeBalance(g){
  add(g,box([0,2,0],30,4,24,M.darkMetal));
  add(g,box([0,14,0],26,16,20,M.white));
  const shield=add(g,new T.Mesh(new T.BoxGeometry(24,14,18,M.glass)));
  shield.position.set(0,14+7,0);
  add(g,box([0,14+14,0],24,1,18,M.chrome));
  add(g,cyl([0,16,0],7,.6,M.chrome));
  add(g,box([0,8,10],18,6,1,M.screenOn));
  add(g,box([8,16,10],3,3,1,M.yellow));
}
function makeCentrifuge(g){
  add(g,box([0,15,0],32,30,28,M.darkMetal));
  add(g,cyl([0,31,0],14,2.5,M.chrome));
  add(g,cyl([0,33,0],2.5,4,M.chrome));
  add(g,box([0,18,15],20,10,1,M.screenOn));
  [0,1,2,3].forEach(i=>add(g,cyl([-7+i*5,10,15],1.2,.6,M.chrome,0,Math.PI/2,0)));
  add(g,cyl([0,8,15],2.5,2,M.chrome,0,Math.PI/2,0));
}
function makeReactor(g){
  const chamber=cyl([0,30,0],20,52,M.glass);
  chamber.castShadow=false;g.add(chamber);
  [0,1,2].forEach(i=>add(g,torus([0,15+i*21,0],20,1.2,M.chrome,Math.PI/2,0,0)));
  add(g,box([0,57,0],48,4,48,M.chrome));
  for(let i=0;i<4;i++){ const a=i*Math.PI/2;
    add(g,cyl([Math.cos(a)*20,62,Math.sin(a)*20],2.5,8,M.darkMetal));
  }
  add(g,box([0,8,0],44,14,44,M.white));
  add(g,box([0,16,0],36,6,36,M.cream));
  add(g,box([28,14,22],18,22,14,M.darkMetal));
  add(g,box([28,20,22],14,8,1,M.screenOn));
}
function makeLightSource(g){
  add(g,box([0,3,0],34,6,34,M.darkMetal));
  add(g,cyl([0,24,0],12,38,M.lightGray));
  const refl=add(g,new T.Mesh(new T.ConeGeometry(14,10,16,1,true),
    new T.MeshStandardMaterial({color:0xffffff,metalness:.7,roughness:.2,side:T.DoubleSide})));
  refl.position.set(0,44,0);g.add(refl);
  const bulb=sph([0,40,0],5,
    new T.MeshStandardMaterial({color:0xfffbeb,emissive:0xfffbeb,emissiveIntensity:2}));
  g.add(bulb);
  add(g,box([0,11,22],22,20,18,M.white));
  add(g,box([0,16,30],16,8,1,M.screenOn));
}
function makeGasFeed(g){
  add(g,box([0,17,0],34,34,26,M.cream));
  [-1,0,1].forEach((s,i)=>add(g,cyl([-10+s*10,28,-14],6.5,50,[M.lightGray,M.darkMetal,M.lightMetal][i])));
  [-1,0,1].forEach(s=>add(g,cyl([-10+s*10,55,-14],2.5,5,M.darkMetal)));
  for(let i=0;i<4;i++){
    add(g,box([0,12+i*7,0],24,5,20,M.lightGray));
    add(g,box([0,12+i*7+.5,9],18,3,1,M.screen));
  }
  [-1,0,1].forEach(s=>add(g,cyl([-10+s*10,18,-7],.8,18,M.metal)));
}
function makeGC(g){
  add(g,box([0,25,0],42,50,38,M.white));
  add(g,box([-8,56,0],24,16,22,M.lightGray));
  add(g,cyl([-8,64,0],3.5,10,M.darkMetal));
  add(g,box([8,32,0],28,32,24,M.cream));
  add(g,box([8,32,12],24,24,1,M.lightGray));
  add(g,cyl([8,32,13],1,18,M.chrome,0,Math.PI/2,0));
  add(g,box([26,30,0],14,38,28,M.darkMetal));
  add(g,box([-12,38,19],20,12,1,M.screenOn));
  add(g,cyl([-24,52,0],1.8,5,M.metal,0,Math.PI/2,0));
}
function makeMS(g){
  add(g,box([0,30,0],40,60,38,M.white));
  add(g,cyl([0,68,0],9,22,M.darkMetal));
  add(g,box([0,40,19],24,16,1,M.screenOn));
  [0,1,2].forEach(i=>add(g,cyl([-10+i*10,22,19],2,2,M.chrome,0,Math.PI/2,0)));
  for(let i=0;i<4;i++) add(g,box([0,42+i*3,-19],26,.6,1,M.black));
  add(g,sph([16,54,19],1.2,M.yellow));
}
function makeXRD(g){
  add(g,box([0,7,0],80,14,56,M.darkMetal));
  add(g,cyl([0,20,0],9,10,M.chrome));
  add(g,box([-30,18,0],40,8,8,M.darkMetal));
  add(g,cyl([-52,18,0],6,16,M.lightGray,0,0,Math.PI/2));
  add(g,box([30,18,0],40,8,8,M.darkMetal));
  add(g,box([52,18,0],12,12,12,M.cream));
  add(g,cyl([0,27,0],5,1.5,M.chrome));
  add(g,box([34,7,24],18,14,8,M.white));
  add(g,box([34,11,24],14,8,1,M.screenOn));
}
function makeDRIFTS(g){
  add(g,box([0,20,0],40,40,32,M.cream));
  const dome=add(g,new T.Mesh(
    new T.SphereGeometry(14,20,12,0,Math.PI*2,0,Math.PI/2),
    M.lightGray));
  dome.position.set(0,40,0);dome.castShadow=true;g.add(dome);
  add(g,new T.Mesh(new T.CircleGeometry(10,20),
    new T.MeshStandardMaterial({color:0x1e293b,emissive:0x10b981,emissiveIntensity:.3}))).position.set(0,52,0);
  g.children[g.children.length-1].rotation.x=-Math.PI/2;
  [-1,1].forEach(s=>add(g,cyl([s*10,52,0],1.2,12,M.metal)));
  add(g,box([0,26,17],22,12,1,M.screenOn));
  [-1,1].forEach(s=>add(g,cyl([s*10,14,17],1.5,2,M.chrome,0,Math.PI/2,0)));
}
function makeTEM(g){
  add(g,box([0,7,0],44,14,44,M.darkMetal));
  add(g,cyl([0,50,0],12,74,M.cream));
  add(g,box([0,94,0],24,20,24,M.darkMetal));
  add(g,box([0,32,0],30,10,30,M.darkMetal));
  add(g,box([0,10,0],34,20,34,M.darkMetal));
  add(g,box([32,60,8],20,14,1,M.screenOn));
  add(g,box([32,44,8],20,14,1,M.screenOn));
  add(g,box([32,12,8],32,20,26,M.white));
  add(g,box([32,24,5],24,1.5,12,M.darkMetal));
}
function makeOven(g){
  add(g,box([0,19,0],38,38,30,M.cream));
  add(g,box([0,16,16],28,26,1,M.darkMetal));
  add(g,box([0,18,16.5],18,14,1,M.screen));
  add(g,cyl([10,16,17],1.5,18,M.chrome,0,Math.PI/2,0));
  add(g,box([0,40,0],26,3,24,M.darkMetal));
  add(g,box([12,28,16],10,8,1,M.screenOn));
}
function makeVacuumOven(g){
  add(g,box([0,20,0],40,40,32,M.darkMetal));
  add(g,cyl([0,26,16.5],7,2,M.glass,0,Math.PI/2,0));
  add(g,torus([0,26,16.5],8,1.2,M.chrome,Math.PI/2,0,0));
  add(g,cyl([0,14,16.5],1.8,24,M.chrome,0,Math.PI/2,0));
  add(g,cyl([-14,30,16.5],3,1,
    new T.MeshStandardMaterial({color:0xfef3c7,emissive:0xfbbf24,emissiveIntensity:.5}),0,Math.PI/2,0));
  add(g,box([14,28,16.5],14,8,1,M.screenOn));
  add(g,cyl([0,44,-12],2.5,8,M.darkMetal));
}
function makeUltrasonic(g){
  add(g,box([0,8,0],30,16,24,M.lightGray));
  add(g,box([0,10,0],24,12,18,M.screen));
  add(g,box([0,17,0],26,1,20,M.chrome));
  add(g,box([18,8,0],16,16,6,M.white));
  add(g,box([18,12,3],10,6,1,M.screenOn));
  add(g,cyl([18,6,3],1.5,2,M.chrome,0,Math.PI/2,0));
}
function makeStirrer(g){
  add(g,box([0,6,0],24,12,18,M.cream));
  add(g,cyl([0,13,0],9,.6,M.chrome));
  const bk=add(g,new T.Mesh(new T.CylinderGeometry(4.5,4.5,9,16,1,true),M.glass));
  bk.position.set(0,17.5,0);
  add(g,box([0,14.5,0],5.5,.8,.8,M.white));
  add(g,box([0,8,9],12,5,1,M.screenOn));
  add(g,cyl([8,6,9],1.5,2,M.chrome,0,Math.PI/2,0));
}
function makePipette(g){
  add(g,box([0,3,0],26,6,20,M.darkMetal));
  add(g,box([0,18,0],8,30,8,M.lightGray));
  add(g,box([0,32,0],22,4,4,M.lightGray));
  const tip=add(g,new T.Mesh(new T.ConeGeometry(2.5,10,12),M.white));
  tip.position.set(0,25,0);tip.rotation.x=Math.PI;
  add(g,box([0,1,0],22,2,16,M.cream));
  for(let i=0;i<4;i++)for(let j=0;j<6;j++){
    const t=add(g,new T.Mesh(new T.ConeGeometry(.6,3,6),M.glass));
    t.position.set(-8+i*5.5,3.5,-12+j*4);t.rotation.x=Math.PI;
  }
}
function makeIceBath(g){
  add(g,box([0,8,0],30,16,24,M.lightGray));
  add(g,box([0,10,0],26,12,18,
    new T.MeshStandardMaterial({color:0x60a5fa,transparent:true,opacity:.45})));
  [-1,1].forEach(s=>add(g,cyl([s*11,22,0],1,14,M.metal)));
  add(g,box([18,9,0],16,18,12,M.white));
  add(g,box([18,12,6],10,6,1,M.screenOn));
  add(g,sph([18,19,0],1.2,new T.MeshStandardMaterial({color:0x3b82f6,emissive:0x3b82f6,emissiveIntensity:.8})));
}
function makeSpray(g){
  add(g,box([0,5,0],32,10,26,M.darkMetal));
  add(g,box([0,28,0],10,32,8,M.lightGray));
  add(g,new T.Mesh(new T.ConeGeometry(6,12,12),M.darkMetal)).position.set(0,46,0);
  add(g,sph([0,52,0],9,new T.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.18})));
  add(g,box([0,11,0],24,1,20,M.cream));
  add(g,box([18,7,0],16,14,10,M.white));
  add(g,box([18,10,5],10,6,1,M.screenOn));
}
function makeIRLamp(g){
  add(g,box([0,8,0],26,16,20,M.cream));
  const arm=box([0,26,0],4,20,4,M.lightGray); g.add(arm);
  const head=cyl([0,40,0],9,10,M.darkMetal); g.add(head);
  add(g,sph([0,37,0],4.5,new T.MeshStandardMaterial({color:0xef4444,emissive:0xef4444,emissiveIntensity:1.3})));
  add(g,sph([0,18,0],2,M.darkMetal));
}
function makeLibrary(g){
  add(g,box([0,30,0],64,60,38,M.white));
  for(let i=0;i<4;i++) add(g,box([0,8+i*13,19],54,.6,1.5,M.darkMetal));
  for(let i=0;i<4;i++)for(let j=0;j<10;j++){
    const b=box([-24+j*5,8+i*13+3,19],3,9,.6,[M.blue,M.red,M.yellow,M.cream][(i+j)%4]);
    g.add(b);
  }
  add(g,box([0,61,19],54,3,3,M.lightGray));
  add(g,sph([-24,63,21],1.5,M.yellow));
}
function makeServerRack(g){
  add(g,box([0,35,0],54,70,38,M.dark));
  for(let i=0;i<8;i++){
    add(g,box([0,6+i*7.5,0],48,5,32,M.darkMetal));
    add(g,box([0,7+i*7.5,16],44,1,1,M.lightGray));
    [-1,1].forEach(s=>{
      const led=sph([s*4,7+i*7.5,17],.6,i%2===0?M.screenOn:M.yellow);
      led.userData.blink=i%2===0; g.add(led);
    });
  }
  add(g,box([0,67,17],48,2,2,M.blue));
  for(let i=0;i<5;i++) add(g,box([26,35,0],1,30,3,M.black));
}
function makeRobotStation(g){
  add(g,box([0,3,0],54,6,44,M.darkMetal));
  add(g,box([0,6,0],34,3,28,M.cream));
  for(let i=0;i<4;i++)for(let j=0;j<6;j++)
    add(g,cyl([-12+i*8,9,-12+j*4],1.2,5,M.glass));
}
function makeSpectro(g){
  add(g,box([0,14,0],34,28,24,M.cream));
  add(g,box([-8,14,12],12,10,6,M.lightGray));
  add(g,box([8,16,12],18,10,1,M.screenOn));
  [0,1,2].forEach(i=>add(g,cyl([-10,8-i*2,12],1,1,M.chrome,0,Math.PI/2,0)));
  add(g,sph([10,26,12],1,M.yellow));
}
function makeBET(g){
  add(g,box([0,13,0],30,26,22,M.cream));
  for(let i=0;i<3;i++) add(g,cyl([-7+i*7,26,-6],2,18,M.glass));
  add(g,cyl([0,5,-6],5,10,M.lightGray));
  add(g,box([0,14,11],10,6,1,M.screenOn));
}
function makeXPS(g){
  add(g,box([0,16,0],38,32,28,M.cream));
  add(g,cyl([0,26,0],10,10,M.darkMetal));
  const arm=box([-8,24,0],20,5,5,M.darkMetal); arm.rotation.z=Math.PI/6; g.add(arm);
  add(g,box([-24,32,0],10,12,10,M.cream));
  add(g,box([0,20,14],18,8,1,M.screenOn));
}

// ===== GN 工站专用设备模型（workstation/GN）=====
// 9320 移液工作站：96 通道移液核心 + X/Y 移载模组 + 夹爪 + 96 孔板
function makePRCXI(g){
  add(g,box([0,4,0],56,8,44,M.darkMetal));
  add(g,box([0,26,-18],56,40,4,M.lightGray));
  [-1,1].forEach(s=>add(g,box([s*26,34,0],5,60,5,M.metal)));
  add(g,box([0,62,0],58,5,5,M.metal));
  add(g,box([0,58,0],16,10,12,M.lightMetal));
  add(g,box([0,48,0],22,12,10,M.chrome));
  for(let i=0;i<12;i++)for(let j=0;j<8;j++){
    const t=add(g,new T.Mesh(new T.ConeGeometry(.9,4,6),M.white));
    t.position.set(-11+i*2,41,-7+j*2);t.rotation.x=Math.PI;
  }
  add(g,box([0,10,-6],40,3,28,M.cream));
  add(g,box([0,20,-19],18,10,1,M.screenOn));
}
// 离心管液体处理系统：1+8 通道 + 开盖/关盖 + 恒温模块 + 双层超声
function makeTubeHandler(g){
  add(g,box([0,4,0],60,8,46,M.darkMetal));
  [-1,1].forEach(s=>add(g,box([s*28,36,0],5,64,5,M.metal)));
  add(g,box([0,66,0],62,5,5,M.metal));
  add(g,box([0,62,0],14,9,11,M.lightMetal));
  add(g,box([0,52,0],20,10,9,M.chrome));
  for(let i=0;i<8;i++){
    const t=add(g,new T.Mesh(new T.ConeGeometry(1.2,5,8),M.white));
    t.position.set(-7+i*2,45.5,0);t.rotation.x=Math.PI;
  }
  add(g,cyl([10,48,0],1.2,10,M.chrome));
  add(g,box([-16,12,10],16,16,16,M.lightGray));
  add(g,box([-16,12,-10],16,16,16,M.lightGray));
  add(g,box([14,10,12],18,12,14,M.blue));
  add(g,box([0,22,-21],16,8,1,M.screenOn));
}
// 9320 液体处理工作站：吸放液 + 震荡加样 + 温控
function makeLiquidHandler(g){
  add(g,box([0,4,0],62,8,48,M.darkMetal));
  [-1,1].forEach(s=>add(g,box([s*28,34,0],5,60,5,M.metal)));
  add(g,box([0,62,0],64,5,5,M.metal));
  add(g,box([0,58,0],16,10,12,M.lightMetal));
  // 移液枪头 + 液柱 + 液滴
  add(g,box([0,46,0],6,12,6,M.chrome));
  add(g,cyl([0,40,0],2,6,M.chrome));
  add(g,new T.Mesh(new T.ConeGeometry(2,6,8),M.blue)).position.set(0,34,0);
  // 温控模块（加热/冷却块）
  add(g,box([-18,12,12],16,16,16,M.blue));
  add(g,box([-18,12,-12],16,16,16,M.blue));
  // 震荡加样台
  add(g,box([16,11,0],20,6,20,M.cream));
  // 屏幕
  add(g,box([0,22,-21],16,8,1,M.screenOn));
}
// 快速载具更换模块：接料工位 + 顶锥 + 下压器 + 96 孔金属反应板
function makeQuickChange(g){
  add(g,box([0,4,0],46,8,40,M.darkMetal));
  [-1,1].forEach(s=>add(g,box([s*20,30,-14],4,52,4,M.metal)));
  add(g,box([0,56,-14],44,4,4,M.metal));
  add(g,cyl([0,44,-14],3,16,M.chrome));
  add(g,box([0,34,-14],30,4,26,M.lightMetal));
  add(g,box([0,10,0],36,4,30,M.cream));
  for(let i=0;i<4;i++)for(let j=0;j<6;j++)
    add(g,cyl([-12+i*8,7,-10+j*4],1,4,M.chrome));
  add(g,box([0,20,-19],14,7,1,M.screenOn));
}
// 锁紧机构：双夹爪 + 螺丝刀 + 金属盖 + 96 孔板缓存位
function makeLockMech(g){
  add(g,box([0,4,0],44,8,38,M.darkMetal));
  add(g,box([0,30,-16],10,52,8,M.metal));
  add(g,box([0,54,-10],26,5,6,M.metal));
  [-1,1].forEach(s=>{
    add(g,box([s*9,46,-8],4,14,4,M.chrome));
    add(g,box([s*9,38,-8],5,5,7,M.darkMetal));
  });
  add(g,cyl([0,44,-2],1.6,12,M.chrome));
  add(g,box([0,10,4],34,4,28,M.cream));
  add(g,box([0,14,4],34,2,28,M.lightMetal));
  add(g,box([-16,12,-14],12,16,12,M.lightGray));
  add(g,box([0,22,-19],12,6,1,M.screenOn));
}

// ChemWorld type → v4 builder 映射
const BUILDERS={
  // ChemWorld 2D type 名 → v4 builder
  tube: makeTubeHandler, quick: makeQuickChange, lock: makeLockMech, system: makeServerRack, stack: makeLibrary, liquid: makeLiquidHandler,
  shelf: makeLibrary,
  glove: makeGlovebox,
  server: makeServerRack,
  robot: makeRobotStation,
  xrd: makeXRD,
  balance: makeBalance,
  sonic: makeUltrasonic,
  stir: makeStirrer,
  furnace: makeMuffle,
  voven: makeVacuumOven,
  gc: makeGC,
  ms: makeMS,
  drifts: makeDRIFTS,
  uvvis: makeSpectro,
  atr: makeSpectro,
  fluor: makeSpectro,
  lifetime: makeSpectro,
  bet: makeBET,
  tem: makeTEM,
  synch: makeSpectro,
  photocurr: makeSpectro,
  xps: makeXPS,
  gas: makeGasFeed,
  lamp: makeLightSource,
  reactor: makeReactor,
  centri: makeCentrifuge,
  pipette: makePipette,
  icebath: makeIceBath,
  irlamb: makeIRLamp,
  oven: makeOven,
  spray: makeSpray,
  // 也兼容 v4 原生 type 名
  library: makeLibrary, glovebox: makeGlovebox, server_rack: makeServerRack,
  robot_station: makeRobotStation, ultrasonic: makeUltrasonic, stirrer: makeStirrer,
  muffle: makeMuffle, tube_furnace: makeTubeFurnace, vacuum_oven: makeVacuumOven,
  light_source: makeLightSource, gas_feed: makeGasFeed, centrifuge: makeCentrifuge,
  ice_bath: makeIceBath, ir_lamp: makeIRLamp, spectro: makeSpectro,
};

const SIZE_TABLE={
  quick:[50,45],lock:[46,40],system:[60,50],stack:[70,50],liquid:[62,48],
  glovebox:[70,60],glove:[70,60],balance:[35,30],ultrasonic:[40,30],sonic:[40,30],stirrer:[30,25],stir:[30,25],
  muffle:[60,50],furnace:[60,50],tube_furnace:[110,40],tube:[110,40],vacuum_oven:[50,40],voven:[50,40],pipette:[30,25],
  ice_bath:[40,30],icebath:[40,30],spray:[40,30],reactor:[55,55],light_source:[40,40],lamp:[40,40],
  gas_feed:[40,60],gas:[40,60],xrd:[90,60],gc:[50,45],ms:[50,45],drifts:[50,45],
  uvvis:[40,35],atr:[40,35],fluor:[40,35],lifetime:[40,35],synch:[50,40],photocurr:[40,35],
  pc:[40,35],tem:[55,55],bet:[40,35],xps:[50,40],centrifuge:[40,35],centri:[40,35],
  ir_lamp:[35,30],irlamb:[35,30],oven:[50,40],library:[70,50],shelf:[70,50],
  server_rack:[60,50],server:[60,50],robot_station:[60,50],robot:[60,50],spectro:[40,35],
};
function getSize(t){ return SIZE_TABLE[t]||[40,35]; }

// ============================================================
// 真实设备模型（glb）
// 有登记的走模型，没有的继续用上面的程序化几何体兜底。
// 模型规范见 README：Y 轴向上、底面中心为原点、正面朝 +Z。
// ============================================================
const MODEL_FILES={
  // 页面从网站根路径打开，相对 models/ 会请求到 /models/ 并 404。文件在 /static/models/。
  oven:'/static/models/oven.glb',
  lock:'/static/models/lock-d366.glb?v=20261204a',
  quick:'/static/models/quick-d366.glb?v=20261204a',
  // 离心机模型暂缺，继续用程序化几何体
  vacuum:'/static/models/vacuum.glb',
  liquid:'/static/models/liquid.glb?v=20261203b',
  tube:'/static/models/tube.glb',
  stack:'/static/models/stack.glb',
  solid:'/static/models/solid.glb',
  robot:'/static/models/robot.glb',
};
function modelFileFor(key, type){
  // 光催化总览里管式炉/烘箱/样品架和 510 工站撞了同名键，不能按键套工站模型。
  // 这一页只给 gn_ 前缀的 510 设备上真实模型。
  const photo = (typeof window!=='undefined' && window.PAGE_CONFIG && window.PAGE_CONFIG.theme==='photo');
  if(photo){
    const map={
      gn_oven:'oven', gn_lock:'lock', gn_quick:'quick', gn_vacuum:'vacuum',
      gn_liquid:'liquid', gn_tube:'tube', gn_stack:'stack', gn_solid:'solid', gn_robot:'robot'
    };
    const k=map[key];
    return k && MODEL_FILES[k] ? MODEL_FILES[k] : null;
  }
  return MODEL_FILES[key] || MODEL_FILES[type] || null;
}
// 在统一的「源 Z 为高度」之上，个别设备的门/底面/正背面还偏着。
// 烘箱、真空烘箱：门在顶上 → 绕 X 转 90°，门朝 +Z。
// 离心管液体处理、机械臂：底面朝前 → 绕 X 转 90°，底面落地。
// 换载具：底面在左侧 → 绕 Z 转 90°，底面落地。
// 9320：背面朝前 → 绕 Y 转 180°。
const MODEL_POSE={
  oven:[Math.PI/2,0,0],
  vacuum:[Math.PI/2,0,0],
  tube:[Math.PI/2,0,0],
  robot:[Math.PI/2,0,0],
  quick:[0,0,Math.PI/2],
  liquid:[0,Math.PI,0],
};

const LABEL_HEIGHT={
  quick:64,lock:62,system:95,stack:85,liquid:60,
  glovebox:95,glove:95,balance:45,ultrasonic:40,sonic:40,stirrer:35,stir:35,muffle:75,furnace:75,
  tube_furnace:85,tube:85,vacuum_oven:70,voven:70,pipette:55,ice_bath:45,icebath:45,spray:60,
  reactor:90,light_source:70,lamp:70,gas_feed:65,gas:65,xrd:55,gc:65,ms:80,drifts:70,
  uvvis:50,atr:50,fluor:50,lifetime:50,synch:60,photocurr:50,pc:50,tem:105,bet:50,xps:65,
  centrifuge:55,centri:55,ir_lamp:55,irlamb:55,oven:60,library:85,shelf:85,server_rack:95,
  server:95,robot_station:75,robot:75,spectro:50,
};
function getLabelHeight(t){ return LABEL_HEIGHT[t]||55; }

// ============================================================
// World3D 类
// ============================================================
class World3D {
  constructor(){
    this.scene=null; this.camera=null; this.renderer=null; this.cssRenderer=null; this.controls=null;
    this.robotGroup=null; this.robotLabel=null;
    this.roomZones=null; this._patrolState=null;
    this.deviceGroups={}; this.deviceLabels={}; this.groupLabels=[];
    this.clock=new T.Clock();
    this.animState={phase:'idle',faceDev:null};
    this.selectedKey=null;
    this.disposed=false;
    this._resizeHandler=null;
    this._clickHandler=null;
    this._hoverHandler=null;
    this._raycaster=new T.Raycaster();
    this._mouse=new T.Vector2();
    // 真实模型加载器（THREE.GLTFLoader 由页面先加载；没有就退回几何体）
    this._gltfLoader = (T.GLTFLoader) ? new T.GLTFLoader() : null;
    if(this._gltfLoader && T.DRACOLoader){
      try{
        const dl=new T.DRACOLoader();
        dl.setDecoderPath('assets/vendor/draco/');
        this._gltfLoader.setDRACOLoader(dl);
      }catch(e){ console.warn('[world3d] DRACOLoader 初始化失败', e); }
    }
    if(!this._gltfLoader) console.warn('[world3d] GLTFLoader 未加载，设备使用程序化几何体');
    // 缓存上一次 char 逻辑坐标→3D 位置，避免每帧重算
    this._lastCharX=null; this._lastCharY=null;
    // 回调：点击设备时通知 app.js
    this.onDeviceClick=null;
  }

  // 2D 分数坐标 (x,y ∈ 0~1) → 3D 世界坐标 (x, z)
  // photo 总览：3 层楼式大画布（宽 1180，高 CV_H*820）；gn 产线：原 560×760
  _mapX(x){ return (x-0.5)*(this.isPhoto?1180:560); }
  _mapZ(y){ return (y-0.5)*(this.isPhoto?820:760); }

  init(container, devices, options){
    options=options||{};
    this.devices=devices;
    this.fullLab = options.fullLab !== false; // 默认 fullLab=true
    // 布局模式：photo 总览（43 台分区大画布 + 拖拽平移） vs gn 产线（原 5 页 11 台小布局）
    const PC = (typeof window!=='undefined' && window.PAGE_CONFIG) ? window.PAGE_CONFIG : null;
    this.isPhoto = !!(PC && PC.theme==='photo');
    // 总览-510、实验页与工作流仿真空间用同一套两行排布（前排机械臂，后排其余设备）
    if(!this.lineOrder && !this.isPhoto && PC && (PC.page==='index' || PC.page==='lab')){
      this.lineOrder=['oven','lock','quick','centrifuge','vacuum','liquid','tube','stack','solid','robot','system'];
    }

    const w=container.clientWidth||window.innerWidth;
    const h=container.clientHeight||window.innerHeight;

    this.scene=new T.Scene();
    this.scene.background=new T.Color(0xeaeef3);
    // 雾距离要跟产线长度匹配：产线拉长后原来的 600~1500 会把远端设备冲成白色
    const fogScale = this.lineOrder && this.lineOrder.length ? 3.2 : 1;
    this.scene.fog=new T.Fog(0xeaeef3,600*fogScale,1500*fogScale);

    const aspect=w/h, frustumSize=this.isPhoto?700:640;
    this.camera=new T.OrthographicCamera(frustumSize*aspect/-2,frustumSize*aspect/2,frustumSize/2,frustumSize/-2,1,2500);
    if(this.isPhoto){ this.camera.position.set(620,560,640); this.camera.lookAt(0,0,450); this.camera.zoom=1.0; }
    else { this.camera.position.set(520,480,520); this.camera.lookAt(0,0,80); }

    // 仿真窗口经常只有几百像素。软阴影和视网膜 2 倍像素会把整机拖死，这里按 1 倍画，关掉阴影贴图。
    this._pixelCap=1;
    this._renderActive=true;
    this._resizeContainer=container;
    this.renderer=new T.WebGLRenderer({
      antialias:false, alpha:false, stencil:false, powerPreference:'low-power'
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w,h);
    this.renderer.shadowMap.enabled=false;
    this.renderer.toneMapping=T.ACESFilmicToneMapping; this.renderer.toneMappingExposure=1.05;
    this.renderer.outputEncoding=T.sRGBEncoding;
    container.appendChild(this.renderer.domElement);

    // CSS2D 标签层
    if(T.CSS2DRenderer){
      this.cssRenderer=new T.CSS2DRenderer();
      this.cssRenderer.setSize(w,h);
      this.cssRenderer.domElement.className='css2d-layer';
      this.cssRenderer.domElement.style.position='absolute';
      this.cssRenderer.domElement.style.top='0'; this.cssRenderer.domElement.style.left='0';
      this.cssRenderer.domElement.style.pointerEvents='none';
      container.appendChild(this.cssRenderer.domElement);
    }

    if(T.OrbitControls){
      this.controls=new T.OrbitControls(this.camera,this.renderer.domElement);
      this.controls.enableDamping=true; this.controls.dampingFactor=.08;
      this.controls.maxPolarAngle=Math.PI/2.05;
      this.controls.minZoom = (this.lineOrder && this.lineOrder.length) ? 0.02 : (this.isPhoto ? .28 : .25);
      this.controls.maxZoom = this.isPhoto ? 6 : 16;
      this.controls.dollySpeed = this.isPhoto ? .5 : 1;
      this.controls.target.set(0,0, this.isPhoto ? 450 : 80);
      if(this.isPhoto){
        // 光催化总览：左键拖拽平移画布（看全 43 台），右键旋转视角，滚轮缩放
        this.controls.mouseButtons = { LEFT: T.MOUSE.PAN, MIDDLE: T.MOUSE.DOLLY, RIGHT: T.MOUSE.ROTATE };
        this.controls.touches = { ONE: T.TOUCH.PAN, TWO: T.TOUCH.DOLLY_ROTATE };
      }
    }

    // 灯光
    this.scene.add(new T.AmbientLight(0xfff5e6,.5));
    this.scene.add(new T.HemisphereLight(0xffffff,0xc8d4e8,.4));
    const key=new T.DirectionalLight(0xfff0d6,.75);
    key.position.set(400,550,350);
    this.scene.add(key);
    const rim=new T.DirectionalLight(0xbfdbfe,.35);
    rim.position.set(-320,320,-250); this.scene.add(rim);
    const fill=new T.DirectionalLight(0xffe4b5,.2);
    fill.position.set(0,200,400); this.scene.add(fill);

    this._buildLab();
    this._buildAllDevices();
    this._buildRooms();
    this._buildGroupLabels();
    this._buildRobot();
    this._setupInteraction();
    // 有产线顺序就立刻排一次（没模型的先用占位宽度），模型到货后再精排
    if(this.lineOrder && this.lineOrder.length) this._lineUpDevices();
    // 光催化总览仍是三层楼；只有 510 工站在自己的房间里收成一小块两行
    if(this.isPhoto) this._packGnStation();

    this._resizeHandler=()=>this._onResize(container);
    window.addEventListener('resize', this._resizeHandler);

    this._animateBound=()=>this._animate();
    this._rafId=requestAnimationFrame(this._animateBound);
  }

  _buildLab(){
    const scene=this.scene;
    // 先清掉上一轮的环境（地面/网格/玻璃房），它们都带 userData._env 标记
    if(this._envObjects && this._envObjects.length){
      this._envObjects.forEach(function(o){
        if(o.parent) o.parent.remove(o);
        if(o.geometry) o.geometry.dispose();
      });
    }
    this._envObjects=[];
    const self=this;
    const keep=function(o){ self._envObjects.push(o); return o; };

    // 地面尺寸：photo 总览（3 层楼式）vs 产线模式
    const isLine = !!(this.lineOrder && this.lineOrder.length);
    const DW = isLine ? (this.labW || 1600) : (this.isPhoto ? 1180 : 580);
    const DZ = isLine ? (this.labD || 520) : (this.isPhoto ? 2480 : 780);
    const ZC = isLine ? 0 : (this.isPhoto ? 10 : 0);
    const floor=new T.Mesh(new T.PlaneGeometry(DW,DZ,28, this.isPhoto?80:28),
      new T.MeshStandardMaterial({color:0xeef0f3,roughness:.78,metalness:.06}));
    floor.rotation.x=-Math.PI/2; floor.position.z=ZC; floor.receiveShadow=true; scene.add(keep(floor));

    const aisle=new T.Mesh(new T.PlaneGeometry(isLine?DW:160,DZ),
      new T.MeshStandardMaterial({color:0xf5f6f8,roughness:.7,metalness:.04}));
    aisle.rotation.x=-Math.PI/2; aisle.position.set(0,.6,ZC); aisle.receiveShadow=true; scene.add(keep(aisle));

    // 网格
    const gridMat=new T.LineBasicMaterial({color:0xb8c2d0,transparent:true,opacity:.25});
    const xMin=this.isPhoto?-590:(isLine?-DW/2:-290), xMax=this.isPhoto?590:(isLine?DW/2:290);
    const xStep=this.isPhoto?98:(isLine?80:52);
    const zMin=this.isPhoto?-1230:(isLine?-DZ/2:-390), zMax=this.isPhoto?1250:(isLine?DZ/2:390), zStep=this.isPhoto?82:(isLine?60:52);
    for(let i=xMin;i<=xMax;i+=xStep){
      const g1=new T.BufferGeometry().setFromPoints([new T.Vector3(i,.8,zMin),new T.Vector3(i,.8,zMax)]);
      scene.add(keep(new T.Line(g1,gridMat)));
    }
    for(let i=zMin;i<=zMax;i+=zStep){
      const g2=new T.BufferGeometry().setFromPoints([new T.Vector3(xMin,.8,i),new T.Vector3(xMax,.8,i)]);
      scene.add(keep(new T.Line(g2,gridMat)));
    }

    // 后墙（玻璃）+ 框架
    if(this.fullLab){
      const wallZ=zMin;
      const glassWall=new T.MeshPhysicalMaterial({color:0xc8dcf0,transparent:true,opacity:.08,metalness:.1,roughness:.02,side:T.DoubleSide,clearcoat:1,clearcoatRoughness:.01});
      const wall=new T.Mesh(new T.PlaneGeometry(DW,180),glassWall);
      wall.position.set(0,90,wallZ); scene.add(keep(wall));
      const frameMat=M.darkMetal;
      keep(add(scene,box([0,90,wallZ],DW,3,2,frameMat)));
      keep(add(scene,box([0,3,wallZ],DW,3,2,frameMat)));
      keep(add(scene,box([xMin,90,wallZ],3,180,2,frameMat)));
      keep(add(scene,box([xMax,90,wallZ],3,180,2,frameMat)));
      // 窗框：产线模式按房间宽度均分
      const nWin=this.isPhoto?9:(isLine?Math.max(4,Math.round(DW/260)):4);
      const stepW=this.isPhoto?128:(isLine?DW/nWin:125);
      const winW=this.isPhoto?78:(isLine?stepW*0.62:80);
      for(let i=0;i<nWin;i++){
        const wx=(isLine?xMin:(-540))+stepW*(i+0.5);
        keep(add(scene,box([wx,90,wallZ+1.5],winW,70,1.5,frameMat)));
      }
      [-1,1].forEach(s=>{
        const sw=new T.Mesh(new T.PlaneGeometry(DZ,180),glassWall);
        sw.rotation.y=s*Math.PI/2; sw.position.set(s*DW/2,90,ZC); scene.add(keep(sw));
        keep(add(scene,box([s*DW/2,90,0],2,3,DZ,frameMat)));
        keep(add(scene,box([s*DW/2,3,0],2,3,DZ,frameMat)));
        keep(add(scene,box([s*DW/2,90,wallZ],2,180,3,frameMat)));
        keep(add(scene,box([s*DW/2,90,zMax],2,180,3,frameMat)));
      });
    }
  }

  /** 产线变长后重建地面与玻璃房：两行都要装进围栏里 */
  _resizeLabToLine(total, depth){
    if(!total) return;
    if(this.isPhoto && !(this.lineOrder && this.lineOrder.length)) return;
    const needW = total + 240;            // 两端各留约 1.7 m
    const needD = Math.max(520, (depth||200) + 280);
    const wOk = this.labW && Math.abs(this.labW - needW) < 40;
    const dOk = this.labD && Math.abs(this.labD - needD) < 40;
    if(wOk && dOk) return;
    this.labW = needW;
    this.labD = needD;
    this._buildLab();
  }

  /** 用每个零件包围盒的 8 个角，不再把装配里每个顶点变到世界坐标。 */
  _boundsOf(root){
    const bb=new T.Box3();
    let any=false;
    const corner=new T.Vector3();
    root.traverse(function(o){
      if(!o.isMesh || !o.geometry) return;
      if(!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const b=o.geometry.boundingBox;
      if(!b || b.isEmpty()) return;
      const min=b.min, max=b.max;
      for(let ix=0; ix<2; ix++){
        for(let iy=0; iy<2; iy++){
          for(let iz=0; iz<2; iz++){
            corner.set(ix?max.x:min.x, iy?max.y:min.y, iz?max.z:min.z);
            corner.applyMatrix4(o.matrixWorld);
            if(!any){ bb.min.copy(corner); bb.max.copy(corner); any=true; }
            else bb.expandByPoint(corner);
          }
        }
      }
    });
    return any ? bb : null;
  }

  // 加载真实设备模型替换掉程序化几何体。失败就留着几何体，不影响使用。
  _loadModel(key, group, url){
    if(!this._gltfLoader) return;
    const self=this;
    this._gltfLoader.load(url, function(gltf){
      if(!self._modelQueue) self._modelQueue=[];
      self._modelQueue.push({key:key, group:group, url:url, gltf:gltf});
      self._pumpModels();
    }, undefined, function(err){
      console.warn('[world3d] model load failed', key, url, err);
    });
  }

  _pumpModels(){
    if(this._modelPump || !this._modelQueue || !this._modelQueue.length) return;
    this._modelPump=true;
    const job=this._modelQueue.shift();
    const self=this;
    requestAnimationFrame(function(){
      self._modelPump=false;
      self._applyLoadedModel(job.key, job.group, job.url, job.gltf);
      if(self._modelQueue && self._modelQueue.length) self._pumpModels();
    });
  }

  _applyLoadedModel(key, group, url, gltf){
    const self=this;
    try{
        const root=gltf.scene;
        root.traverse(function(o){
          if(o.isMesh){ o.castShadow=false; o.receiveShadow=false; }
        });
        // 关键：先把模型自己的偏移抹掉，让它「底面中心 = 原点」，
        // 再挂进 group。否则后面量包围盒会把旧偏移算进去，宽度算成几百单位。
        root.position.set(0,0,0);
        root.rotation.set(0,0,0);
        root.scale.set(1,1,1);
        const poseName=(url.split('/').pop()||'').split('?')[0].replace(/\.glb$/,'');
        const pose=MODEL_POSE[key] || MODEL_POSE[poseName];
        if(pose) root.rotation.set(pose[0], pose[1], pose[2]);
        // 锁紧这份是米制装配。地轨模型自己带 69 倍缩放。其他工站已经按约 69 单位/米导出。
        // 这两份新装配是米制。换载具先绕 Z 把底面转到 +Y，再放大。
        if(key==='lock' || key==='gn_lock' || key==='quick' || key==='gn_quick') root.scale.setScalar(68.97);
        root.updateMatrixWorld(true);
        let bb=self._boundsOf(root) || new T.Box3().setFromObject(root);
        const size=bb.getSize(new T.Vector3());
        const offset={
          x:-(bb.min.x+bb.max.x)/2,
          y:-bb.min.y,
          z:-(bb.min.z+bb.max.z)/2
        };
        root.position.set(offset.x, offset.y, offset.z);
        root.updateMatrixWorld(true);

        // 把原来的几何体和平台摘掉，只留模型
        const keep=[];
        group.children.forEach(function(c){
          if(c.isCSS2DObject) return;               // 标签保留
          if(c.userData && (c.userData._plat || c.userData._shade)) return;
          keep.push(c);
        });
        keep.forEach(function(c){ group.remove(c); });
        group.add(root);
        group.userData.modelLoaded=true;
        group.userData.modelRoot=root;
        group.userData.modelSize0={x:size.x,y:size.y,z:size.z};
        group.userData.modelOffset=offset;
        group.userData.modelSize={x:size.x,y:size.y,z:size.z};
        // 平台跟着模型放大
        group.children.forEach(function(c){
          if(c.userData && c.userData._plat){
            c.geometry.dispose();
            c.geometry=new T.BoxGeometry(size.x+14,2,size.z+14);
          }
          if(c.userData && c.userData._shade){
            c.scale.set(Math.max(20, size.x*0.42), Math.max(16, size.z*0.42), 1);
          }
        });
        // 标签抬到模型顶部
        group.children.forEach(function(c){
          if(c.isCSS2DObject) c.position.set(0,size.y+16,0);
        });
        if(self.onModelLoaded) self.onModelLoaded(key, root);
        self._lineUpDevices();
        if(self.isPhoto) self._packGnStation();
    }catch(e){ console.error('[world3d] model apply failed', key, e); }
  }

  /** 设备沿 X 的占地宽度。机械臂若已拉长，用拉长后的宽度。 */
  _deviceSpan(key){
    const g=this.deviceGroups[key];
    if(!g) return [40,35];
    const ms=g.userData.modelSize;
    if(ms) return [ms.x, ms.z];
    return getSize((g.userData.device||{}).type);
  }

  /** 把六轴机械臂沿地轨方向拉到和后排一样长。只拉长度，高度和深度不变。 */
  _fitRobotLength(key, targetLen){
    const g=this.deviceGroups[key];
    if(!g || !targetLen) return;
    const root=g.userData.modelRoot;
    const base=g.userData.modelSize0;
    const off=g.userData.modelOffset;
    if(!root || !base || !base.x || !off) return;
    const sy=g.userData.modelScale||1;
    const sx=targetLen/base.x*sy;
    root.scale.set(sx, sy, sy);
    // 只拉长边。高度和深度留在原来的比例上，居中偏移跟着长边放大。
    root.position.set(off.x*(sx/sy), off.y, off.z);
    root.updateMatrixWorld(true);
    g.userData.modelSize={x:targetLen, y:base.y, z:base.z};
    g.children.forEach(function(c){
      if(c.userData && c.userData._plat){
        c.geometry.dispose();
        c.geometry=new T.BoxGeometry(targetLen+14, 2, base.z+14);
      }
    });
  }

  /** 地轨和臂身焊在同一批网格里。立柱，以及跟立柱连成一块的盖板和底座，切出来平移。沿轨道另成一块的盖板留在轨道上。 */
  /** 官方 CS616 连杆。关节原点来自 Elite 描述包 default_kinematics，轴都是各自的 Z。 */
  _cs616Chain(){
    return [
      {mesh:'shoulder', xyz:[0,0,0.1930], rpy:[0,0,0]},
      {mesh:'upperarm', xyz:[0,0,0], rpy:[Math.PI/2,0,0]},
      {mesh:'forearm', xyz:[-0.5520,0,0], rpy:[0,0,0]},
      {mesh:'wrist1', xyz:[-0.4300,0,0.1775], rpy:[0,0,0]},
      {mesh:'wrist2', xyz:[0,-0.1180,0], rpy:[Math.PI/2,0,0]},
      {mesh:'wrist3', xyz:[0,0.1103,0], rpy:[-Math.PI/2,0,0]}
    ];
  }

  /** 法兰朝外是腕部的 +Z。慧灵电爪装在这面上，两根长指左右张开。 */
  _addHitbotGripper(wrist){
    const g=new T.Group();
    g.name='hitbot';
    const bodyMat=mat(0xb9c2ca,.5,.45);
    const fingerMat=mat(0x1a1a1a,.35,.6);
    const plateMat=mat(0xc5ccd4,.72,.32);
    function put(mesh){
      mesh.castShadow=true;
      mesh.receiveShadow=true;
      g.add(mesh);
      return mesh;
    }
    const plate=put(new T.Mesh(new T.BoxGeometry(0.07,0.07,0.008), plateMat));
    plate.position.z=0.004;
    const band=put(new T.Mesh(new T.CylinderGeometry(0.036,0.036,0.012,28), M.orange));
    band.rotation.x=Math.PI/2;
    band.position.z=0.018;
    const body=put(new T.Mesh(new T.CylinderGeometry(0.032,0.028,0.11,28), bodyMat));
    body.rotation.x=Math.PI/2;
    body.position.z=0.078;
    const nose=put(new T.Mesh(new T.CylinderGeometry(0.022,0.024,0.02,20), M.metal));
    nose.rotation.x=Math.PI/2;
    nose.position.z=0.142;
    // 短的是夹爪，朝前。长的是后面的尾翼。两根平行，都在同一侧。
    // side 是左右。开合量到了之后改这两根的间距。
    function finger(side){
      const jaw=put(new T.Mesh(new T.BoxGeometry(0.09,0.016,0.012), fingerMat));
      jaw.name='hitbot-finger';
      jaw.userData.side=side;
      jaw.position.set(0.055,side*0.018,0.158);
      const tail=put(new T.Mesh(new T.BoxGeometry(0.20,0.014,0.01), fingerMat));
      tail.name='hitbot-finger';
      tail.userData.side=side;
      tail.position.set(-0.07,side*0.018,0.176);
    }
    finger(1);
    finger(-1);
    const cable=put(new T.Mesh(new T.CylinderGeometry(0.006,0.006,0.018,10), M.darkMetal));
    cable.rotation.z=Math.PI/2;
    cable.position.set(0.04,0,0.05);
    wrist.add(g);
  }

  /** 地轨上的假立柱藏掉，换成能按六个关节角转的 CS616。 */
  _bindRobotArm(){
    const g=this.deviceGroups && (this.deviceGroups.robot || this.deviceGroups.gn_robot);
    if(!g || !g.userData._carriage || g.userData._armRig || g.userData._armLoading || !this._gltfLoader) return;
    g.userData._armLoading=true;
    const self=this;
    this._gltfLoader.load('/static/models/cs616.glb?v=20261203f', function(gltf){
      try{
        const found={};
        gltf.scene.traverse(function(o){ if(o.name && !found[o.name]) found[o.name]=o; });
        const rig=new T.Group();
        rig.name='cs616';
        // ROS 的 Z 朝上。大臂几乎沿底座 +Y，转 90° 后顺着堆栈。
        // 工具 X 167 mm 偏向盒子，Y 225 mm 顺着堆栈，爪子水平斜着。
        rig.rotation.order='XYZ';
        rig.rotation.set(-Math.PI/2, 0, Math.PI/2);
        rig.scale.setScalar(68.97);
        const metal=M.metal.clone();
        function claim(node){
          if(!node) return null;
          node.traverse(function(o){
            if(o.isMesh){
              o.material=metal;
              o.castShadow=false;
              o.receiveShadow=false;
            }
          });
          return node;
        }
        const base=claim(found.base);
        if(base) rig.add(base);
        let parent=rig;
        const pivots=[];
        self._cs616Chain().forEach(function(spec){
          const pivot=new T.Group();
          pivot.position.set(spec.xyz[0], spec.xyz[1], spec.xyz[2]);
          pivot.userData.rpy=spec.rpy;
          parent.add(pivot);
          const mesh=claim(found[spec.mesh]);
          if(mesh) pivot.add(mesh);
          pivots.push(pivot);
          parent=pivot;
        });
        self._addHitbotGripper(pivots[pivots.length-1]);
        g.add(rig);
        g.userData._armRig=rig;
        g.userData._armPivots=pivots;
        const carriage=g.userData._carriage.group;
        const box=new T.Box3().setFromObject(carriage);
        const baseWorld=box.getCenter(new T.Vector3());
        baseWorld.y=box.min.y;
        const origin=new T.Vector3();
        carriage.getWorldPosition(origin);
        g.userData._armDelta=baseWorld.sub(origin);
        if(carriage) carriage.visible=false;
        // 示教原点：肘部抬起，小臂斜向工站，腕部朝下。真机数据来了再覆盖。
        const pending=g.userData._armJoints || [
          1.3859906604660857,-2.07062671120944,2.2348282967265716,
          -1.6418623324339277,-1.6046498819139035,2.887758490563823
        ];
        self.setRobotJoints(pending);
        self._placeArmRig();
      }catch(e){ console.error('[world3d] cs616', e); }
    }, undefined, function(err){
      g.userData._armLoading=false;
      console.warn('[world3d] cs616 load failed', err);
    });
  }

  _placeArmRig(){
    const g=this.deviceGroups && (this.deviceGroups.robot || this.deviceGroups.gn_robot);
    const rig=g && g.userData._armRig;
    const carriage=g && g.userData._carriage && g.userData._carriage.group;
    const delta=g && g.userData._armDelta;
    if(!rig || !carriage || !delta) return;
    const p=new T.Vector3();
    carriage.getWorldPosition(p);
    p.add(delta);
    g.worldToLocal(p);
    rig.position.copy(p);
    this._liftRailBase();
    this._syncRailBase();
    this._syncArmLabel();
  }

  /** 地轨上没被滑座带走的底座，从轨道网格里拆出来，接到机械臂上。 */
  _liftRailBase(){
    const g=this.deviceGroups && (this.deviceGroups.robot || this.deviceGroups.gn_robot);
    const root=g && g.userData.modelRoot;
    if(!g || !g.userData._armRig || !root || g.userData._railBase) return;
    let mesh=null;
    root.traverse(function(o){
      if(mesh || !o.isMesh || o.name!=='color') return;
      if(o.parent && o.parent.name==='robot-carriage') return;
      mesh=o;
    });
    const geo=mesh && mesh.geometry;
    const pos=geo && geo.attributes && geo.attributes.position;
    if(!pos) return;
    const index=geo.index ? geo.index.array : null;
    const count=index ? index.length : pos.count;
    const keep=[], lift=[];
    for(let t=0;t+2<count;t+=3){
      let hi=false;
      const tri=[0,0,0];
      for(let k=0;k<3;k++){
        const vi=index ? index[t+k] : (t+k);
        tri[k]=vi;
        if(pos.getY(vi)>0.10) hi=true;
      }
      (hi?lift:keep).push(tri[0], tri[1], tri[2]);
    }
    if(lift.length<9) return;
    const pack=function(indices){
      const map={};
      const order=[];
      const out=[];
      for(let i=0;i<indices.length;i++){
        const vi=indices[i];
        let ni=map[vi];
        if(ni===undefined){ ni=order.length; map[vi]=ni; order.push(vi); }
        out.push(ni);
      }
      const ng=new T.BufferGeometry();
      Object.keys(geo.attributes).forEach(function(name){
        const attr=geo.attributes[name];
        const item=attr.itemSize;
        const src=attr.array;
        const arr=new Float32Array(order.length*item);
        for(let i=0;i<order.length;i++){
          const b=order[i]*item;
          const d=i*item;
          for(let k=0;k<item;k++) arr[d+k]=src[b+k];
        }
        ng.setAttribute(name, new T.BufferAttribute(arr, item, attr.normalized));
      });
      ng.setIndex(out);
      ng.computeBoundingBox();
      ng.computeBoundingSphere();
      return ng;
    };
    const railGeo=pack(keep);
    const baseGeo=pack(lift);
    mesh.geometry=railGeo;
    geo.dispose();
    const base=new T.Mesh(baseGeo, mesh.material);
    base.name='rail-base';
    base.castShadow=!!mesh.castShadow;
    base.receiveShadow=!!mesh.receiveShadow;
    mesh.parent.add(base);
    g.attach(base);
    g.userData._railBase=base;
  }

  /** 底座的中心和臂的底座对齐，之后滑座走到哪，底座跟到哪。 */
  _syncRailBase(){
    const g=this.deviceGroups && (this.deviceGroups.robot || this.deviceGroups.gn_robot);
    const rig=g && g.userData._armRig;
    const base=g && g.userData._railBase;
    if(!g || !rig || !base) return;
    const box=new T.Box3().setFromObject(base);
    if(box.isEmpty()) return;
    const rigP=new T.Vector3();
    rig.getWorldPosition(rigP);
    const sx=new T.Vector3();
    g.getWorldScale(sx);
    base.position.x+=(rigP.x-(box.min.x+box.max.x)/2)/(sx.x||1);
  }

  /** 头顶的名字跟着臂走，落在当前姿态的最高点上方。 */
  _syncArmLabel(){
    const g=this.deviceGroups && (this.deviceGroups.robot || this.deviceGroups.gn_robot);
    const rig=g && g.userData._armRig;
    const key=g && g.userData.key;
    const label=this.deviceLabels && (this.deviceLabels[key] || this.deviceLabels.robot || this.deviceLabels.gn_robot);
    if(!g || !rig || !label) return;
    const box=new T.Box3().setFromObject(rig);
    if(box.isEmpty()) return;
    const p=new T.Vector3((box.min.x+box.max.x)/2, box.max.y+16, (box.min.z+box.max.z)/2);
    if(label.parent!==g) g.attach(label);
    g.worldToLocal(p);
    label.position.copy(p);
  }

  setRobotJoints(joints){
    const g=this.deviceGroups && (this.deviceGroups.robot || this.deviceGroups.gn_robot);
    if(!g || !joints || joints.length<6) return;
    g.userData._armJoints=joints;
    const pivots=g.userData._armPivots;
    if(!pivots) return;
    if(!this._armQuat){
      this._armQuat={e:new T.Euler(0,0,0,'ZYX'), q0:new T.Quaternion(), qj:new T.Quaternion(), z:new T.Vector3(0,0,1)};
    }
    const q=this._armQuat;
    for(let i=0;i<6;i++){
      const rpy=pivots[i].userData.rpy;
      q.e.set(rpy[0], rpy[1], rpy[2], 'ZYX');
      q.q0.setFromEuler(q.e);
      q.qj.setFromAxisAngle(q.z, joints[i]);
      pivots[i].quaternion.copy(q.q0).multiply(q.qj);
    }
    this._placeArmRig();
  }

  /** 电爪开合，单位毫米。0 是合拢，数值越大两指越开。 */
  setGripperOpening(mm){
    const g=this.deviceGroups && (this.deviceGroups.robot || this.deviceGroups.gn_robot);
    const rig=g && g.userData._armRig;
    const hit=rig && rig.getObjectByName('hitbot');
    if(!hit || typeof mm!=='number' || !isFinite(mm)) return;
    const gap=Math.max(0, Math.min(65, mm))/1000;
    const half=gap/2+0.008;
    hit.traverse(function(o){
      if(o.userData && o.userData.side) o.position.y=o.userData.side*half;
    });
  }

  /** PLC 的地轨毫米坐标，按工站锚点插值到场景里的 X。第一次对齐当前位置，之后只更新目标，由滑座追过去。 */
  setRobotRailPlc(plcX){
    const worldX=this._plcToWorldX(plcX);
    if(worldX==null) return;
    const first=!this._robotLive;
    this._robotLive=true;
    this._robotLiveX=worldX;
    if(first){
      this._placeCarriage(worldX);
      this._placeArmRig();
    }
  }

  _plcToWorldX(plcX){
    if(plcX==null || !this.deviceGroups) return null;
    const table=[
      ['oven',-13278],['lock',-13278],['quick',-10478],['centrifuge',-8582],
      ['vacuum',-6726],['liquid',-3926],['tube',-1326],['stack',3270],
      ['system',5318],['solid',6318]
    ];
    const bins=[];
    table.forEach(function(row){
      const keys=[row[0],'gn_'+row[0]];
      const xs=[];
      keys.forEach(function(k){
        const g=this.deviceGroups[k];
        if(g) xs.push(g.position.x);
      }, this);
      if(!xs.length) return;
      const x=xs.reduce(function(a,b){ return a+b; },0)/xs.length;
      let bin=null;
      for(let i=0;i<bins.length;i++) if(bins[i].plc===row[1]) bin=bins[i];
      if(!bin){ bin={plc:row[1], xs:[]}; bins.push(bin); }
      bin.xs.push(x);
    }, this);
    const anchors=bins.map(function(b){
      return {plc:b.plc, x:b.xs.reduce(function(a,c){ return a+c; },0)/b.xs.length};
    }).sort(function(a,b){ return a.plc-b.plc; });
    if(anchors.length<2) return anchors.length?anchors[0].x:null;
    if(plcX<=anchors[0].plc) return anchors[0].x;
    const last=anchors[anchors.length-1];
    if(plcX>=last.plc) return last.x;
    for(let i=1;i<anchors.length;i++){
      const b=anchors[i], a=anchors[i-1];
      if(plcX<=b.plc){
        const t=(plcX-a.plc)/(b.plc-a.plc||1);
        return a.x+(b.x-a.x)*t;
      }
    }
    return last.x;
  }

  _pollRobotState(){
    const now=performance.now();
    const gap=this._robotPollGap||500;
    if(now-(this._robotPollAt||0)<gap) return;
    this._robotPollAt=now;
    if(this._robotPolling) return;
    this._robotPolling=true;
    const self=this;
    fetch('/api/robot/state').then(function(r){ return r.json(); }).then(function(data){
      if(!data) return;
      const live=!!(data.joints || data.rail_x!=null || data.lock || data.quick);
      self._robotPollGap=live ? 400 : 8000;
      if(!live){
        if(self._robotLive){
          self._robotLive=false;
          self._robotLiveX=null;
          self.setLockLive(null);
          self.setQuickLive(null);
        }
        return;
      }
      if(data.joints) self.setRobotJoints(data.joints);
      if(typeof data.gripper_mm==='number') self.setGripperOpening(data.gripper_mm);
      // 地轨始终跟反馈。试运行只挡住锁紧和快换，避免把正在走的 X 轴直接跳到工站。
      if(data.rail_x!=null){
        self.setRobotRailPlc(data.rail_x);
        self._robotPollGap=200;
      }
      if(self._simPlaying) return;
      if(data.lock) self.setLockLive(data.lock);
      else self.setLockLive(null);
      if(data.quick) self.setQuickLive(data.quick);
      else self.setQuickLive(null);
    }).catch(function(){
      self._robotPollGap=8000;
    }).finally(function(){ self._robotPolling=false; });
  }

  _bindRobotCarriage(){
    const g=this.deviceGroups.robot || this.deviceGroups.gn_robot;
    if(!g || !g.userData.modelRoot || g.userData._carriage) return;
    const root=g.userData.modelRoot;
    root.updateMatrixWorld(true);
    // 网格本地坐标、单位米。轨道床面沿全长都不超过 0.08。立柱在 0.24 以上。
    const RAIL_Y=0.08, COL_Y=0.24;
    const meshes=[];
    root.traverse(function(o){ if(o.isMesh) meshes.push(o); });
    let colX0=Infinity, colX1=-Infinity;
    const longs=[], shorts=[];
    meshes.forEach(function(mesh){
      const geo=mesh.geometry;
      const pos=geo && geo.attributes && geo.attributes.position;
      if(!pos) return;
      for(let i=0;i<pos.count;i++){
        if(pos.getY(i)>COL_Y){
          const x=pos.getX(i);
          if(x<colX0) colX0=x;
          if(x>colX1) colX1=x;
        }
      }
      if(!geo.boundingBox) geo.computeBoundingBox();
      if(geo.boundingBox.max.x-geo.boundingBox.min.x<1.2) shorts.push(mesh);
      else longs.push(mesh);
    });
    if(!isFinite(colX0)) return;
    // 高出床面的三角面按相接关系分成块。和立柱在轨道方向有重叠的整块都算机械臂，盖板不再按高度拆开。
    const parent=[];
    const vmap=new Map();
    function weld(x,y,z){
      const k=(Math.round(x*500))+','+(Math.round(y*500))+','+(Math.round(z*500));
      let id=vmap.get(k);
      if(id===undefined){ id=parent.length; parent.push(id); vmap.set(k, id); }
      return id;
    }
    function find(a){
      while(parent[a]!==a){ parent[a]=parent[parent[a]]; a=parent[a]; }
      return a;
    }
    function unite(a,b){
      a=find(a); b=find(b);
      if(a!==b) parent[b]=a;
    }
    const tris=[];
    longs.forEach(function(mesh, li){
      const pos=mesh.geometry.attributes.position;
      const index=mesh.geometry.index ? mesh.geometry.index.array : null;
      const count=index ? index.length : pos.count;
      for(let t=0;t+2<count;t+=3){
        let hi=-Infinity;
        const id=[0,0,0];
        for(let k=0;k<3;k++){
          const vi=index ? index[t+k] : (t+k);
          const y=pos.getY(vi);
          if(y>hi) hi=y;
          id[k]=weld(pos.getX(vi), y, pos.getZ(vi));
        }
        if(hi<=RAIL_Y) continue;
        unite(id[0], id[1]); unite(id[1], id[2]);
        tris.push({li:li, t:t, id:id[0]});
      }
    });
    const comp=new Map();
    tris.forEach(function(tr){
      const r=find(tr.id);
      const pos=longs[tr.li].geometry.attributes.position;
      const index=longs[tr.li].geometry.index ? longs[tr.li].geometry.index.array : null;
      let c=comp.get(r);
      if(!c){ c={x0:Infinity, x1:-Infinity}; comp.set(r, c); }
      for(let k=0;k<3;k++){
        const vi=index ? index[tr.t+k] : (tr.t+k);
        const x=pos.getX(vi);
        if(x<c.x0) c.x0=x;
        if(x>c.x1) c.x1=x;
      }
    });
    const armRoot=new Set();
    comp.forEach(function(c, r){
      if(c.x1>=colX0 && c.x0<=colX1) armRoot.add(r);
    });
    const armTri=longs.map(function(){ return new Set(); });
    tris.forEach(function(tr){
      if(armRoot.has(find(tr.id))) armTri[tr.li].add(tr.t);
    });
    const pieces=[];
    let host=null;
    shorts.forEach(function(mesh){
      const bb=mesh.geometry.boundingBox;
      if(bb.max.x<colX0 || bb.min.x>colX1) return;
      host=host||mesh.parent;
      pieces.push(mesh);
    });
    longs.forEach(function(mesh, li){
      const geo=mesh.geometry;
      const pos=geo.attributes.position;
      const index=geo.index ? geo.index.array : null;
      const count=index ? index.length : pos.count;
      const armSet=armTri[li];
      if(!armSet.size) return;
      const armIdx=[], railIdx=[];
      for(let t=0;t+2<count;t+=3){
        const tri=[
          index ? index[t] : t,
          index ? index[t+1] : (t+1),
          index ? index[t+2] : (t+2)
        ];
        (armSet.has(t) ? armIdx : railIdx).push(tri[0], tri[1], tri[2]);
      }
      if(!armIdx.length) return;
      host=host||mesh.parent;
      if(!railIdx.length){ pieces.push(mesh); return; }
      // 只保留用到的顶点。否则包围盒仍是整条地轨，滑座会被算到轨道中心。
      const pack=function(indices){
        const map={};
        const order=[];
        const out=[];
        for(let i=0;i<indices.length;i++){
          const vi=indices[i];
          let ni=map[vi];
          if(ni===undefined){ ni=order.length; map[vi]=ni; order.push(vi); }
          out.push(ni);
        }
        const ng=new T.BufferGeometry();
        Object.keys(geo.attributes).forEach(function(name){
          const attr=geo.attributes[name];
          const item=attr.itemSize;
          const src=attr.array;
          const arr=new Float32Array(order.length*item);
          for(let i=0;i<order.length;i++){
            const b=order[i]*item;
            const d=i*item;
            for(let k=0;k<item;k++) arr[d+k]=src[b+k];
          }
          ng.setAttribute(name, new T.BufferAttribute(arr, item, attr.normalized));
        });
        ng.setIndex(out);
        ng.computeBoundingBox();
        ng.computeBoundingSphere();
        return ng;
      };
      const railGeo=pack(railIdx);
      const armGeo=pack(armIdx);
      mesh.geometry=railGeo;
      geo.dispose();
      const armMesh=new T.Mesh(armGeo, mesh.material);
      armMesh.name=(mesh.name||'arm')+'-body';
      armMesh.castShadow=!!mesh.castShadow;
      armMesh.receiveShadow=!!mesh.receiveShadow;
      mesh.parent.add(armMesh);
      pieces.push(armMesh);
    });
    if(!host || !pieces.length) return;
    const arm=new T.Group();
    arm.name='robot-carriage';
    host.add(arm);
    host.updateMatrixWorld(true);
    pieces.forEach(function(m){ arm.attach(m); });
    g.userData._carriage={
      group:arm,
      parts:[{obj:arm, x0:arm.position.x}],
      offset:0,
      goal:0
    };
    this._placeCarriage(null);
  }

  /** 把世界坐标收成滑座的目标偏移，不改当前位置。 */
  _setCarriageGoal(worldX){
    const g=this.deviceGroups && (this.deviceGroups.robot || this.deviceGroups.gn_robot);
    const c=g && g.userData._carriage;
    const root=g && g.userData.modelRoot;
    if(!c || !root || worldX==null) return;
    const lead=c.parts[0].obj;
    lead.updateWorldMatrix(true, false);
    const k=lead.matrixWorld.elements[0] || 1;
    let min=Infinity, max=-Infinity;
    c.parts.forEach(function(p){
      const bb=new T.Box3().setFromObject(p.obj);
      if(bb.min.x<min) min=bb.min.x;
      if(bb.max.x>max) max=bb.max.x;
    });
    const center=(min+max)/2;
    const rest=center - c.offset*k;
    const rail=new T.Box3().setFromObject(root);
    const span=rail.max.x-rail.min.x;
    const half=this._railHalf(span, (max-min)/2);
    let dest=worldX;
    if(span>0) dest=Math.max(rail.min.x+half, Math.min(rail.max.x-half, dest));
    c.goal=(dest-rest)/k;
  }

  /** 滑座半宽。地轨盖板连在立柱上时，包围盒会跟整条轨道一样长，半宽等于轨长一半，目标就被夹死在中点。 */
  _railHalf(span, measured){
    const half=Math.max(8, measured||0);
    if(!(span>0)) return half;
    const room=Math.max(12, span*0.12);
    return half<room ? half : room;
  }

  /** worldX 为空时停在地轨左端。立刻到位，不播放滑动。 */
  _placeCarriage(worldX){
    const g=this.deviceGroups.robot || this.deviceGroups.gn_robot;
    const c=g && g.userData._carriage;
    const root=g && g.userData.modelRoot;
    if(!c || !root) return;
    const lead=c.parts[0].obj;
    lead.updateWorldMatrix(true, false);
    const k=lead.matrixWorld.elements[0] || 1;
    let min=Infinity, max=-Infinity;
    c.parts.forEach(function(p){
      const bb=new T.Box3().setFromObject(p.obj);
      if(bb.min.x<min) min=bb.min.x;
      if(bb.max.x>max) max=bb.max.x;
    });
    const center=(min+max)/2;
    const rest=center - c.offset*k;
    const rail=new T.Box3().setFromObject(root);
    const span=rail.max.x-rail.min.x;
    const half=this._railHalf(span, (max-min)/2);
    let dest=worldX==null ? rail.min.x+half : worldX;
    if(span>0) dest=Math.max(rail.min.x+half, Math.min(rail.max.x-half, dest));
    const off=(dest-rest)/k;
    c.offset=off;
    c.goal=off;
    c.parts.forEach(function(p){ p.obj.position.x=p.x0+off; });
  }

  /** 新的一次运行开始时清空排队，滑座留在原地。 */
  resetRobotRoute(){
    this._robotQueue=[];
    this._robotTargetKey=null;
    this._robotRetarget=false;
  }

  /** 机械臂自己不作为目标。步骤来得比滑动快时先排队，到站后再去下一台。 */
  setRobotTarget(key){
    if(!key || key==='robot' || key==='gn_robot') return;
    if(!this._robotQueue) this._robotQueue=[];
    const last=this._robotQueue.length ? this._robotQueue[this._robotQueue.length-1] : this._robotTargetKey;
    if(last===key) return;
    if(!this._robotTargetKey){
      this._robotTargetKey=key;
      this._robotRetarget=true;
      return;
    }
    this._robotQueue.push(key);
  }

  _tickRobotSlide(){
    const g=this.deviceGroups && (this.deviceGroups.robot || this.deviceGroups.gn_robot);
    const c=g && g.userData._carriage;
    if(!c || !c.parts.length) return;
    const now=this.clock.getElapsedTime();
    const dt=Math.min(0.05, Math.max(0, now-(this._robotT==null?now:this._robotT)));
    this._robotT=now;
    const lead=c.parts[0].obj;
    lead.updateWorldMatrix(true, false);
    const k=lead.matrixWorld.elements[0] || 1;
    const syncing=this._robotLive && this._robotLiveX!=null;
    if(syncing) this._setCarriageGoal(this._robotLiveX);
    else if(this._robotRetarget){
      this._robotRetarget=false;
      const tgt=this._robotTargetKey && this.deviceGroups[this._robotTargetKey];
      if(tgt){
        let min=Infinity, max=-Infinity;
        c.parts.forEach(function(p){
          const bb=new T.Box3().setFromObject(p.obj);
          if(bb.min.x<min) min=bb.min.x;
          if(bb.max.x>max) max=bb.max.x;
        });
        const center=(min+max)/2;
        const rest=center - c.offset*k;
        let dest=tgt.position.x;
        const root=g.userData.modelRoot;
        if(root){
          const rail=new T.Box3().setFromObject(root);
          const span=rail.max.x-rail.min.x;
          const half=this._railHalf(span, (max-min)/2);
          if(span>0) dest=Math.max(rail.min.x+half, Math.min(rail.max.x-half, dest));
        }
        c.goal=(dest-rest)/k;
      }
    }
    if(this._robotHold && !syncing) return;
    const gap=c.goal-c.offset;
    if(!syncing && Math.abs(gap)<0.02){
      c.offset=c.goal;
      if(c.arrivedAt==null) c.arrivedAt=now;
      const q=this._robotQueue;
      if(q && q.length && now-c.arrivedAt>=0.35){
        this._robotTargetKey=q.shift();
        this._robotRetarget=true;
        c.arrivedAt=null;
      }
    } else {
      c.arrivedAt=null;
      // 有反馈时约 0.25 秒追上最新读数，读数在走，模型就跟着走，不会一步跳到终点。
      const pace=syncing ? (Math.abs(gap)*Math.abs(k)/0.25) : (this._simPlaying ? 980 : 360);
      const step=(pace/Math.abs(k))*dt;
      c.offset += Math.max(-step, Math.min(step, gap));
    }
    c.parts.forEach(function(p){ p.obj.position.x=p.x0+c.offset; });
    this._placeArmRig();
  }

  /** 试运行期间步骤动画优先。空闲时再跟真机读数。 */
  setSimPlaying(on){
    this._simPlaying=!!on;
  }

  /** 把网格包围盒变到设备组坐标（Y 朝上）。 */
  _groupBox(mesh, group){
    if(!mesh || !group) return null;
    group.updateMatrixWorld(true);
    const bb=this._boundsOf(mesh);
    if(!bb || !isFinite(bb.min.x) || !isFinite(bb.max.x)) return null;
    return bb.applyMatrix4(new T.Matrix4().copy(group.matrixWorld).invert());
  }

  /** 反馈毫米数换成场景位移，并限制在导轨长度内。0 就是模型里的装配位置。 */
  _axisSpan(node, group, prop){
    const b=node && this._groupBox(node, group);
    if(!b) return 40;
    const s=b.max[prop]-b.min[prop];
    return s>10 ? s : 40;
  }

  _bindFingers(host, grip){
    const meshes=[];
    grip.traverse(function(o){
      if(o.isMesh && o.name && o.name.indexOf('夹爪手指')>=0) meshes.push(o);
    });
    if(meshes.length<2) return [];
    host.updateMatrixWorld(true);
    const inv=new T.Matrix4().copy(host.matrixWorld).invert();
    const centers=meshes.map(function(o){
      const c=new T.Box3().setFromObject(o).getCenter(new T.Vector3()).applyMatrix4(inv);
      return {o:o, c:c};
    });
    const mean=new T.Vector3();
    centers.forEach(function(p){ mean.add(p.c); });
    mean.multiplyScalar(1/centers.length);
    let vx=0, vy=0, vz=0;
    centers.forEach(function(p){
      const d=p.c.clone().sub(mean);
      vx+=d.x*d.x; vy+=d.y*d.y; vz+=d.z*d.z;
    });
    const prop=vx>=vy && vx>=vz ? 'x' : (vy>=vz ? 'y' : 'z');
    const left=[], right=[];
    centers.forEach(function(p){ (p.c[prop]<mean[prop] ? left : right).push(p); });
    if(!left.length || !right.length) return [];
    const makeSide=function(list, sign){
      const pivot=new T.Group();
      host.add(pivot);
      host.updateMatrixWorld(true);
      list.forEach(function(p){ pivot.attach(p.o); });
      const dir=new T.Vector3();
      dir[prop]=sign;
      return {pivot:pivot, rest:pivot.position.clone(), dir:dir};
    };
    return [makeSide(left, -1), makeSide(right, 1)];
  }

  /**
   * 锁紧装配：X 带着 Y 梁和双联 Z，Y 带着滑块和双联 Z，
   * Z1 是电批，Z2 是电爪。导轨和底座留在原处。
   * 反馈按毫米，从模型当前姿态起算。
   */
  _bindLockRig(){
    const keys=['lock','gn_lock'];
    let ok=false;
    const self=this;
    keys.forEach(function(key){ if(self._bindOneLock(key)) ok=true; });
    return ok;
  }

  _bindOneLock(key){
    const g=this.deviceGroups && this.deviceGroups[key];
    if(!g || g.userData._motion || !g.userData.modelRoot) return false;
    const found={};
    g.userData.modelRoot.traverse(function(o){ if(o.name && !found[o.name]) found[o.name]=o; });
    const yMod=found['0602-D366-锁紧机构-Y轴模组-3'];
    const slider=found['0602-D366-锁紧机构-滑块连接组件'];
    const zMod=found['0602-D366-锁紧机构-双联Z轴模组-11'];
    const grip=found['0602-D366-锁紧机构-标准版电爪'];
    const driver=found['0602-D366-锁紧机构-电批模组-D297'];
    if(!yMod || !slider || !zMod || !grip || !driver) return false;
    const xRail=found['LGTH12-L10-500-BR-M40-E5'] || found['J01760002 三轴焊接底座-D366_默认<按加工>'];
    const yRail=found['DGTH8-L10-400-BL-H20-E5-多优'] || found['J01760006 Y轴安装板-D366'];
    const sx=this._axisSpan(xRail, g, 'x');
    const sy=this._axisSpan(yRail, g, 'z');
    const sz=this._axisSpan(zMod, g, 'y');
    const xP=new T.Group(), yP=new T.Group(), z1P=new T.Group(), z2P=new T.Group();
    xP.name='lock-x'; yP.name='lock-y'; z1P.name='lock-z1'; z2P.name='lock-z2';
    g.add(xP); xP.add(yP); yP.add(z1P); yP.add(z2P);
    const take=function(pivot, node){
      if(!node) return;
      g.updateMatrixWorld(true);
      pivot.attach(node);
    };
    // Z1 电批，Z2 电爪。先拆出来，剩下的双联 Z 框架跟着 Y 走。
    take(z1P, driver);
    take(z2P, grip);
    const fingers=this._bindFingers(z2P, grip);
    take(yP, slider);
    take(yP, found['J03760004 Y轴拖链连接钣金-D366']);
    take(yP, zMod);
    take(xP, yMod);
    g.userData._motion=true;
    const axis=function(name, pivot, prop, sign, span){
      return {key:name, pivot:pivot, prop:prop, sign:sign, lo:-span, hi:span};
    };
    if(!this._motions) this._motions={};
    this._motions[key]={
      kind:'rig', want:null, live:false, started:null, liveFb:this._lockLivePending||null,
      x:{pivot:xP, rest:0, travel:-Math.min(18, sx), value:0, prop:'x'},
      y:{pivot:yP, rest:0, travel:-Math.min(14, sy), value:0, prop:'z'},
      z1:{pivot:z1P, rest:0, travel:-Math.min(12, sz), value:0, prop:'y'},
      z2:{pivot:z2P, rest:0, travel:-Math.min(12, sz), value:0, prop:'y'},
      axes:[
        axis('x', xP, 'x', 1, sx),
        axis('y', yP, 'z', 1, sy),
        axis('z1', z1P, 'y', -1, sz),
        axis('z2', z2P, 'y', -1, sz)
      ],
      fingers:fingers, grips:[], gripValue:0, spin:null, spinAngle:0
    };
    if(this._motions[key].liveFb) this._applyAxisFeed(this._motions[key], this._motions[key].liveFb);
    this._collapseRig(g.userData.modelRoot, [xP, yP, z1P, z2P]);
    return true;
  }

  /**
   * 换载具：龙门上的动子带着两套 Z。Z1 是双联（含推块），Z2 是下压那套。
   * 推块在 Z1 上再走一截。Z3 是旁边接料位的升降，不跟龙门。
   */
  _bindQuickRig(){
    const keys=['quick','gn_quick'];
    let ok=false;
    const self=this;
    keys.forEach(function(key){ if(self._bindOneQuick(key)) ok=true; });
    return ok;
  }

  _bindOneQuick(key){
    const g=this.deviceGroups && this.deviceGroups[key];
    if(!g || g.userData._motion || !g.userData.modelRoot) return false;
    const found={};
    g.userData.modelRoot.traverse(function(o){ if(o.name && !found[o.name]) found[o.name]=o; });
    const dual=found['0602-D366-换载具机构-双联Z轴模组-11'];
    const single=found['0602-D366-换载具机构1-Z轴模组-11'];
    const nest=found['0602-D366-换载具组件1'];
    if(!dual || !single) return false;
    const xRail=found['LGTH8-L10-400-BR-IN20-D4 丝杆模组-TOKK'] || found['J01760070 换载具龙门焊架-D366_默认<按加工>'];
    const sx=this._axisSpan(xRail, g, 'x');
    const sz1=this._axisSpan(dual, g, 'y');
    const sz2=this._axisSpan(single, g, 'y');
    const xP=new T.Group(), z1P=new T.Group(), z2P=new T.Group(), pushP=new T.Group(), z3P=new T.Group();
    xP.name='quick-x'; z1P.name='quick-z1'; z2P.name='quick-z2';
    pushP.name='quick-push'; z3P.name='quick-z3';
    g.add(xP); xP.add(z1P); xP.add(z2P); z1P.add(pushP); g.add(z3P);
    const take=function(pivot, node){
      if(!node) return;
      g.updateMatrixWorld(true);
      pivot.attach(node);
    };
    const pull=function(root, pivot, test){
      if(!root) return;
      const kids=root.children.slice();
      kids.forEach(function(ch){
        if(test(ch.name||'')) take(pivot, ch);
        else pull(ch, pivot, test);
      });
    };
    const isPush=function(name){ return name.indexOf('推块')>=0; };
    const isZCar=function(name){
      if(!name || isPush(name)) return false;
      if(/丝杆|滑轨|轴承|电机|法兰|光电|铝挤|欧姆龙|拖链/.test(name) && name.indexOf('螺母')<0) return false;
      return /螺母|滑块|安装板|安装版|拼接|工件|下压|转换|挡光|动子/.test(name);
    };
    const isZ3=function(name){
      if(!name || /底座/.test(name)) return false;
      return /动安装|载具|顶锥/.test(name);
    };
    pull(dual, pushP, isPush);
    pull(dual, z1P, isZCar);
    take(xP, dual);
    pull(single, z2P, isZCar);
    take(xP, single);
    take(xP, found['J01760071 动子安装板-D366']);
    take(xP, found['J01760073 动子安装竖板-D366']);
    take(xP, found['J01760072 加强筋-D366']);
    const sz3=this._axisSpan(nest, g, 'y');
    pull(nest, z3P, isZ3);
    g.userData._motion=true;
    const pushBox=this._groupBox(pushP, g);
    let pushProp='x', pushSpan=20;
    if(pushBox){
      const dx=pushBox.max.x-pushBox.min.x, dz=pushBox.max.z-pushBox.min.z;
      pushProp=dx>=dz ? 'x' : 'z';
      pushSpan=Math.max(dx, dz, 24);
    }
    const axis=function(name, pivot, prop, sign, span){
      return {key:name, pivot:pivot, prop:prop, sign:sign, lo:-span, hi:span};
    };
    if(!this._motions) this._motions={};
    this._motions[key]={
      kind:'qrig', want:null, live:false, started:null, liveFb:this._quickLivePending||null,
      pose:this._quickPose||null,
      axes:[
        axis('x', xP, 'x', -1, sx),
        axis('z1', z1P, 'y', -1, sz1),
        axis('z2', z2P, 'y', -1, sz2),
        axis('push', pushP, pushProp, 1, pushSpan),
        axis('z3', z3P, 'y', -1, sz3)
      ]
    };
    if(this._motions[key].liveFb) this._applyAxisFeed(this._motions[key], this._motions[key].liveFb);
    this._collapseRig(g.userData.modelRoot, [xP, z1P, z2P, pushP, z3P]);
    return true;
  }

  /**
   * 现有模型没有骨骼。只给能单独切开的刚体动作：
   * 堆栈转盘绕竖轴转，锁紧按装配节点走轴，快换活动块沿 X 平移，
   * 烘箱和固体加样的门绕竖轴打开，真空烘箱的升降门上移。
   */
  _bindStationMotions(){
    if(!this._motions) this._motions={};
    const groups=this.deviceGroups||{};
    Object.keys(groups).forEach(function(k){
      if(groups[k].userData._motion) return;
      groups[k].updateMatrixWorld(true);
    });
    const self=this;
    const meshesOf=function(group){
      const list=[];
      const root=group.userData.modelRoot;
      if(!root) return list;
      root.traverse(function(o){ if(o.isMesh) list.push(o); });
      return list;
    };
    const adopt=function(group, pieces){
      if(!pieces.length) return null;
      const pivot=new T.Group();
      group.add(pivot);
      group.updateMatrixWorld(true);
      pieces.forEach(function(m){ pivot.attach(m); });
      return pivot;
    };
    // 堆栈：外壳铺到外圈，转盘在中间，不落地。
    const bindSpin=function(key){
      const g=self.deviceGroups[key];
      if(!g || g.userData._motion || !g.userData.modelRoot) return;
      const all=meshesOf(g);
      if(!all.length) return;
      let mb=null;
      all.forEach(function(m){
        const b=self._groupBox(m, g);
        if(!b) return;
        mb=mb?mb.union(b):b.clone();
      });
      if(!mb) return;
      const cx=(mb.min.x+mb.max.x)/2, cz=(mb.min.z+mb.max.z)/2;
      const limit=0.5*Math.max(mb.max.x-mb.min.x, mb.max.z-mb.min.z)/2;
      const floor=mb.min.y+0.18*(mb.max.y-mb.min.y);
      const pieces=all.filter(function(m){
        const b=self._groupBox(m, g);
        if(!b) return false;
        const sx=b.max.x-b.min.x, sy=b.max.y-b.min.y, sz=b.max.z-b.min.z;
        if(sx>0.88*(mb.max.x-mb.min.x) || sz>0.88*(mb.max.z-mb.min.z)) return false;
        if(Math.max(sx, sy, sz)<8) return false;
        if(b.min.y<floor) return false;
        const dx=(b.min.x+b.max.x)/2-cx, dz=(b.min.z+b.max.z)/2-cz;
        return Math.hypot(dx, dz)<limit;
      });
      if(!pieces.length) return;
      let rb=null;
      pieces.forEach(function(m){
        const b=self._groupBox(m, g);
        if(!b) return;
        rb=rb?rb.union(b):b.clone();
      });
      const pivot=new T.Group();
      pivot.position.set(rb ? (rb.min.x+rb.max.x)/2 : cx, 0, rb ? (rb.min.z+rb.max.z)/2 : cz);
      g.add(pivot);
      g.updateMatrixWorld(true);
      pieces.forEach(function(m){ pivot.attach(m); });
      g.userData._motion=true;
      self._motions[key]={kind:'spin', pivot:pivot, angle:0, want:null, live:false, started:null};
    };
    // 锁紧、快换：不满整机宽度的活动块一起平移，机架留下。
    const bindSlide=function(key, travel){
      const g=self.deviceGroups[key];
      if(!g || g.userData._motion || !g.userData.modelRoot) return;
      const all=meshesOf(g);
      if(!all.length) return;
      let mb=null;
      all.forEach(function(m){
        const b=self._groupBox(m, g);
        if(!b) return;
        mb=mb?mb.union(b):b.clone();
      });
      if(!mb) return;
      const span=mb.max.x-mb.min.x;
      const pieces=all.filter(function(m){
        const b=self._groupBox(m, g);
        if(!b) return false;
        const sx=b.max.x-b.min.x, sy=b.max.y-b.min.y, sz=b.max.z-b.min.z;
        if(sx>span*0.42) return false;
        if(Math.max(sx, sy, sz)<6) return false;
        return true;
      });
      const pivot=adopt(g, pieces);
      if(!pivot) return;
      g.userData._motion=true;
      self._motions[key]={kind:'slide', pivot:pivot, rest:pivot.position.x, travel:travel, value:0, want:null, live:false, started:null};
    };
    // 真空烘箱是升降门：把正面那块薄板向上抬。
    const bindLift=function(key, name){
      const g=self.deviceGroups[key];
      if(!g || g.userData._motion || !g.userData.modelRoot) return;
      const pieces=meshesOf(g).filter(function(m){ return m.name===name; });
      const pivot=adopt(g, pieces);
      if(!pivot) return;
      g.userData._motion=true;
      self._motions[key]={kind:'lift', pivot:pivot, rest:pivot.position.y, travel:26, value:0, want:null, live:false, started:null};
    };
    // 固体加样：正面玻璃门绕左侧竖轴打开。
    const bindNamedDoor=function(key, names){
      const g=self.deviceGroups[key];
      if(!g || g.userData._motion || !g.userData.modelRoot) return;
      const norm=function(n){ return String(n||'').toLowerCase().replace(/_/g,' '); };
      const want=names.map(norm);
      const pieces=meshesOf(g).filter(function(m){ return want.indexOf(norm(m.name))>=0; });
      if(!pieces.length) return;
      let db=null;
      pieces.forEach(function(m){
        const b=self._groupBox(m, g);
        db=db?db.union(b):b.clone();
      });
      const hinge=new T.Group();
      hinge.position.set(db.min.x, 0, db.max.z);
      g.add(hinge);
      g.updateMatrixWorld(true);
      pieces.forEach(function(m){ hinge.attach(m); });
      g.userData._motion=true;
      self._motions[key]={kind:'door', pivot:hinge, open:-1.15, value:0, want:null, live:false, started:null};
    };
    // 烘箱门焊在壳体上。只把最前面一层切出来，绕左侧竖轴打开。
    const bindOvenDoor=function(key){
      const g=self.deviceGroups[key];
      if(!g || g.userData._motion || !g.userData.modelRoot) return;
      g.updateMatrixWorld(true);
      const root=g.userData.modelRoot;
      let zMax=-Infinity;
      root.traverse(function(o){
        if(!o.isMesh) return;
        const b=self._groupBox(o, g);
        if(b.max.z>zMax) zMax=b.max.z;
      });
      const zCut=zMax-6;
      const pieces=[];
      root.traverse(function(mesh){
        if(!mesh.isMesh) return;
        const geo=mesh.geometry;
        const pos=geo && geo.attributes && geo.attributes.position;
        if(!pos) return;
        const index=geo.index ? geo.index.array : null;
        const count=index ? index.length : pos.count;
        const doorIdx=[], bodyIdx=[];
        const corner=new T.Vector3();
        for(let t=0;t+2<count;t+=3){
          let front=true;
          const tri=[0,0,0];
          for(let k=0;k<3;k++){
            const vi=index ? index[t+k] : (t+k);
            tri[k]=vi;
            corner.fromBufferAttribute(pos, vi);
            mesh.localToWorld(corner);
            g.worldToLocal(corner);
            if(corner.z<zCut) front=false;
          }
          (front ? doorIdx : bodyIdx).push(tri[0], tri[1], tri[2]);
        }
        if(doorIdx.length<12) return;
        const pack=function(indices){
          const map={};
          const order=[];
          const out=[];
          for(let i=0;i<indices.length;i++){
            const vi=indices[i];
            let ni=map[vi];
            if(ni===undefined){ ni=order.length; map[vi]=ni; order.push(vi); }
            out.push(ni);
          }
          const ng=new T.BufferGeometry();
          Object.keys(geo.attributes).forEach(function(name){
            const attr=geo.attributes[name];
            const item=attr.itemSize;
            const src=attr.array;
            const arr=new Float32Array(order.length*item);
            for(let i=0;i<order.length;i++){
              const b=order[i]*item, d=i*item;
              for(let k=0;k<item;k++) arr[d+k]=src[b+k];
            }
            ng.setAttribute(name, new T.BufferAttribute(arr, item, attr.normalized));
          });
          ng.setIndex(out);
          ng.computeBoundingBox();
          ng.computeBoundingSphere();
          return ng;
        };
        if(bodyIdx.length){
          const bodyGeo=pack(bodyIdx);
          mesh.geometry=bodyGeo;
          geo.dispose();
        }
        const door=new T.Mesh(pack(doorIdx), mesh.material);
        door.name=(mesh.name||'door')+'-leaf';
        door.position.copy(mesh.position);
        door.rotation.copy(mesh.rotation);
        door.scale.copy(mesh.scale);
        door.castShadow=!!mesh.castShadow;
        door.receiveShadow=!!mesh.receiveShadow;
        mesh.parent.add(door);
        pieces.push(door);
      });
      if(!pieces.length) return;
      g.updateMatrixWorld(true);
      let db=null;
      pieces.forEach(function(m){
        const b=self._groupBox(m, g);
        db=db?db.union(b):b.clone();
      });
      const hinge=new T.Group();
      hinge.position.set(db.min.x, 0, db.max.z);
      g.add(hinge);
      g.updateMatrixWorld(true);
      pieces.forEach(function(m){ hinge.attach(m); });
      g.userData._motion=true;
      self._motions[key]={kind:'door', pivot:hinge, open:-1.15, value:0, want:null, live:false, started:null};
    };
    bindSpin('stack');
    if(!self._bindLockRig()) bindSlide('lock', -18);
    if(!self._bindQuickRig()) bindSlide('quick', -16);
    bindLift('vacuum', 'color(Legacy)-6');
    bindNamedDoor('solid', ['clear glass', 'clear glass_clonedChild']);
    bindOvenDoor('oven');
    Object.keys(groups).forEach(function(k){
      if(k==='robot' || k==='gn_robot') return;
      const root=groups[k].userData.modelRoot;
      if(root) self._scheduleCollapse(root);
    });
  }

  /** 同一刚体里颜色相同的零件合成一个网格。电爪手指单独留着，轴与轴之间不合并。 */
  _collapseRig(root, pivots){
    const list=[];
    if(root) list.push(root);
    (pivots||[]).forEach(function(p){ if(p){ p.userData._rigid=true; list.push(p); } });
    const self=this;
    list.forEach(function(node){ self._scheduleCollapse(node); });
  }

  _scheduleCollapse(container){
    if(!container || container.userData._collapsed || container.userData._collapsing) return;
    const meshes=[];
    const walk=function(node){
      const kids=node.children.slice();
      for(let i=0;i<kids.length;i++){
        const c=kids[i];
        if(c!==container && c.userData && c.userData._rigid) continue;
        if(c.isMesh && c.geometry && !(c.userData && c.userData.side)) meshes.push(c);
        else if(c.children && c.children.length) walk(c);
      }
    };
    walk(container);
    if(meshes.length<8){ container.userData._collapsed=true; return; }
    container.userData._collapsing=true;
    const buckets={};
    let index=0;
    const self=this;
    container.updateMatrixWorld(true);
    const inv=new T.Matrix4().copy(container.matrixWorld).invert();
    const bake=new T.Matrix4();
    const meshSet=new Set(meshes);
    const used=new Set();
    container.traverse(function(o){
      if(o.isMesh && o.geometry && !meshSet.has(o)) used.add(o.geometry);
    });
    meshes.forEach(function(m){ m.visible=false; });
    const flush=function(batch){
      Object.keys(buckets).forEach(function(id){
        const merged=self._mergeGeometries(buckets[id].geos);
        if(!merged) return;
        const mesh=new T.Mesh(merged, buckets[id].material);
        mesh.castShadow=false;
        mesh.receiveShadow=false;
        container.add(mesh);
      });
      for(const id in buckets) delete buckets[id];
      batch.forEach(function(m){
        if(m.parent) m.parent.remove(m);
        if(m.geometry && !used.has(m.geometry)) m.geometry.dispose();
      });
    };
    const step=function(){
      const batch=[];
      const t0=performance.now();
      while(index<meshes.length && performance.now()-t0<10){
        const mesh=meshes[index++];
        batch.push(mesh);
        const mat=mesh.material;
        if(!mat || Array.isArray(mat) || !mesh.geometry.attributes.position) continue;
        bake.copy(inv).multiply(mesh.matrixWorld);
        const geo=mesh.geometry.clone();
        geo.applyMatrix4(bake);
        const id=mat.uuid;
        if(!buckets[id]) buckets[id]={material:mat, geos:[]};
        buckets[id].geos.push(geo);
      }
      flush(batch);
      if(index<meshes.length){ setTimeout(step, 0); return; }
      container.userData._collapsed=true;
      container.userData._collapsing=false;
    };
    setTimeout(step, 0);
  }

  _mergeGeometries(geos){
    const list=geos.filter(function(g){ return g && g.attributes && g.attributes.position; });
    if(!list.length) return null;
    if(list.length===1) return list[0];
    const hasN=list.every(function(g){ return g.attributes.normal; });
    const hasU=list.every(function(g){ return g.attributes.uv; });
    let vcount=0, icount=0;
    list.forEach(function(g){
      const n=g.attributes.position.count;
      vcount+=n;
      icount+=g.index ? g.index.count : n;
    });
    const pos=new Float32Array(vcount*3);
    const nor=hasN ? new Float32Array(vcount*3) : null;
    const uv=hasU ? new Float32Array(vcount*2) : null;
    const idx=new Uint32Array(icount);
    let v=0, ii=0;
    const copy3=function(attr, dst, base){
      const a=attr.array;
      if(attr.itemSize===3 && a && a.length===attr.count*3){
        dst.set(a, base);
        return;
      }
      for(let i=0;i<attr.count;i++){
        dst[base+i*3]=attr.getX(i); dst[base+i*3+1]=attr.getY(i); dst[base+i*3+2]=attr.getZ(i);
      }
    };
    list.forEach(function(g){
      const p=g.attributes.position;
      copy3(p, pos, v*3);
      if(nor) copy3(g.attributes.normal, nor, v*3);
      if(uv){
        const u=g.attributes.uv;
        const a=u.array;
        if(u.itemSize===2 && a && a.length===u.count*2) uv.set(a, v*2);
        else for(let i=0;i<u.count;i++){ uv[(v+i)*2]=u.getX(i); uv[(v+i)*2+1]=u.getY(i); }
      }
      if(g.index){
        const ia=g.index.array;
        if(ia && ia.length===g.index.count){
          for(let i=0;i<ia.length;i++) idx[ii++]=ia[i]+v;
        } else {
          for(let i=0;i<g.index.count;i++) idx[ii++]=g.index.getX(i)+v;
        }
      } else {
        for(let i=0;i<p.count;i++) idx[ii++]=v+i;
      }
      v+=p.count;
      g.dispose();
    });
    const ng=new T.BufferGeometry();
    ng.setAttribute('position', new T.BufferAttribute(pos, 3));
    if(nor) ng.setAttribute('normal', new T.BufferAttribute(nor, 3));
    if(uv) ng.setAttribute('uv', new T.BufferAttribute(uv, 2));
    ng.setIndex(new T.BufferAttribute(idx, 1));
    return ng;
  }

  /** 运行中的步骤点亮对应动作。步骤很短时也保持约 1.7 秒，方便看清。 */
  setDeviceAct(active, replace){
    if(!this._motions) return;
    const now=this.clock ? this.clock.getElapsedTime() : 0;
    const self=this;
    Object.keys(this._motions).forEach(function(k){
      const m=self._motions[k];
      const on=!!(active && active[k]);
      m.live=on;
      if(on){
        m.want=active[k];
        if(m.started==null) m.started=now;
      } else if(replace){
        m.want=null;
        m.started=null;
      }
    });
  }

  resetStationMotions(){
    const ms=this._motions||{};
    const self=this;
    Object.keys(ms).forEach(function(k){
      const m=ms[k];
      m.want=null; m.live=false; m.started=null; m.value=0; m.fb=null;
      if(m.kind==='spin'){ m.angle=0; m.pivot.rotation.y=0; }
      else if(m.kind==='rig') self._applyLockRig(m, true);
      else if(m.kind==='qrig') self._applyAxisFeed(m, m.liveFb);
      else self._applyStationMotion(m);
    });
  }

  /** 仿真/真机位置反馈（脉冲）。有这份数据时四根轴只跟它走，不再跟步骤口令。 */
  setLockFeedback(fb){
    const m=this._motions && this._motions.lock;
    if(!m || m.kind!=='rig') return;
    m.fb=(fb && typeof fb==='object') ? fb : null;
  }

  /** PLC 轴反馈，单位是轴的用户单位，和地轨一样按毫米用。只在真机读数到来时盖过步骤动画。 */
  setLockLive(fb){
    this._lockLivePending=fb || null;
    const self=this;
    ['lock','gn_lock'].forEach(function(key){
      const m=self._motions && self._motions[key];
      if(m && m.kind==='rig') m.liveFb=fb || null;
    });
  }

  setQuickLive(fb){
    this._quickLivePending=fb || null;
    const self=this;
    ['quick','gn_quick'].forEach(function(key){
      const m=self._motions && self._motions[key];
      if(m && m.kind==='qrig') m.liveFb=fb || null;
    });
  }

  _applyAxisFeed(m, fb){
    if(!m || !m.axes) return;
    const src=fb || {};
    const MM=68.97/1000;
    m.axes.forEach(function(a){
      const raw=Number(src[a.key]);
      let d=(isFinite(raw) ? raw : 0) * a.sign * MM;
      if(d<a.lo) d=a.lo;
      if(d>a.hi) d=a.hi;
      a.pivot.position[a.prop]=d;
    });
    if(m.fingers && typeof src.jaw==='number' && isFinite(src.jaw)){
      const half=Math.max(0, src.jaw)/1000*68.97/2;
      m.fingers.forEach(function(f){
        f.pivot.position.set(
          f.rest.x+f.dir.x*half,
          f.rest.y+f.dir.y*half,
          f.rest.z+f.dir.z*half
        );
      });
    }
  }

  _tickLockRig(m, dt){
    if(m.liveFb && !this._simPlaying){ this._applyAxisFeed(m, m.liveFb); return; }
    const w=m.want;
    const ease=Math.min(1, dt*3.5);
    const fb=m.fb;
    if(fb && !this._simPlaying){
      // 与 sim_plc._LOCK_TRAVEL 同一把尺：负脉冲 = 向左 = 通道值 +1
      const FULL=32767;
      const map=function(v){
        const n=Number(v);
        if(!isFinite(n)) return 0;
        return Math.max(-1, Math.min(1, -n/FULL));
      };
      const goals={x:map(fb.x), y:map(fb.y), z1:map(fb.z1), z2:map(fb.z2)};
      ['x','y','z1','z2'].forEach(function(k){
        const c=m[k];
        c.value+=(goals[k]-c.value)*ease;
        c.pivot.position[c.prop]=c.rest+c.travel*c.value;
      });
    } else if(w!=='hold'){
      const goal=function(neg, pos){ return w===neg ? 1 : w===pos ? -1 : 0; };
      const goals={
        x:goal('x-','x+'), y:goal('y-','y+'), z1:goal('z1-','z1+'), z2:goal('z2-','z2+')
      };
      ['x','y','z1','z2'].forEach(function(k){
        const c=m[k];
        c.value+=(goals[k]-c.value)*ease;
        c.pivot.position[c.prop]=c.rest+c.travel*c.value;
      });
    }
    if(w==='hold'){
      m.z2.pivot.position[m.z2.prop]=m.z2.rest+m.z2.travel*m.z2.value;
      if(m.spin) m.spin.rotation.y=m.spinAngle;
      return;
    }
    const gripGoal=w==='grip' ? 1 : w==='ungrip' ? -0.45 : 0;
    m.gripValue+=(gripGoal-m.gripValue)*ease;
    m.grips.forEach(function(f){ f.pivot.position.x=f.rest+f.delta*m.gripValue; });
    if(w==='spin') m.spinAngle+=5*dt;
    else if(w==='unspin') m.spinAngle-=5*dt;
    else m.spinAngle+=(0-m.spinAngle)*ease;
    if(m.spin) m.spin.rotation.y=m.spinAngle;
    const dip=(w==='spin' || w==='unspin') ? -8 : 0;
    m.z2.pivot.position[m.z2.prop]=m.z2.rest+m.z2.travel*m.z2.value+dip;
  }

  /** 快换各轴允许的毫米行程。超出就停在最近端点，并留给仿真窗口预警。 */
  _quickMmLimit(key){
    const table={
      x:{min:-100, max:1900, name:'龙门'},
      z1:{min:-1000, max:800, name:'顶出轴'},
      z2:{min:0, max:2000, name:'接料轴'},
      push:{min:0, max:300, name:'推轴'},
      z3:{min:0, max:2200, name:'接料升降'}
    };
    return table[key]||null;
  }

  _clampQuickMm(key, raw){
    const lim=this._quickMmLimit(key);
    const n=Number(raw);
    if(!lim || !isFinite(n)) return {mm:0, warn:null};
    if(n<lim.min || n>lim.max){
      return {
        mm:Math.max(lim.min, Math.min(lim.max, n)),
        warn:{device:'快换', axis:lim.name, cmd:n, min:lim.min, max:lim.max}
      };
    }
    return {mm:n, warn:null};
  }

  _pushLimitWarn(warn){
    if(!warn) return;
    if(!this._limitWarns) this._limitWarns=[];
    const id=warn.device+'|'+warn.axis+'|'+warn.cmd;
    for(let i=0;i<this._limitWarns.length;i++){
      const w=this._limitWarns[i];
      if(w.device+'|'+w.axis+'|'+w.cmd===id) return;
    }
    this._limitWarns.push(warn);
  }

  clearLimitWarns(){
    this._limitWarns=[];
  }

  setQuickPose(pose){
    this._quickPose=pose||null;
    this._limitWarns=[];
    const self=this;
    if(pose){
      Object.keys(pose).forEach(function(k){
        const hit=self._clampQuickMm(k, pose[k]);
        if(hit.warn) self._pushLimitWarn(hit.warn);
      });
    }
    ['quick','gn_quick'].forEach(function(key){
      const m=self._motions && self._motions[key];
      if(m && m.kind==='qrig') m.pose=pose||null;
    });
    return this._limitWarns;
  }

  _tickQuickRig(m, dt){
    if(m.pose){
      const ease=Math.min(1, dt*2.4);
      const self=this;
      (m.axes||[]).forEach(function(a){
        const hit=self._clampQuickMm(a.key, m.pose[a.key]);
        const lim=self._quickMmLimit(a.key);
        const reach=Math.min(a.hi, 42)*0.45;
        const denom=lim ? Math.max(Math.abs(lim.min), Math.abs(lim.max), 1) : 1;
        let goal=(hit.mm/denom)*reach*(a.sign||1);
        if(goal>reach) goal=reach;
        if(goal<-reach) goal=-reach;
        const cur=a.pivot.position[a.prop]||0;
        a.pivot.position[a.prop]=cur+(goal-cur)*ease;
      });
      return;
    }
    const w=m.want;
    const ease=Math.min(1, dt*3.5);
    (m.axes||[]).forEach(function(a){
      let goal=0;
      if(w===a.key+'-') goal=1;
      else if(w===a.key+'+') goal=-1;
      const cur=a.value||0;
      a.value=cur+(goal-cur)*ease;
      const reach=Math.min(a.hi, 42)*0.45;
      let d=a.value*reach*(a.sign||1);
      if(d>reach) d=reach;
      if(d<-reach) d=-reach;
      a.pivot.position[a.prop]=d;
    });
  }

  _applyLockRig(m){
    ['x','y','z1','z2'].forEach(function(k){
      const c=m[k];
      c.value=0;
      c.pivot.position[c.prop]=c.rest;
    });
    m.gripValue=0;
    m.grips.forEach(function(f){ f.pivot.position.x=f.rest; });
    m.spinAngle=0;
    if(m.spin) m.spin.rotation.y=0;
  }

  _applyStationMotion(m){
    if(m.kind==='door') m.pivot.rotation.y=m.open*m.value;
    else if(m.kind==='lift') m.pivot.position.y=m.rest+m.travel*m.value;
    else if(m.kind==='slide') m.pivot.position.x=m.rest+m.travel*m.value;
  }

  _tickStationMotions(){
    const ms=this._motions;
    if(!ms) return;
    const now=this.clock.getElapsedTime();
    const dt=Math.min(0.05, Math.max(0, now-(this._motT==null?now:this._motT)));
    this._motT=now;
    const self=this;
    Object.keys(ms).forEach(function(k){
      const m=ms[k];
      if(!m.live && m.started!=null && now-m.started>=1.7){
        if(m.kind==='rig'){ if(m.want && m.want!=='hold') m.want='hold'; }
        else m.want=null;
        m.started=null;
      }
      if(m.kind==='spin'){
        if(m.want) m.angle+=2.8*dt;
        m.pivot.rotation.y=m.angle;
        return;
      }
      if(m.kind==='qrig'){
        if(m.liveFb && !self._simPlaying){ self._applyAxisFeed(m, m.liveFb); return; }
        self._tickQuickRig(m, dt);
        return;
      }
      if(m.kind==='rig'){ self._tickLockRig(m, dt); return; }
      const goal=m.want?1:0;
      m.value+=(goal-m.value)*Math.min(1, dt*3.5);
      self._applyStationMotion(m);
    });
  }

  /** 前排放六轴机械臂，后排放其余设备（从左到右，间隔 0.5 m）。
   *  机械臂长度拉到与后排两端对齐。每次模型到货后重排一次。 */
  _lineUpDevices(){
    if(!this.deviceGroups) return;
    if(!(this.lineOrder && this.lineOrder.length)) return;
    const GAP=34.5;
    const keys=Object.keys(this.deviceGroups);
    if(!keys.length) return;
    let order=this.lineOrder.filter(k=>this.deviceGroups[k]);
    keys.forEach(k=>{ if(order.indexOf(k)<0) order.push(k); });
    const frontList=(this.frontKeys&&this.frontKeys.length)?this.frontKeys:['robot'];
    const frontKeys=order.filter(k=>frontList.indexOf(k)>=0);
    const backKeys=order.filter(k=>frontList.indexOf(k)<0);
    const self=this;
    const rowWidth=function(row){
      let cursor=0;
      const spans=[];
      row.forEach(function(k){
        const w=self._deviceSpan(k)[0]||40;
        cursor+=w/2;
        spans.push({key:k, x:cursor, w:w});
        cursor+=w/2+GAP;
      });
      return {spans:spans, total:row.length?cursor-GAP:0};
    };
    // 先按模型原宽算后排总长，再把机械臂拉到同一长度，最后两边都居中
    const back=rowWidth(backKeys);
    const spanKey=frontKeys[frontKeys.length-1];
    if(spanKey) this._fitRobotLength(spanKey, back.total);
    const front=rowWidth(frontKeys);
    const place=function(row, z){
      if(!row.total) return;
      const off=row.total/2;
      row.spans.forEach(function(s){
        const g=self.deviceGroups[s.key];
        g.position.x=s.x-off;
        g.position.z=z;
        s.x=g.position.x;
        s.z=z;
      });
    };
    const depthOf=function(k){ return self._deviceSpan(k)[1]||40; };
    const backDepth=backKeys.reduce(function(m,k){ return Math.max(m, depthOf(k)); }, 40);
    const frontDepth=frontKeys.reduce(function(m,k){ return Math.max(m, depthOf(k)); }, 40);
    // 前排靠近镜头（+Z），两排相向的边之间留 0.5 m
    const backZ=-(GAP+frontDepth)/2;
    const frontZ=(GAP+backDepth)/2;
    place(back, backZ);
    place(front, frontZ);
    const spans=back.spans.concat(front.spans);
    const total=Math.max(back.total, front.total);
    const depth=frontDepth+GAP+backDepth;
    this.lineTotal=total;
    this.lineDepth=depth;
    this.lineSpans=spans;
    if(this.cssRenderer){
      Object.keys(this.deviceLabels||{}).forEach(k=>{
        const l=this.deviceLabels[k];
        const g=this.deviceGroups[k];
        if(!l||!g) return;
        if(k==='robot' || k==='gn_robot') return;
        const ms=g.userData.modelSize;
        const hgt=ms?ms.y+16:getLabelHeight((g.userData.device||{}).type);
        l.position.set(0,hgt,0);
      });
    }
    if(this.scene && this.scene.fog){
      this.scene.fog.near=Math.max(600, total*0.45);
      this.scene.fog.far=Math.max(1500, total*1.8);
    }
    this._frameLine(total, depth);
    this._resizeLabToLine(total, depth);
    // 巡航角色先站在两排之间的过道中央，避免一上来嵌进设备里
    if(this.robotGroup && !this._avatarPlaced){
      this.robotGroup.position.set(0,0,0);
      this._avatarPlaced=true;
    }
    this._bindRobotCarriage();
    this._bindRobotArm();
    this._syncArmLabel();
    this._bindStationMotions();
    const arm=this.deviceGroups.robot || this.deviceGroups.gn_robot;
    if(arm && arm.userData._carriage){
      if(this._robotTargetKey) this._robotRetarget=true;
      else this._placeCarriage(null);
    }
    return {total, depth, spans:spans.map(s=>({key:s.key,x:Math.round(s.x),z:Math.round(s.z),w:Math.round(s.w)}))};
  }

  /** 光催化总览里的 510 工站：留在原来的右侧房间中，收成一小块两行。
   *  前排六轴机械臂，后排其余 510 设备，机械臂长度和这一小排对齐，再整体缩进房间。 */
  _packGnStation(){
    if(!this.isPhoto || !this.deviceGroups) return;
    const backOrder=['gn_oven','gn_lock','gn_quick','gn_centrifuge','gn_vacuum','gn_liquid','gn_tube','gn_stack','gn_solid','gn_system'];
    const frontKey='gn_robot';
    const backKeys=backOrder.filter(k=>this.deviceGroups[k]);
    const front=this.deviceGroups[frontKey];
    if(!backKeys.length || !front) return;
    if(!this._gnAnchor){
      let z0=Infinity, z1=-Infinity;
      backKeys.concat([frontKey]).forEach(k=>{
        const z=this.deviceGroups[k].position.z;
        z0=Math.min(z0,z); z1=Math.max(z1,z);
      });
      // 3F 右房固定在 x 35~545，工站收在房间中部
      this._gnAnchor={x:(35+545)/2, z:(z0+z1)/2, roomW:(545-35)-72};
    }
    const GAP=34.5;
    const self=this;
    const nat=function(k){
      const g=self.deviceGroups[k];
      if(g.userData.modelSize0) return g.userData.modelSize0;
      if(g.userData.modelSize && k!==frontKey) return g.userData.modelSize;
      const sz=getSize((g.userData.device||{}).type);
      return {x:sz[0]||40, y:sz[1]||40, z:sz[1]||35};
    };
    let backTotal=0;
    backKeys.forEach(function(k,i){ backTotal+=nat(k).x; if(i) backTotal+=GAP; });
    this._fitRobotLength(frontKey, backTotal);
    const frontD=nat(frontKey).z || 40;
    const backD=backKeys.reduce(function(m,k){ return Math.max(m, nat(k).z||40); }, 40);
    const fit=Math.min(1, this._gnAnchor.roomW/Math.max(backTotal,1));
    const cx=this._gnAnchor.x, cz=this._gnAnchor.z;
    const backZ=cz+(-(GAP+frontD)/2)*fit;
    const frontZ=cz+((GAP+backD)/2)*fit;
    let cursor=-backTotal/2;
    backKeys.forEach(function(k){
      const w=nat(k).x;
      const g=self.deviceGroups[k];
      g.scale.set(fit,fit,fit);
      g.position.x=cx+(cursor+w/2)*fit;
      g.position.z=backZ;
      cursor+=w+GAP;
    });
    front.scale.set(fit,fit,fit);
    front.position.x=cx;
    front.position.z=frontZ;
  }

  /** 镜头取景：两排一起放下，斜俯视（正交相机，缩放调节） */
  _frameLine(total, depth){
    if(!this.camera||!this.controls||!total) return;
    const el=this.renderer&&this.renderer.domElement;
    const w=(el&&el.clientWidth)||1200, h=(el&&el.clientHeight)||700;
    const span=Math.max(total, (depth||0)*1.4)*1.14;
    // 正交相机可视宽度 = frustumSize*aspect/zoom
    const fw=this.camera.right-this.camera.left;
    const zoomW=fw/span;
    const zoomH=(this.camera.top-this.camera.bottom)*(w/h)/span;
    this.camera.zoom=Math.min(zoomW,zoomH,2.4);
    this.camera.far=Math.max(2500, total*2.4);
    this.camera.position.set(total*0.30,Math.max(220,total*0.42),total*0.55);
    this.camera.lookAt(0,30,0);
    this.controls.target.set(0,30,0);
    this.controls.update();
    this.camera.updateProjectionMatrix();
  }

  _buildAllDevices(){
    this.devices.forEach(d=>{
      const group=new T.Group();
      group.userData.key=d.key;
      group.userData.device=d;
      const builder=BUILDERS[d.type]||makeSpectro;
      builder(group);

      // 平台
      const sz=getSize(d.type);
      const plat=new T.Mesh(new T.BoxGeometry(sz[0]+12,2,sz[1]+12),
        new T.MeshStandardMaterial({color:0xcbd5e1,roughness:.7}));
      plat.position.y=1; plat.receiveShadow=false; plat.userData._plat=true; group.add(plat);
      const shade=new T.Mesh(new T.CircleGeometry(1, 20),
        new T.MeshBasicMaterial({color:0x64748b, transparent:true, opacity:0.16, depthWrite:false}));
      shade.rotation.x=-Math.PI/2;
      shade.position.y=0.35;
      shade.scale.set(sz[0]*0.55, sz[1]*0.55, 1);
      shade.userData._shade=true;
      group.add(shade);

      // 位置：2D 分数坐标 → 3D 世界坐标（模型加载后会按真实宽度重排成一条线）
      const wx=this._mapX(d.x + (d.w||0)/2);
      const wz=this._mapZ(d.y + (d.h||0)/2);
      group.position.set(wx,0,wz);
      this.scene.add(group);
      this.deviceGroups[d.key]=group;
      // 有真实模型就异步替换（先显示几何体，模型到了再换，不会白屏）
      const mf=modelFileFor(d.key, d.type);
      if(mf) this._loadModel(d.key, group, mf);

      // CSS2D 标签
      if(this.cssRenderer){
        const div=document.createElement('div');
        div.className='dev-label-3d';
        div.innerHTML=`<span class="ldot3d on"></span>${d.name}`;
        div.style.pointerEvents='none';   // 之前是 auto：鼠标按在标签上就到不了 3D 画布，视角拖不动
        // 点击设备由画布 raycast 统一处理，标签不再单独接事件
        const label=new T.CSS2DObject(div);
        label.position.set(0,getLabelHeight(d.type),0);
        group.add(label);
        this.deviceLabels[d.key]=label;
      }
    });
  }

  // 3 层楼式房间（photo 总览专用）：每层 2 个房间（左右并排，中间走廊 x≈0.5）
  // 每层 = 楼层地板带 + 层标牌 + 电梯井；每房间 = 地毯色块 + 围栏（前端门洞）+ 立柱 + 门匾
  _buildRooms(){
    if(!this.isPhoto || (this.lineOrder && this.lineOrder.length)) return;
    if(!this.cssRenderer) return;
    const groups=(typeof window!=='undefined'&&window.PAGE_GROUPS)?window.PAGE_GROUPS:null;
    const floors=(typeof window!=='undefined'&&window.PAGE_FLOORS)?window.PAGE_FLOORS:null;
    if(!groups||!groups.length) return;
    const colors=[0xd7e9f8,0xd9f0df,0xe7e1f6,0xfdecd8,0xd4efe9,0xfaf0d7]; // 6 区柔和色
    const wallMat=new T.MeshPhysicalMaterial({color:0xffffff,metalness:.05,roughness:.35,
      transparent:true,opacity:.2,side:T.DoubleSide,clearcoat:1,clearcoatRoughness:.1});
    const pillarMat=M.lightGray, frameMat=M.darkMetal;
    const wallH=26, pillarH=120, doorW=150;
    const zones=[];
    // 楼层边界（按每组设备 z 范围聚合）
    const floorRange={};
    groups.forEach(g=>{
      const f=g._floor||1;
      if(!floorRange[f]) floorRange[f]={zMin:Infinity,zMax:-Infinity};
      const keys=g.keys.filter(k=>this.deviceGroups[k]);
      keys.forEach(k=>{ const gp=this.deviceGroups[k]; if(gp){ floorRange[f].zMin=Math.min(floorRange[f].zMin,gp.position.z); floorRange[f].zMax=Math.max(floorRange[f].zMax,gp.position.z); } });
    });
    groups.forEach((g,gi)=>{
      const keys=g.keys.filter(k=>this.deviceGroups[k]);
      if(!keys.length) return;
      let zMin=Infinity,zMax=-Infinity;
      keys.forEach(k=>{ const gp=this.deviceGroups[k]; if(gp){ zMin=Math.min(zMin,gp.position.z); zMax=Math.max(zMax,gp.position.z); } });
      zMin-=15; zMax+=15;
      const side=g._side==='R'?'R':'L';
      // 房间 x 范围（按左右房固定区域，稍留围栏余量）
      const xL = side==='L' ? -545 : 35;
      const xR = side==='L' ? -35 : 545;
      const color=colors[gi%colors.length];
      const zc=(zMin+zMax)/2, zl=zMax-zMin, spanW=xR-xL;
      // 地毯色块
      const carpet=new T.Mesh(new T.PlaneGeometry(spanW,zl),
        new T.MeshStandardMaterial({color,roughness:.9,metalness:.02,transparent:true,opacity:.92}));
      carpet.rotation.x=-Math.PI/2; carpet.position.set((xL+xR)/2,.9,zc);
      carpet.receiveShadow=true; this.scene.add(carpet);
      // 地毯描边
      const edgeMat=new T.LineBasicMaterial({color:0x94a3b8,transparent:true,opacity:.5});
      const pts=[new T.Vector3(xL,1.1,zMin),new T.Vector3(xR,1.1,zMin),
        new T.Vector3(xR,1.1,zMax),new T.Vector3(xL,1.1,zMax),new T.Vector3(xL,1.1,zMin)];
      this.scene.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),edgeMat));
      // 围栏：左右 + 后整墙，前端留门洞
      add(this.scene,box([xL,wallH/2,zc],.5,wallH,zl,wallMat));
      add(this.scene,box([xR,wallH/2,zc],.5,wallH,zl,wallMat));
      add(this.scene,box([(xL+xR)/2,wallH/2,zMin],spanW,wallH,.5,wallMat));
      const segW=(spanW-doorW)/2;
      add(this.scene,box([xL+segW/2,wallH/2,zMax],segW,wallH,.5,wallMat));
      add(this.scene,box([xR-segW/2,wallH/2,zMax],segW,wallH,.5,wallMat));
      // 四角立柱
      [[xL,zMin],[xR,zMin],[xL,zMax],[xR,zMax]].forEach(p=>{
        add(this.scene,cyl([p[0],pillarH/2,p[1]],1.5,pillarH,pillarMat));
      });
      // 顶部横梁
      add(this.scene,box([xL,pillarH,zc],.5,1.2,zl,frameMat));
      add(this.scene,box([xR,pillarH,zc],.5,1.2,zl,frameMat));
      add(this.scene,box([(xL+xR)/2,pillarH,zMin],spanW,1.2,.5,frameMat));
      add(this.scene,box([(xL+xR)/2,pillarH,zMax],spanW,1.2,.5,frameMat));
      // 门匾（CSS2D：编号 + 分区名）
      const div=document.createElement('div');
      div.className='room-plaque-3d';
      div.innerHTML=`<span class="rp-no">${String(gi+1).padStart(2,'0')}</span>${g.label}`;
      const plaque=new T.CSS2DObject(div);
      plaque.position.set((xL+xR)/2,pillarH+26,zMax+6);
      this.scene.add(plaque);
      this.groupLabels.push(plaque);
      zones.push({label:g.label, x0:xL, x1:xR, zMin, zMax, color, side});
    });
    // 楼层结构：楼层地板带 + 电梯井（不渲染 1F/2F/3F 层标牌）
    if(floors && floorRange){
      const floorMat=new T.MeshStandardMaterial({color:0xe3e8ee,roughness:.75,metalness:.04,transparent:true,opacity:.55});
      floors.forEach(fl=>{
        const fr=floorRange[fl.no];
        if(!fr) return;
        const fzc=(fr.zMin+fr.zMax)/2, fzl=fr.zMax-fr.zMin+70;
        // 楼层地板带（横贯全宽，比地毯略深）
        const deck=new T.Mesh(new T.PlaneGeometry(1180,fzl),floorMat);
        deck.rotation.x=-Math.PI/2; deck.position.set(0,.95,fzc);
        deck.receiveShadow=true; this.scene.add(deck);
        // 电梯井（每层左侧尽头：立柱 + 门框）
        add(this.scene,box([-575,26, fzc],2,52,46,M.darkMetal));
        add(this.scene,box([-575,62,fzc],16,16,3,M.lightGray));
        add(this.scene,box([-575,66,fzc],10,4,1,M.screenOn));
      });
    }
    this.roomZones=zones;
  }

  // 分组标题（3D 大标签）：读 app_photo.js 设置的 window.PAGE_GROUPS
  _buildGroupLabels(){
    if(!this.cssRenderer) return;
    if(this.isPhoto) return; // photo 页的组标题由 _buildRooms 渲染为房间门匾
    const groups = (typeof window!=='undefined' && window.PAGE_GROUPS) ? window.PAGE_GROUPS : null;
    if(!groups || !groups.length) return;
    groups.forEach(g=>{
      const firstKey = g.keys.find(k=>this.deviceGroups[k]);
      if(!firstKey) return;
      const first = this.deviceGroups[firstKey];
      const div=document.createElement('div');
      div.className='group-label-3d';
      div.textContent=g.label;
      const label=new T.CSS2DObject(div);
      label.position.set(first.position.x, 26, first.position.z-46);
      this.scene.add(label);
      this.groupLabels.push(label);
    });
  }

  _buildRobot(){
    const robotGroup=new T.Group(); robotGroup.name='robot';
    this.robotGroup=robotGroup;

    const shellMat=new T.MeshPhysicalMaterial({color:0xf8fafc,metalness:.35,roughness:.25,clearcoat:.8,clearcoatRoughness:.1});
    const darkShell=new T.MeshPhysicalMaterial({color:0x1e293b,metalness:.6,roughness:.2,clearcoat:.5,clearcoatRoughness:.15});
    const accentGlow=new T.MeshStandardMaterial({color:0x06b6d4,emissive:0x06b6d4,emissiveIntensity:1.2,metalness:.3,roughness:.2});
    const accentDim=new T.MeshStandardMaterial({color:0x0891b2,metalness:.5,roughness:.3,emissive:0x0891b2,emissiveIntensity:.3});
    const jointMat=new T.MeshStandardMaterial({color:0x475569,metalness:.8,roughness:.2});
    const visorMat=new T.MeshPhysicalMaterial({color:0x0c0a1e,metalness:.9,roughness:.05,clearcoat:1,clearcoatRoughness:.01,transparent:true,opacity:.85});
    const eyeMat=new T.MeshStandardMaterial({color:0x22d3ee,emissive:0x22d3ee,emissiveIntensity:3});

    // 腿
    [-1,1].forEach(s=>{
      add(robotGroup,sph([s*6,44,0],3,jointMat));
      add(robotGroup,cyl([s*6,35,0],2.8,12,shellMat));
      add(robotGroup,sph([s*6,41,0],2.8,shellMat));
      add(robotGroup,sph([s*6,29,0],2.8,shellMat));
      add(robotGroup,sph([s*6,26,0],2.5,jointMat));
      add(robotGroup,cyl([s*6,17,0],2.2,12,darkShell));
      add(robotGroup,sph([s*6,23,0],2.2,darkShell));
      add(robotGroup,sph([s*6,11,0],2.2,darkShell));
      add(robotGroup,sph([s*6,9,0],2,jointMat));
      const foot=add(robotGroup,new T.Mesh(new T.BoxGeometry(7,3,11),darkShell));
      foot.position.set(s*6,4,3); foot.castShadow=true;
      add(robotGroup,box([s*6,4,8.5],5,.6,1,accentDim));
    });

    // 躯干
    add(robotGroup,sph([0,48,0],5,darkShell));
    add(robotGroup,cyl([0,48,0],5,6,darkShell));
    add(robotGroup,sph([0,48,0],5,darkShell));
    add(robotGroup,sph([0,52,0],2.5,jointMat));
    add(robotGroup,cyl([0,57,0],6,6,shellMat));
    add(robotGroup,sph([0,60,0],6,shellMat));
    add(robotGroup,sph([0,54,0],6,shellMat));
    add(robotGroup,cyl([0,68,0],7.5,8,shellMat));
    add(robotGroup,sph([0,72,0],7.5,shellMat));
    add(robotGroup,sph([0,64,0],7.5,shellMat));
    const vL=add(robotGroup,new T.Mesh(new T.BoxGeometry(3,8,.8),accentGlow));
    vL.position.set(-3,68,6.5); vL.rotation.z=.35;
    const vR=add(robotGroup,new T.Mesh(new T.BoxGeometry(3,8,.8),accentGlow));
    vR.position.set(3,68,6.5); vR.rotation.z=-.35;
    const core=add(robotGroup,new T.Mesh(new T.SphereGeometry(1.5,12,12),
      new T.MeshStandardMaterial({color:0xa5f3fc,emissive:0x22d3ee,emissiveIntensity:2})));
    core.position.set(0,72,7);
    add(robotGroup,box([0,65,-6.5],10,14,2,darkShell));

    // 头
    const headGrp=new T.Group(); headGrp.position.set(0,82,0); robotGroup.add(headGrp);
    add(robotGroup,cyl([0,78,0],1.8,4,jointMat));
    const skull=add(headGrp,new T.Mesh(new T.SphereGeometry(5.5,16,12),shellMat));
    skull.scale.set(1,.95,.95); skull.castShadow=true;
    add(headGrp,sph([0,0,-2],4.5,darkShell));
    const visor=add(headGrp,new T.Mesh(new T.SphereGeometry(5.2,16,8,0,Math.PI*2,0,Math.PI/2.2),visorMat));
    visor.position.set(0,1,1); visor.rotation.x=-.1;
    [-1,1].forEach(s=>{
      const eye=add(headGrp,new T.Mesh(new T.BoxGeometry(2.2,.5,.3),eyeMat));
      eye.position.set(s*1.8,1.5,5);
    });
    [-1,1].forEach(s=>{
      const ear=add(headGrp,new T.Mesh(new T.CylinderGeometry(1.2,.8,2,10),darkShell));
      ear.position.set(s*5,0,0); ear.rotation.z=s*Math.PI/2;
    });
    add(headGrp,cyl([0,5,0],.6,3,darkShell));
    const sensor=add(headGrp,new T.Mesh(new T.SphereGeometry(.8,8,8),
      new T.MeshStandardMaterial({color:0x22d3ee,emissive:0x22d3ee,emissiveIntensity:2})));
    sensor.position.set(0,6.8,0);

    // 肩与臂
    robotGroup.userData.shoulders={};
    [-1,1].forEach(s=>{
      const pauldron=add(robotGroup,new T.Mesh(new T.SphereGeometry(3.5,10,8),shellMat));
      pauldron.position.set(s*8,75,0); pauldron.scale.set(1,.7,1); pauldron.castShadow=true;
      add(robotGroup,cyl([s*10,67,0],2,10,shellMat));
      add(robotGroup,sph([s*10,72,0],2,shellMat));
      add(robotGroup,sph([s*10,62,0],2,shellMat));
      add(robotGroup,sph([s*10,60,0],2.2,jointMat));
      const fArm=new T.Group(); fArm.position.set(s*10,60,0); robotGroup.add(fArm);
      robotGroup.userData.shoulders[s]=fArm;
      const forearm=add(fArm,new T.Mesh(new T.CylinderGeometry(1.8,1.4,12,8),darkShell));
      forearm.position.set(0,-7,0); forearm.castShadow=true;
      add(fArm,sph([0,-14,0],1.8,jointMat));
      const hand=add(fArm,new T.Mesh(new T.BoxGeometry(3,3,2),shellMat));
      hand.position.set(0,-17,0); hand.castShadow=true;
      [-1,0,1].forEach(fi=>{
        const finger=add(fArm,new T.Mesh(new T.CylinderGeometry(.35,.2,3,6),shellMat));
        finger.position.set(fi*1,-19.5,0);
      });
      add(robotGroup,box([s*10,67,2.5],1.5,8,.5,accentDim));
    });

    // 机器人标签
    if(this.cssRenderer){
      const rDiv=document.createElement('div'); rDiv.className='robot-label-3d';
      rDiv.innerHTML=`<span class="r-dot3d"></span>${this.isPhoto?'Bot-M · 房间巡视中':'Bot-M 巡航中'}`;
      this.robotLabel=new T.CSS2DObject(rDiv);
      this.robotLabel.position.set(0,95,0);
      robotGroup.add(this.robotLabel);
    }

    if(this.isPhoto && this.roomZones && this.roomZones.length){
      // photo 总览：机器人停在 1 号房（1F 左）门前，沿楼层走廊依次巡 6 个房间
      const first=this.roomZones[0];
      const fx=first.side==='R'?40:-40;
      robotGroup.position.set(fx,0,first.zMax+14);
      this._patrolState={ points:this.roomZones.map(r=>({x:r.side==='R'?40:-40, z:r.zMax+14})), idx:0, holdT:1.5 };
    } else {
      robotGroup.position.set(20,0,0);
    }
    this.scene.add(robotGroup);
  }

  _setupInteraction(){
    const dom=this.renderer.domElement;
    // 双击画布：重置视角（回到初始视野）
    this._dblHandler=(e)=>{ e.preventDefault(); this.resetView(); };
    dom.addEventListener('dblclick', this._dblHandler);
    this._clickHandler=(e)=>{
      const rect=dom.getBoundingClientRect();
      this._mouse.x=((e.clientX-rect.left)/rect.width)*2-1;
      this._mouse.y=-((e.clientY-rect.top)/rect.height)*2+1;
      this._raycaster.setFromCamera(this._mouse,this.camera);
      const targets=[];
      Object.values(this.deviceGroups).forEach(g=>g.traverse(c=>{if(c.isMesh)targets.push(c);}));
      const hits=this._raycaster.intersectObjects(targets);
      if(hits.length){
        let node=hits[0].object;
        while(node&&!node.userData.key)node=node.parent;
        if(node){
          const d=node.userData.device;
          if(d){
            if(this.onDeviceClick) this.onDeviceClick(d.key);
            this._highlight(d.key);
          }
        }
      }
    };
    dom.addEventListener('click', this._clickHandler);

    // 悬停光标
    this._hoverHandler=(e)=>{
      const rect=dom.getBoundingClientRect();
      this._mouse.x=((e.clientX-rect.left)/rect.width)*2-1;
      this._mouse.y=-((e.clientY-rect.top)/rect.height)*2+1;
      this._raycaster.setFromCamera(this._mouse,this.camera);
      const targets=[];
      Object.values(this.deviceGroups).forEach(g=>g.traverse(c=>{if(c.isMesh)targets.push(c);}));
      const hits=this._raycaster.intersectObjects(targets);
      dom.style.cursor = hits.length ? 'pointer' : 'default';
    };
    dom.addEventListener('mousemove', this._hoverHandler);
  }

  _highlight(key){
    Object.keys(this.deviceLabels).forEach(k=>{
      const el=this.deviceLabels[k].element;
      if(!el) return;
      el.style.boxShadow = k===key
        ? '0 5px 24px rgba(16,185,129,.7),0 0 0 2px rgba(16,185,129,.4)'
        : '0 3px 12px rgba(37,99,235,.35)';
    });
    this.selectedKey=key;
  }

  // 由 app.js 每帧调用：根据 char 逻辑坐标同步机器人 3D 位置
  tick(char, activeDevice, running, dt){
    if(!this.robotGroup) return;
    const t=this.clock.getElapsedTime();
    if(this.controls) this.controls.update();

    this._followKey=char.targetKey||activeDevice;
    const onLine=this.lineOrder && this.lineOrder.length;
    if(this.isPhoto && !onLine){
      // 旧的楼层总览：AI 推演时走向目标设备；空闲时在房间门前巡房
      if((running || char.hold) && char.nx!=null && char.ny!=null){
        this._robotFollow(char.nx,char.ny,activeDevice,true,t);
      } else {
        this._robotPatrol(t,dt||0.016);
      }
    } else if(char.nx!=null && char.ny!=null){
      this._robotFollow(char.nx,char.ny,activeDevice,!!running,t);
    }

    // 纯 BO 时镜头跟着机器人；两行产线保持整排取景，不把画面拖走
    if(this.isPhoto && !onLine && running && char.hold && this.robotGroup && this.controls){
      const tx=this.robotGroup.position.x, tz=this.robotGroup.position.z;
      this.controls.target.x += (tx-this.controls.target.x)*0.08;
      this.controls.target.z += (tz-this.controls.target.z)*0.08;
      this.controls.target.y = 40;
    }
    if(!this.isPhoto && !(this.lineOrder&&this.lineOrder.length) && running && this.robotGroup && this.controls){
      const tx=this.robotGroup.position.x, tz=this.robotGroup.position.z;
      this.controls.target.x += (tx-this.controls.target.x)*.04;
      this.controls.target.z += (tz-this.controls.target.z)*.04;
      this.controls.target.y=50;
    }

    // char.x/char.y 是 2D 像素坐标（相对 canvas），需要映射到 3D
    // 机器人移动逻辑已拆分为 _robotFollow（跟随目标设备）与 _robotPatrol（photo 巡房）

    this._tickBlinkers(t);

    // 设备标签状态更新
    if(activeDevice && this.deviceLabels[activeDevice]){
      // 当前激活设备标签高亮
    }

    this.renderer.render(this.scene,this.camera);
    if(this.cssRenderer) this.cssRenderer.render(this.scene,this.camera);
  }

  // 机器人：跟随目标（AI 推演时走向目标设备；GN 巡航）
  /** 设备在 2D 网格上的中心（0~1），用来算角色走到下一台的进度 */
  _normCenter(key){
    const d=(this.devices||[]).find(function(x){ return x.key===key; });
    if(!d) return null;
    return {nx:(d.x||0)+(d.w||0)/2, ny:(d.y||0)+(d.h||0)/2};
  }
  /** 角色站在该设备朝过道的一侧，不站进机身里 */
  _aislePoint(key){
    const g=this.deviceGroups[key];
    if(!g) return null;
    const toward=g.position.z>0?-1:1;
    return {x:g.position.x, z:g.position.z+toward*36};
  }
  /** 两行布局下，按 2D 路程把角色放到对应设备的过道位置 */
  _lineWalk(nx,ny,activeDevice,targetKey){
    const destKey=targetKey||activeDevice;
    const dest=this._aislePoint(destKey);
    if(!dest) return null;
    const src=activeDevice&&activeDevice!==destKey?this._aislePoint(activeDevice):null;
    if(!src) return dest;
    const a=this._normCenter(activeDevice), b=this._normCenter(destKey);
    let u=1;
    if(a&&b){
      const abx=b.nx-a.nx, aby=b.ny-a.ny, len2=abx*abx+aby*aby;
      if(len2>1e-8){
        u=((nx-a.nx)*abx+(ny-a.ny)*aby)/len2;
        if(u<0)u=0; if(u>1)u=1;
      }
    }
    return {x:src.x+(dest.x-src.x)*u, z:src.z+(dest.z-src.z)*u};
  }

  _robotFollow(nx,ny,activeDevice,running,t){
    let tx, tz;
    if(this.lineOrder && this.lineOrder.length){
      const p=this._lineWalk(nx,ny,activeDevice,this._followKey);
      if(p){ tx=p.x; tz=p.z; }
    }
    if(tx==null){ tx=this._mapX(nx); tz=this._mapZ(ny); }
    const pos=this.robotGroup.position;
    pos.x += (tx - pos.x)*0.15;
    pos.z += (tz - pos.z)*0.15;
    const dx=tx-pos.x, dz=tz-pos.z;
    const moving=Math.hypot(dx,dz)>1;
    const sh=this.robotGroup.userData.shoulders;
    if(moving){
      const angle=Math.atan2(dx,dz);
      let da=angle-this.robotGroup.rotation.y;
      while(da>Math.PI)da-=Math.PI*2;
      while(da<-Math.PI)da+=Math.PI*2;
      this.robotGroup.rotation.y += da*0.15;
      const walkPhase=t*6;
      if(sh){
        if(sh[-1]) sh[-1].rotation.x=Math.sin(walkPhase)*.5;
        if(sh[1]) sh[1].rotation.x=-Math.sin(walkPhase)*.5;
      }
      pos.y=Math.abs(Math.sin(walkPhase))*2;
    } else if(running && activeDevice){
      if(sh){
        const wp=t*4;
        if(sh[-1]) sh[-1].rotation.x=-.8+Math.sin(wp)*.3;
        if(sh[1]) sh[1].rotation.x=-.8+Math.sin(wp+Math.PI)*.3;
      }
      pos.y=Math.sin(t*5)*1.5;
      const g=this.deviceGroups[activeDevice];
      if(g){
        const fx=g.position.x-pos.x, fz=g.position.z-pos.z;
        const angle=Math.atan2(fx,fz);
        let da=angle-this.robotGroup.rotation.y;
        while(da>Math.PI)da-=Math.PI*2;
        while(da<-Math.PI)da+=Math.PI*2;
        this.robotGroup.rotation.y += da*0.1;
      }
    } else {
      pos.y=Math.sin(t*1.5)*.8;
      if(sh){
        if(sh[-1]) sh[-1].rotation.x=Math.sin(t*1.2-1)*.08;
        if(sh[1]) sh[1].rotation.x=Math.sin(t*1.2+1)*.08;
      }
    }
  }

  // 机器人：photo 总览空闲时在 6 个房间门前巡逻（走→停留看房→下一间，循环）
  _robotPatrol(t,dt){
    const st=this._patrolState;
    if(!st || !st.points || !st.points.length) return;
    const tg=st.points[st.idx];
    const pos=this.robotGroup.position;
    const dx=tg.x-pos.x, dz=tg.z-pos.z;
    const dist=Math.hypot(dx,dz);
    const sh=this.robotGroup.userData.shoulders;
    if(dist>3){
      const speed=30, step=Math.min(1,(speed*dt)/dist);
      pos.x+=dx*step; pos.z+=dz*step;
      const angle=Math.atan2(dx,dz);
      let da=angle-this.robotGroup.rotation.y;
      while(da>Math.PI)da-=Math.PI*2;
      while(da<-Math.PI)da+=Math.PI*2;
      this.robotGroup.rotation.y += da*0.15;
      const wp=t*6;
      if(sh){
        if(sh[-1]) sh[-1].rotation.x=Math.sin(wp)*.5;
        if(sh[1]) sh[1].rotation.x=-Math.sin(wp)*.5;
      }
      pos.y=Math.abs(Math.sin(wp))*2;
    } else {
      // 到达房间门口：面向房间（朝 -z）停留观察
      let da=Math.PI-this.robotGroup.rotation.y;
      while(da>Math.PI)da-=Math.PI*2;
      while(da<-Math.PI)da+=Math.PI*2;
      this.robotGroup.rotation.y += da*0.12;
      st.holdT-=dt;
      pos.y=Math.sin(t*1.5)*.8;
      if(sh){
        if(sh[-1]) sh[-1].rotation.x=Math.sin(t*1.2-1)*.08;
        if(sh[1]) sh[1].rotation.x=Math.sin(t*1.2+1)*.08;
      }
      if(st.holdT<=0){ st.idx=(st.idx+1)%st.points.length; st.holdT=2.3; }
    }
  }

  /** 只闪那几盏小灯。整棵装配每帧扫一遍会把主线程占死。 */
  _tickBlinkers(t){
    const list=this._blinkers;
    if(!list || !list.length) return;
    const on=Math.sin(t*4)>.5?.6:.2;
    for(let i=0;i<list.length;i++){
      const o=list[i];
      if(o.material) o.material.emissiveIntensity=on;
    }
  }

  /** 窗口收起或页面切到后台时停掉绘制。再打开从当前姿态接着画。 */
  pauseRendering(){
    this._renderActive=false;
  }

  resumeRendering(){
    if(this.disposed || this._renderActive) return;
    this._renderActive=true;
    this._nextDraw=0;
    if(!this._rafId) this._rafId=requestAnimationFrame(this._animateBound);
  }

  /** 小窗口 1 倍像素，放大后最多 1.5。不跟屏幕的 2 倍走。 */
  setPixelCap(cap){
    const next=cap>1 ? 1.5 : 1;
    if(this._pixelCap===next) return;
    this._pixelCap=next;
    if(this._resizeContainer) this._onResize(this._resizeContainer);
  }

  _animate(){
    if(this.disposed) return;
    if(!this._renderActive){
      this._rafId=0;
      return;
    }
    this._rafId=requestAnimationFrame(this._animateBound);
    const nowMs=performance.now();
    if(nowMs < (this._nextDraw||0)) return;
    this._nextDraw=nowMs+33;
    // 空闲渲染（app.js 未接管时）。30 帧够看清动作，不再按屏幕刷新率把显卡打满。
    if(this._selfAnimate){
      const t=this.clock.getElapsedTime();
      this._tickRobotSlide();
      this._pollRobotState();
      this._tickStationMotions();
      if(this.controls) this.controls.update();
      if(this.robotGroup){
        this.robotGroup.position.y=Math.sin(t*1.5)*.8;
        const sh=this.robotGroup.userData.shoulders;
        if(sh){
          if(sh[-1]) sh[-1].rotation.x=Math.sin(t*1.2-1)*.08;
          if(sh[1]) sh[1].rotation.x=Math.sin(t*1.2+1)*.08;
        }
      }
      this._tickBlinkers(t);
      this.renderer.render(this.scene,this.camera);
      if(this.cssRenderer) this.cssRenderer.render(this.scene,this.camera);
    }
  }

  _onResize(container){
    const w=container.clientWidth||window.innerWidth;
    const h=container.clientHeight||window.innerHeight;
    const a=w/h, fs=this.isPhoto?700:640;
    this.camera.left=fs*a/-2; this.camera.right=fs*a/2;
    this.camera.top=fs/2; this.camera.bottom=fs/-2;
    this.camera.updateProjectionMatrix();
    const cap=this._pixelCap==null ? 1 : this._pixelCap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, cap));
    this.renderer.setSize(w,h);
    if(this.cssRenderer) this.cssRenderer.setSize(w,h);
  }

  // 公开 API
  resetView(){
    if(this.lineOrder && this.lineTotal){
      this._frameLine(this.lineTotal, this.lineDepth);
    } else if(this.isPhoto){
      this.camera.position.set(620,560,640);
      this.camera.lookAt(0,0,450);
      this.camera.zoom=1.0;
      this.camera.updateProjectionMatrix();
      if(this.controls) this.controls.target.set(0,0,450);
    } else {
      this.camera.position.set(520,480,520);
      this.camera.lookAt(0,0,80);
      if(this.controls) this.controls.target.set(0,0,80);
    }
    if(this.controls) this.controls.update();
  }

  toggleTopView(){
    const targetY=800;
    const iv=setInterval(()=>{
      this.camera.position.y += (targetY-this.camera.position.y)*.08;
      if(Math.abs(this.camera.position.y-targetY)<2){ this.camera.position.y=targetY; clearInterval(iv); }
    },16);
  }

  focusDevice(key){
    const g=this.deviceGroups[key];
    if(g && this.controls){
      this.controls.target.set(g.position.x,20,g.position.z);
      this._highlight(key);
    }
  }

  setDeviceStatus(key, status){
    const l=this.deviceLabels[key]; if(!l) return;
    const d=this.devices.find(x=>x.key===key);
    const busy = status==='运行中' || status==='busy';
    l.element.innerHTML=`<span class="ldot3d ${busy?'busy':'on'}"></span>${d?d.name:key}`;
  }

  dispose(){
    this.disposed=true;
    if(this._rafId) cancelAnimationFrame(this._rafId);
    window.removeEventListener('resize', this._resizeHandler);
    if(this.renderer){
      if(this._clickHandler) this.renderer.domElement.removeEventListener('click', this._clickHandler);
      if(this._hoverHandler) this.renderer.domElement.removeEventListener('mousemove', this._hoverHandler);
      if(this._dblHandler) this.renderer.domElement.removeEventListener('dblclick', this._dblHandler);
      this.renderer.dispose();
      if(this.renderer.domElement.parentNode)
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
    if(this.cssRenderer && this.cssRenderer.domElement.parentNode)
      this.cssRenderer.domElement.parentNode.removeChild(this.cssRenderer.domElement);
    this.scene=null; this.camera=null; this.renderer=null; this.cssRenderer=null;
    this.controls=null; this.robotGroup=null; this.robotLabel=null;
    this.deviceGroups={}; this.deviceLabels={}; this.groupLabels=[];
  }
}

global.World3D=World3D;
})(typeof window!=='undefined'?window:this);
