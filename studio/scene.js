// Metres, Y up. The oche is at X = 0. Both boards face -X.
function createStudio(canvas, renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:true})) {
  const T = THREE, V = T.Vector3, pi = Math.PI;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(35,1,.005,25);
  function place(parent, object, x=0,y=0,z=0) {
    parent.add(object);
    object.position.set(x,y,z);
    return object;
  }
  const group = (parent,...xyz) => place(parent,new T.Group(),...xyz);
  const mat = (color,metalness=0,roughness=.65) => new T.MeshStandardMaterial({color,metalness,roughness});
  const flat = color => new T.MeshBasicMaterial({color});
  const skin = mat(0xbdbab0,.08), shirt = mat(0x10504c), dark = mat(0x172428);
  const gold = mat(0xffbf40,.33,.35), steel = mat(0xdce5e4,.65,.25);
  const guide = flat(0xffd65b), white = flat(0xfff4c8);
  function mesh(parent,geo,material,...xyz) {
    return place(parent,new T.Mesh(geo,material),...xyz);
  }
  const sphere = new T.SphereGeometry(1,32,22);
  function oval(parent,m,x,y,z,a,b,c) {
    const o = mesh(parent,sphere,m,x,y,z);
    o.scale.set(a,b,c);
    return o;
  }
  function disc(parent,m,x,r,length) {
    const o = mesh(parent,new T.CylinderGeometry(r,r,length,96),m,x);
    o.rotation.z = pi/2;
    return o;
  }
  // Elliptical sections with optional centre offsets for asymmetrical muscles.
  function loft(parent,m,sections) {
    const points=[], faces=[], n=40;
    sections.forEach(([y,a,b=a,x=0,z=0],i)=>{
      for(let j=0;j<n;j++){
        const angle=j*2*pi/n;
        points.push(x+a*Math.cos(angle),y,z+b*Math.sin(angle));
        const k=i*n+j, l=i*n+(j+1)%n;
        if(i) faces.push(k-n,k,l,l,l-n,k-n);
      }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    return mesh(parent,geo,m);
  }
  scene.add(new T.HemisphereLight(0xf5fcff,0x77918a,1.2));
  place(scene,new T.DirectionalLight(0xffebc9,2.5),2,4,2);
  const rimLight=place(scene,new T.DirectionalLight(0x7dffef,3),1,1,-3);
  place(scene,new T.DirectionalLight(0xfff2dd,1.4),-3,2,0);

  // Generate the board locally so its numbers and wire beds stay sharp at zoom.
  const board=group(scene,2.37,1.73,0);
  const face=document.createElement('canvas');
  face.width=face.height=1536;
  const ctx=face.getContext('2d');
  ctx.translate(768,768);
  ctx.scale(3.4,3.4);
  ctx.fillStyle='#141819';
  ctx.fillRect(-226,-226,452,452);
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.font='bold 21px Arial';
  function bed(r,a,b,color) {
    ctx.beginPath();
    ctx.moveTo(0,0);
    ctx.arc(0,0,r,a,b);
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
    ctx.lineWidth=.8;
    ctx.strokeStyle='#c4bfae';
    ctx.stroke();
  }
  [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5].forEach((num,i)=>{
    const angle=i*pi/10-pi/2, bright=i%2;
    [170,162,107,99].forEach((r,j)=>bed(r,angle-pi/20,angle+pi/20,
      j%2 ? (bright?'#f8e5bb':'#151818') : (bright?'#009761':'#e52c37')));
    ctx.fillStyle='#fff9e8';
    ctx.fillText(num,194*Math.cos(angle),194*Math.sin(angle));
  });
  bed(16,0,2*pi,'#079966');
  bed(6.35,0,2*pi,'#d62936');
  const texture=new T.CanvasTexture(face);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  // A separate perforated face keeps the steel board texture intact.
  const electronic=document.createElement('canvas');
  electronic.width=electronic.height=face.width;
  const holes=electronic.getContext('2d');
  holes.drawImage(face,0,0);
  holes.translate(768,768);
  holes.scale(3.4,3.4);
  holes.fillStyle='rgba(0,0,0,.63)';
  for(let r=0;r<=168;r+=4){
    const count=Math.max(1,Math.round(2*pi*r/4));
    for(let i=0;i<count;i++){
      const angle=2*pi*i/count;
      holes.beginPath();
      holes.arc(r*Math.sin(angle),r*Math.cos(angle),1.48,0,2*pi);
      holes.fill();
    }
  }
  const softTexture=new T.CanvasTexture(electronic);
  softTexture.colorSpace=T.SRGBColorSpace;
  softTexture.anisotropy=4;
  const faceMaterial=new T.MeshBasicMaterial({map:texture});
  board.name='Board';
  disc(board,dark,.027,.226,.053);
  disc(board,steel,.003,.227,.003);
  disc(board,dark,.063,.297,.046);
  disc(board,white,.046,.29,.009);
  mesh(board,new T.CircleGeometry(.226,128),faceMaterial).rotation.y=-pi/2;
  // Slatted back wall with a soft pool of light behind the surround.
  const wall=document.createElement('canvas');
  wall.width=2048;
  wall.height=1024;
  const paint=wall.getContext('2d');
  const wash=paint.createRadialGradient(1024,535,20,1024,535,880);
  wash.addColorStop(0,'#53716b');
  wash.addColorStop(.38,'#243b38');
  wash.addColorStop(1,'#091413');
  paint.fillStyle=wash;
  paint.fillRect(0,0,2048,1024);
  for(let i=0;i<2048;i+=26){
    paint.fillStyle='#0007';
    paint.fillRect(i,0,5,1024);
    paint.fillStyle='#ffffff15';
    paint.fillRect(i+5,0,1,1024);
  }
  paint.globalCompositeOperation='destination-in';
  const fade=paint.createLinearGradient(0,0,2048,0);
  fade.addColorStop(0,'transparent');
  fade.addColorStop(.34,'white');
  fade.addColorStop(.66,'white');
  fade.addColorStop(1,'transparent');
  paint.fillStyle=fade;
  paint.fillRect(0,0,2048,1024);
  const wallMap=new T.CanvasTexture(wall);
  wallMap.colorSpace=T.SRGBColorSpace;
  const panel=mesh(scene,new T.PlaneGeometry(7.2,3.6),new T.MeshBasicMaterial({map:wallMap,transparent:true}),2.46,1.8);
  panel.rotation.y=-pi/2;
  const rim=mesh(board,new T.TorusGeometry(.303,.006,8,128),white,.058);
  rim.rotation.y=pi/2;
  const floor=group(scene);
  const grid=new T.GridHelper(10,40,0x739f90,0x598b7e);
  grid.material.transparent=true;
  grid.material.opacity=.16;
  floor.add(grid);
  mesh(floor, new T.BoxGeometry(.026,.015,1.3),gold,.013,.007,0);

  const player=group(scene), body=group(player);
  const head=group(body,-.157,1.495,-.149);
  const skull=new T.BufferGeometry();
  skull.setAttribute('position', new T.Float32BufferAttribute(headMesh.position,3));
  skull.setIndex(headMesh.index);
  skull.computeVertexNormals();
  const faceMesh=mesh(head,skull,skin,0,-.647,-.035);
  faceMesh.scale.setScalar(.11);
  for(const side of [-1,1]) oval(head,skin,side*.034,.162,.107,.014,.014,.014);
  head.rotation.y=1.46;
  head.rotation.x=-.045;
  const trunk=group(body,-.165,0,-.153);
  trunk.rotation.y=-.95;
  loft(trunk,shirt,[[.82,.13,.108],[.86,.163,.119],[.945,.159,.114],[.96,.167,.117],
    [.975,.16,.113],[1.08,.147,.11],[1.21,.173,.124],[1.32,.204,.128],
    [1.407,.219,.115],[1.45,.21,.098],[1.48,.16,.085],[1.515,.083,.071],[1.52,0]]);
  loft(trunk,dark,[[1.495,.094,.08],[1.535,.077,.065],[1.536,.036,.032]]);
  loft(trunk,gold,[[1.529,.081,.068],[1.535,.079,.066]]);
  // Print a curved jersey wordmark across the back.
  const badge=document.createElement('canvas');
  badge.width=512;
  badge.height=128;
  const ink=badge.getContext('2d');
  ink.font='italic 900 104px Arial';
  ink.fillStyle='#fff5cd';
  ink.textAlign='center';
  ink.fillText('OCHE',256,103);
  const print=new T.CanvasTexture(badge);
  print.colorSpace=T.SRGBColorSpace;
  const jersey=mesh(trunk,new T.CylinderGeometry(.123,.131,.059,40,1,true,-.69,1.38),
    new T.MeshStandardMaterial({map:print,transparent:true}),0,1.362,0);
  jersey.scale.x=1.67;
  for(const y of [1.28,1.265]) loft(trunk,gold,[[y,.2,.129],[y+.005,.2,.129]]);

  oval(trunk,dark,0,.86,0,.16,.12,.106);
  for(const [y,r,m] of [[.91,.166,gold]]) {
    loft(trunk,m,[[y-.009,r,r*.72],[y,r,r*.72]]);
  }
  for(const side of [-1,1]){
    const leg=group(player,side>0?-.126:-.45,0,side>0?0:-.29);
    loft(leg,dark,[[.06,.055],[.13,.054],[.31,.066,.066,side>0?0:.024],[.44,.06,.06,side>0?0:.034],[.49,.065,.065,side>0?0:.047],
      [.65,.082,.089,side>0?.012:.097],[.87,.099,.1,side>0?.025:.198],[.94,.065,.065,side>0?.025:.21]]);
    const foot=group(leg);
    foot.rotation.y=side>0?.83:.3;
    oval(foot,dark,.028,.063,0,.132,.059,.061);
    oval(foot,skin,.03,.023,0,.14,.022,.064);
    oval(foot,gold,.037,.04,0,.135,.009,.06);
  }
  const resting=group(body,-.318,1.4,-.298);
  resting.rotation.z=pi+.18;
  loft(resting,skin,[[0,.047],[.2,.054],[.32,.041],[.38,.046,.045,-.03],
    [.56,.029,.028,-.161],[.65,.04,.03,-.229],[.72,0,0,-.25]]);
  function sleeve(arm) {
    loft(arm,shirt,[[-.077,0],[-.061,.053],[-.028,.079],[.018,.084],[.09,.076],[.163,.071]]);
    loft(arm,gold,[[.16,.072],[.17,.072]]);
    loft(arm,dark,[[.17,.072],[.179,.072],[.18,.044]]);
  }
  sleeve(resting);
  const upper=group(body,-.051,1.405,0);
  sleeve(upper);
  loft(upper,skin,[[.13,.054],[.18,.059],[.218,.054],[.27,.044],[.316,.04],[.347,.018],[.35,0]]);
  const fore=group(body);
  loft(fore,skin,[[-.037,0],[-.026,.029],[0,.039],[.044,.046],[.078,.045],
    [.13,.039],[.19,.032]]);
  const hand=group(body);
  const up=new V(0,1,0);
  // Hand coordinates are millimetres relative to the wrist. Skin the rest
  // mesh with the original metacarpal and phalanx weight boundaries.
  const anatomy=new T.BufferGeometry();
  anatomy.setIndex(handMesh.index);
  const vertices=new T.Float32BufferAttribute(handMesh.position.flat(),3);
  anatomy.setAttribute('position',vertices);
  const palm=mesh(hand,anatomy,skin);
  palm.name='Throwing hand';
  palm.scale.setScalar(.001);
  palm.frustumCulled=false;
  const joints=handMesh.joints.map(chain=>chain.map(p=>new V(...p)));
  const rest=handMesh.position.map(p=>new V(...p));
  const gripOffset=new V(-.008,.103,-.050);
  const gripAngle=.12;
  const flex=(angle,spread=0)=>new V(spread,Math.cos(angle),-Math.sin(angle)).normalize();
  // Directions for the three segments of each digit, from base to tip.
  // The thumb opposes the pads, with the spare digits folded back.
  const closed=[
    [new V(-9,12.5,-20),new V(9,29,-19.5),new V(9,21,-2)],
    [flex(.604,.12),flex(1.30,.13),flex(2.34,.08)],
    [flex(.394,.01),flex(1.45,.04),flex(2.60,.03)],
    [flex(.31,-.01),flex(1.245,-.02),flex(2.18,-.03)]
  ];
  const tucked=[
    null,null,
    [flex(1.21),flex(2.73),flex(3.82)],
    [flex(1.26),flex(2.76),flex(3.83)],
    [flex(1.32),flex(2.72),flex(3.78)]
  ];
  const extended=[
    [new V(-20,15,-8),new V(-19,27,-9),new V(-6,21,-3)],
    [flex(.06,-.06),flex(.16,-.06),flex(.23,-.05)],
    [flex(.07),flex(.21),flex(.29)],
    [flex(.12,.05),flex(.33,.04),flex(.45,.03)],
    [flex(.18,.13),flex(.43,.10),flex(.59,.08)]
  ];
  function rotations(i,directions){
    const chain=joints[i], orientation=new T.Quaternion();
    return directions.map((dir,k)=>{
      const axis=chain[k+1].clone().sub(chain[k]).normalize().applyQuaternion(orientation);
      const q=new T.Quaternion().setFromUnitVectors(axis,dir.clone().normalize());
      return orientation.premultiply(q).clone();
    });
  }
  const grips=[2,3,4].map(count=>joints.map((_,i)=>rotations(i,i<count?closed[i]:tucked[i])));
  const clearThumb=rotations(0,[new V(-9,9,-24),new V(5,18,-31),new V(8,17,-14)]);
  const relax=extended.map((dirs,i)=>rotations(i,dirs));
  const bones=Array.from({length:15},()=>new T.Matrix4());
  const temp=new V(),out=new V();
  let lastOpen,lastCount,lastFinish;
  function articulate(count,open,finish){
    if(open===lastOpen && count===lastCount && finish===lastFinish)return;
    lastFinish=finish;
    lastOpen=open;
    lastCount=count;
    joints.forEach((chain,i)=>{
      const origin=chain[0].clone();
      const amount=i>=count ? finish : Math.pow(open,[.70,.81,.93,.97][i]);
      const chainPose=grips[count-2][i];
      const q=new T.Quaternion();
      chainPose.forEach((rot,k)=>{
        // Interpolate each joint relative to its parent so a folded
        // fingertip never takes a shortcut through the palm.
        const relative=pose=>k===0?pose[k].clone():pose[k-1].clone().invert().multiply(pose[k]);
        const joint=relative(chainPose);
        if(i===0)joint.slerp(relative(clearThumb),amount).slerp(relative(relax[i]),finish);
        else joint.slerp(relative(relax[i]),amount);
        q.multiply(joint);
        const translation=temp.copy(chain[k]).applyQuaternion(q).negate().add(origin);
        bones[i*3+k].makeRotationFromQuaternion(q).setPosition(translation);
        origin.copy(chain[k+1]).applyMatrix4(bones[i*3+k]);
      });
    });
    rest.forEach((p,index)=>{
      out.copy(p);
      for(const [bone,weight] of handMesh.weights[index]){
        out.addScaledVector(temp.copy(p).applyMatrix4(bones[bone]).sub(p),weight);
      }
      vertices.setXYZ(index,out.x,out.y,out.z);
    });
    vertices.needsUpdate=true;
    anatomy.computeVertexNormals();
  }

  // Stitch the wrist to the last forearm ring in forearm coordinates.
  // The outer edge follows the hand even when it rolls at the finish.
  const cuff=new T.BufferGeometry();
  const boundary=handMesh.wrist;
  const n=boundary.length;
  const bridge=new T.BufferAttribute(new Float32Array(3*n*3),3);
  const triangles=[];
  for(let i=0;i<n;i++){
    const a=2*pi*i/n-pi;
    bridge.setXYZ(i,.032*Math.cos(a),.19,.032*Math.sin(a));
    for(let row=0;row<2;row++){
      const k=row*n+i,l=row*n+(i+1)%n;
      triangles.push(k,k+n,l+n,l+n,l,k);
    }
  }
  cuff.setIndex(triangles);
  cuff.setAttribute('position',bridge);
  mesh(fore,cuff,skin).frustumCulled=false;
  const wristRotation=new T.Quaternion();
  function connectWrist(){
    wristRotation.copy(fore.quaternion).invert().multiply(hand.quaternion);
    boundary.forEach((index,i)=>{
      temp.fromBufferAttribute(vertices,index).multiplyScalar(.001).applyQuaternion(wristRotation);
      bridge.setXYZ(i+n,bridge.getX(i)*.48+temp.x*.55,.223+.22*temp.y,bridge.getZ(i)*.48+temp.z*.55);
      bridge.setXYZ(i+2*n,temp.x,.265+temp.y,temp.z);
    });
    bridge.needsUpdate=true;
    cuff.computeVertexNormals();
  }

  const release=.593;

  const dart=group(scene);
  dart.name='Dart';
  const steelPoint=disc(dart,steel,.04,.0015,.036);
  const plasticPoint=mesh(dart,new T.CylinderGeometry(.00105,.003,.026,24),mat(0xf5fbff),.037);
  plasticPoint.rotation.z=-pi/2;
  plasticPoint.name='Soft point';
  steelPoint.name='Steel point';
  disc(dart,steel,0,.0046,.049);
  for(let i=-10;i<=10;i++) disc(dart,i%3?dark:gold,i*.0022,.00485,.001);
  disc(dart,dark,-.048,.0028,.05);
  disc(dart,gold,-.034,.0031,.005);
  const shape = new T.Shape();
  shape.moveTo(-.053,0);
  shape.lineTo(-.076,.017);
  shape.lineTo(-.095,.014);
  shape.lineTo(-.086,0);
  gold.side=T.DoubleSide;
  for(let i=0;i<4;i++) mesh(dart,new T.ShapeGeometry(shape),gold).rotation.x=i*pi/2+.5;
  const ring=(parent,r,t,m)=>mesh(parent,new T.TorusGeometry(r,t,10,72),m);
  const copies=new Map();
  for(const part of dart.children){
    if(!copies.has(part.material)){
      const copy=part.material.clone();
      copy.transparent=true;
      copies.set(part.material,copy);
    }
    part.material=copies.get(part.material);
  }
  const dartMaterials=[...copies.values()];
  const balance=ring(dart,.009,.0008,guide);
  balance.rotation.y=pi/2;
  const pivot=ring(body,.054,.003,guide);
  const anchor=ring(player,.165,.005,guide);
  anchor.rotation.x=pi/2;
  anchor.position.set(-.1,.012,0);
  const path=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:49},()=>new V())),
    new T.LineDashedMaterial({color:0xffd35c,dashSize:.033,gapSize:.022}));
  scene.add(path);
  const ease=(t,a,b)=>{
    const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return u*u*(3-2*u);
  };
  // Cubic Hermite keys store cycle fraction, angle in radians and angular
  // velocity per cycle. Carry velocity through release and settle at the finish.
  function track(t,keys){
    for(let i=1;i<keys.length;i++){
      const [b,y,v=0]=keys[i];
      if(t>b)continue;
      const [a,x,u=0]=keys[i-1];
      const dt=b-a,k=(t-a)/dt;
      return x+(y-x)*k*k*(3-2*k)+dt*k*(1-k)*(u*(1-k)-v*k);
    }
    return keys.at(-1)[1];
  }
  const armKeys=[[0,.075],[.18,.11],[.49,-.70],[.55,-.638,4],
    [release,-.165,34],[.63,.936,16],[.69,1.29],[.79,1.265,-.9],[1,.075]];
  const wristKeys=[[0,.033],[.22,.061],[.49,.23],[.565,.208,-1],
    [release,.035,-17],[.641,-1.39,-19],[.703,-1.94],[.77,-1.9,1],[1,.033]];
  const liftKeys=[[0,-.165],[.20,-.14],[.48,-.155],[release,-.145,.3],
    [.66,.26,4],[.716,.322],[.78,.295,-1.3],[1,-.165]];
  function pose(t,lesson,bad){
    const throwing=lesson==='throw';
    const draw=lesson==='aim'?ease(t,.28,.71)-ease(t,.81,1):0;
    const fault=throwing&&bad?ease(t,.625,.72)-ease(t,.74,1):0;
    const drop=throwing&&bad?ease(t,.46,.585)-ease(t,.74,1):0;
    const angle=throwing?track(t,armKeys)-.52*fault:.09-.78*draw;
    const lift=throwing?track(t,liftKeys)-.35*drop:-.147;
    const flare=bad&&lesson==='aim'?.5*draw:0;
    upper.rotation.set(.16+flare,0,lift-pi/2,'ZXY');
    fore.position.copy(up).applyQuaternion(upper.quaternion).multiplyScalar(.314).add(upper.position);
    fore.rotation.z=-angle;
    hand.position.copy(up).applyQuaternion(fore.quaternion).multiplyScalar(.265).add(fore.position);
    const roll=throwing?ease(t,release,.719)-ease(t,.799,1):0;
    let wrist=throwing?track(t,wristKeys)+.65*fault:.045+.16*draw;
    if(lesson==='grip')wrist+=(bad?-.37:.055*Math.sin(2*pi*t));
    hand.rotation.set(0,-.83*roll,wrist,'ZXY');
    return gripOffset.clone().applyQuaternion(hand.quaternion).add(hand.position);
  }

  let width=0,height=0,previous='';
  return function render(s,theme) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const key=[s.t,s.tip,s.module,s.mistake,s.guides,s.gripStyle,s.camPreset,s.cam.yaw,s.cam.pitch,s.cam.dist,w,h,theme].join();
    if(previous===key||!w||!h)return scene;
    previous=key;
    if(width!==w||height!==h){
      width=w;height=h;
      renderer.setPixelRatio(Math.min(devicePixelRatio,2));
      renderer.setSize(w,h,false);
    }
    const {module:lesson,t,mistake:bad,cam,guides}=s;
    const grip=lesson==='grip', stance=lesson==='stance', aim=lesson==='aim';
    const soft=s.tip==='soft';
    const distanceToBoard=soft?2.44:2.37;
    board.position.x=distanceToBoard;
    panel.position.x=distanceToBoard+.09;
    faceMaterial.map=soft?softTexture:texture;
    steelPoint.visible=!soft;
    plasticPoint.visible=soft;
    floor.visible=stance;
    panel.visible=!grip;
    const accent=theme==='christmas'?0xffd35c:0xc8ff4d;
    shirt.color.set(theme==='christmas'?0x10504c:0x26395b);
    gold.color.set(accent);
    copies.get(gold).color.set(accent);
    for(const object of [trunk,upper,resting,board])object.visible=!grip;
    rimLight.color.set(grip?0xffecd4:0x7dffef);
    rimLight.intensity=grip?2:3;
    guide.color.set(bad?0xff5768:accent);
    path.material.color.copy(guide.color);
    body.rotation.z=stance&&bad?.07*Math.sin(t*2*pi):0;
    const start=pose(release,'throw',bad);
    const launchAngle=hand.rotation.z+gripAngle;
    const held=pose(t,lesson,bad);
    const open=lesson==='throw'?ease(t,release,.615)-ease(t,.84,.978):0;
    const finish=lesson==='throw'?ease(t,.617,.68)-ease(t,.79,.894):0;
    articulate(s.gripStyle,open,finish);
    connectWrist();
    const pitch=gripAngle+hand.rotation.z;
    const flight=lesson==='throw'&&t>=release&&t<.949;
    // Keep the launch speed comparable across the two throwing distances.
    const u=Math.min(1,Math.max(0,(t-release)/(soft?.176:.17)));
    const end=new V(distanceToBoard-(soft?.046:.054),bad?1.61:1.833,0);
    // Constant horizontal speed and a gravity term in normalised flight time.
    // The point penetrates the board by about 4 mm at impact.
    const arc=u=>new V().lerpVectors(start,end,u).add(new V(0,(soft?.216:.202)*u*(1-u),0));
    dart.position.copy(flight?arc(u):held);
    if(stance)dart.position.applyQuaternion(body.quaternion);
    dart.rotation.z=flight?launchAngle+.024*Math.sin(pi*u)-(soft?launchAngle:.208)*u:pitch;
    // Fade the spent dart before the next repetition. Never resize the barrel.
    const opacity=lesson==='throw'?1-ease(t,.825,.89)+ease(t,.95,.995):1;
    dart.visible=opacity>0;
    for(const material of dartMaterials)material.opacity=opacity;

    balance.visible=guides&&grip;
    anchor.visible=guides&&stance;
    anchor.scale.setScalar(1+.08*Math.sin(4*pi*t));

    pivot.visible=guides&&!grip&&(!stance||t>.68);
    pivot.position.copy(fore.position);
    pivot.position.z+=.052;
    path.visible=guides&&!grip&&(!stance||t>.68);
    if(path.visible){
      const pos=path.geometry.attributes.position;
      for(let j=0;j<pos.count;j++){
        const v=j/(pos.count-1);
        const p=aim||stance?new V(.01,1.665,-.02).lerp(new V(distanceToBoard,1.833,0),v):arc(v);
        pos.setXYZ(j,p.x,p.y,p.z);
      }
      pos.needsUpdate=true;
      path.computeLineDistances();
      path.frustumCulled=false;
    }
    const preset=s.camPreset;
    head.visible=!grip;
    const target=grip?held.clone().add(new V(-.008,-.025,0)):
      stance?new V(.13,.845,0):new V(.67,1.565,0);
    let distance=grip?.295:stance?4.28:2.15;
    if(preset==='default'&&!stance&&!grip){
      target.set(.64,1.57,0);
      distance=1.68;
    }
    if((aim&&preset==='default')||(!grip&&preset==='rear')){
      target.set(.78,1.655,.025);
      distance=1.13;
    }
    if(preset==='side'||preset==='top'){
      if(!grip&&!stance){target.set(1.04,1.58,0);distance=2.92;}
    }
    camera.aspect=w/h;
    camera.fov=2*Math.atan(Math.tan(.30)*Math.max(1,(stance?1:1.86)/camera.aspect))*180/pi;
    camera.updateProjectionMatrix();
    const d=distance*cam.dist;
    camera.position.set(Math.sin(cam.yaw)*Math.cos(cam.pitch),Math.sin(cam.pitch),Math.cos(cam.yaw)*Math.cos(cam.pitch))
      .multiplyScalar(d).add(target);
    camera.lookAt(target);
    renderer.render(scene,camera);
    return scene;
  };
}
