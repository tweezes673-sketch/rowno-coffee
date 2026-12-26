'use strict';
/* V5. Real volumetric, sealed gusset pouch. No network, no scrolling capture.
   THREE r160.1 is vendored locally; images are original photographic textures.
   The original high-resolution photo stays visible at the resting first hero,
   and remains the fallback if WebGL is unavailable. */
(() => {
  const stage=document.getElementById('stage'),hero=document.querySelector('.hero');
  if(!stage||!hero)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const mobile=matchMedia('(max-width: 700px)');const tiny=matchMedia('(max-width: 359px)');const lowPower=typeof navigator.deviceMemory==='number'&&navigator.deviceMemory<=2;const photoOnly=()=>tiny.matches||lowPower;
  const H=2.58, W=1.48;
  const poses=[-4,4,-3,5,-5,2,-2];
  const colors=['#a04e37','#744570','#977144','#a14b68','#557744','#bd8542','#568b80'];
  let renderer=null,scene=null,camera=null,group=null,canvas=null,materials=null,beans=[],cache=new Map(),initializing=false,ready=false,activeIndex=0,raf=0,loadToken=0,visible=true,failed=false,textureSet=null,software=false;
  stage.dataset.engine='photo';stage.dataset.progress='0';stage.dataset.rotation='0';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function loadScript(src){if(src.includes('three.r160.min.js')&&window.RownoThreeLoader)return window.RownoThreeLoader();return new Promise((ok,fail)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=fail;document.head.append(s)})}
  function width(v){return W*(.958+.033*Math.sin(Math.PI*v)-.038*Math.max(0,1-v/.06)-.026*Math.max(0,(v-.92)/.08))}
  function depth(v){
    let t=.18+.39*Math.pow(Math.sin(Math.PI*v),.64);
    if(v>.86){const s=clamp((v-.86)/.10,0,1);t=t*(1-s)+.033*s}
    if(v<.045)t=.105+(t-.105)*(v/.045);
    return t;
  }
  function edgeZ(v){return depth(v)*.36}
  function xAt(u,v){return (u-.5)*width(v)}
  function yAt(v){return H*(v-.5)}
  function faceZ(u,v,sign){
    const t=depth(v);
    const bulge=t*(.36+.14*Math.sin(Math.PI*u));
    const folds=(Math.pow(Math.abs(v-.5)*2,3))*Math.sin(u*19+v*20)*Math.sin(Math.PI*u)*.018*(1-Math.max(0,(v-.92)/.08));
    return sign*(bulge+folds);
  }
  function surface(nu,nv,fn){
    const pos=[],uv=[],ix=[];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){let u=i/nu,v=j/nv,p=fn(u,v);pos.push(p[0],p[1],p[2]);uv.push(u,v)}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,d=a+nu+1,c=d+1;ix.push(a,b,d,b,c,d)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
  }
  function makePouch(){
    materials={
      front:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.83,metalness:.025,side:THREE.FrontSide}),
      back:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.84,metalness:.018,side:THREE.FrontSide}),
      side:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.88,metalness:.02,side:THREE.FrontSide}),
      seam:new THREE.MeshStandardMaterial({color:new THREE.Color(colors[0]),roughness:.8,metalness:.04})
    };
    group=new THREE.Group();
    const parts=[
      ['front',surface(mobile.matches?16:24,mobile.matches?28:40,(u,v)=>[xAt(u,v),yAt(v),faceZ(u,v,1)])],
      ['back',surface(30,48,(u,v)=>[xAt(1-u,v),yAt(v),faceZ(u,v,-1)])],
      ['side',surface(mobile.matches?8:11,mobile.matches?28:40,(u,v)=>[-width(v)/2+.067*Math.sin(Math.PI*u)*Math.sin(Math.PI*v),yAt(v),(u*2-1)*edgeZ(v)])],
      ['side',surface(14,48,(u,v)=>[width(v)/2-.067*Math.sin(Math.PI*u)*Math.sin(Math.PI*v),yAt(v),(1-u*2)*edgeZ(v)])],
      ['side',surface(24,5,(u,v)=>[xAt(u,1),yAt(1),(1-v*2)*edgeZ(1)])],
      ['side',surface(24,5,(u,v)=>[xAt(u,0),yAt(0),(v*2-1)*edgeZ(0)])]
    ];
    for(const [name,geo] of parts){const m=new THREE.Mesh(geo,materials[name]);m.name=name+'-surface';group.add(m)}
    // The crimp has actual small raised ribs; top and bottom faces close the volume.
    const ribGeo=new THREE.BoxGeometry(1,.005,.006),ribs=new THREE.InstancedMesh(ribGeo,materials.seam,10),dummy=new THREE.Object3D();
    let rIndex=0;
    for(let i=0;i<5;i++){const v=.947+i*.009,y=yAt(v),z=edgeZ(v)+.003;
      for(let sign of [-1,1]){dummy.position.set(0,y,sign*z);dummy.scale.set(width(v)*.965,1,1);dummy.updateMatrix();ribs.setMatrixAt(rIndex++,dummy.matrix)}}
    ribs.instanceMatrix.needsUpdate=true;ribs.name='heat-seal-ribs';group.add(ribs);
    group.name='Rowno-gusset-pouch';
    scene.add(group);
  }
  function imageFrom(source){
    return new Promise((resolve,reject)=>{let img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=source})
  }
  async function map(source){
    const img=await imageFrom(source),tex=new THREE.Texture(img);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());tex.needsUpdate=true;return tex;
  }
  async function loadPack(i){
    if(cache.has(i))return cache.get(i);
    const promise=(async()=>{const p=textureSet.packs[i];const result={front:await map(p.front),back:await map(p.back),side:await map(p.side)};if(renderer&&typeof renderer.initTexture==='function')Object.values(result).forEach(t=>renderer.initTexture(t));return result})();
    cache.set(i,promise);return promise;
  }
  async function selectPack(i){
    const token=++loadToken;activeIndex=i;
    try{
      const p=await loadPack(i);
      if(token!==loadToken||!renderer)return;
      materials.front.map=p.front;materials.back.map=p.back;materials.side.map=p.side;materials.seam.color.set(colors[i]);
      [materials.front,materials.back,materials.side].forEach(m=>m.needsUpdate=true);
      stage.dataset.texture=String(i);
      render();const preload=()=>{loadPack((i+1)%7).catch(()=>{});loadPack((i+6)%7).catch(()=>{})};if('requestIdleCallback' in window)requestIdleCallback(preload,{timeout:550});else setTimeout(preload,220);
    }catch{fallback('photo-fallback')}
  }
  async function makeBeans(){
    const img=await imageFrom(textureSet.bean),sharp=new THREE.Texture(img);sharp.colorSpace=THREE.SRGBColorSpace;sharp.needsUpdate=true;
    const c=document.createElement('canvas');c.width=192;c.height=192;
    const ctx=c.getContext('2d');ctx.clearRect(0,0,192,192);ctx.filter='blur(5px)';
    const aspect=img.width/img.height,w=156,h=w/aspect;ctx.drawImage(img,(192-w)/2,(192-h)/2,w,h);
    const blurred=new THREE.CanvasTexture(c);blurred.colorSpace=THREE.SRGBColorSpace;
    for(let i=0;i<(mobile.matches?2:4);i++){
      const a=new THREE.Sprite(new THREE.SpriteMaterial({map:sharp,transparent:true,opacity:1,depthWrite:false}));
      const b=new THREE.Sprite(new THREE.SpriteMaterial({map:blurred,transparent:true,opacity:0,depthWrite:false}));
      a.name='bean-sharp';b.name='bean-depth-blur';scene.add(a,b);beans.push({a,b,phase:i*Math.PI/2,aspect});
    }
  }
  function viewport(){
    if(!renderer||!camera)return;
    const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight),aspect=w/h;
    const scale=software?(mobile.matches?.8:.85):(mobile.matches?1:1.35);renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,scale));stage.dataset.resolutionScale=String(renderer.getPixelRatio());
    renderer.setSize(w,h,false);
    const half=H*.55;camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
  }
  function fallback(state){
    stage.dataset.engine=state;
    stage.classList.remove('show-three');stage.dataset.rotation='0';stage.dataset.progress='0';
    if(canvas)canvas.style.opacity='0';
  }
  function animateScene(p){
    const yaw=-.13+p*Math.PI*2;
    group.rotation.set(.025+Math.sin(p*Math.PI)*.11,yaw,(poses[activeIndex]||0)*Math.PI/180+Math.sin(p*3.1)*.07);
    group.position.x=Math.sin(p*Math.PI*2)*.24;
    group.scale.setScalar(mobile.matches?.79:1);group.position.y=(mobile.matches?-.19:-.035)+Math.sin(p*Math.PI)*.07;
    for(let i=0;i<beans.length;i++){
      const bean=beans[i],t=bean.phase+p*Math.PI*3.1;
      const z=Math.sin(t)*.98,x=Math.cos(t)*(mobile.matches?.91:1.57),y=.36*Math.sin(t*1.5+i)+((i%2)? .39:-.38);
      const near=clamp((z+.23)/1.13,0,1),blur=Math.max(0,near-.38)*1.45;
      const s=(mobile.matches?.19:.26)+near*(mobile.matches?.08:.16);bean.a.position.set(x,y,z);bean.b.position.copy(bean.a.position);
      bean.a.scale.set(s,s/bean.aspect,1);bean.b.scale.set(s*1.22,s*1.22,1);
      bean.a.material.rotation=t*.73;bean.b.material.rotation=t*.73;
      bean.a.material.opacity=1-blur;bean.b.material.opacity=blur;bean.a.visible=bean.a.material.opacity>.025;bean.b.visible=blur>.025;
    }
    stage.dataset.rotation=yaw.toFixed(3);
    stage.dataset.orbit=String(beans.length);
  }
  function render(){
    if(!ready||!renderer||!visible||document.hidden)return;
    const r=hero.getBoundingClientRect();
    const p=clamp(-r.top/(r.height*.86),0,1);
    stage.dataset.progress=p.toFixed(4);
    if(p<.017||reduce.matches||photoOnly()){fallback(p<.017?'three-ready':reduce.matches?'photo-reduced':'photo-mobile');return}
    if(stage.dataset.texture!==String(activeIndex)){stage.dataset.engine='photo-loading';stage.classList.remove('show-three');canvas.style.opacity='0';return}
    stage.dataset.engine='three';
    stage.classList.add('show-three');
    canvas.style.opacity='1';
    animateScene(p);
    try{renderer.render(scene,camera);stage.dataset.drawCalls=String(renderer.info.render.calls);stage.dataset.triangles=String(renderer.info.render.triangles)}catch(e){failed=true;ready=false;fallback('photo-fallback')}
  }
  function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;render()})}
  async function initialize(){
    if(ready||initializing||failed||photoOnly()||reduce.matches){if(photoOnly())fallback('photo-mobile');else if(reduce.matches)fallback('photo-reduced');return}
    initializing=true;
    try{
      // Probe before loading the library; old GPUs and privacy settings retain photos.
      const probe=document.createElement('canvas');
      const ctx=probe.getContext('webgl2')||probe.getContext('webgl');
      if(!ctx)throw new Error('WebGL unavailable');
      probe.width=1;probe.height=1;
      if(!window.THREE)await loadScript('vendor/three.r160.min.js');
      if(!window.ROWNO_TEXTURES)await loadScript('vendor/pack-textures.js');
      textureSet=window.ROWNO_TEXTURES;
      renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true});
      renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
      try{const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info'),name=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';software=/swiftshader|llvmpipe|software/i.test(name||'')}catch{}
      stage.dataset.rendererClass=software?'software':'hardware-or-unknown';
      canvas=renderer.domElement;canvas.id='pack-canvas';canvas.setAttribute('aria-hidden','true');canvas.style.opacity='0';stage.append(canvas);
      scene=new THREE.Scene();
      camera=new THREE.OrthographicCamera(-3,3,1.5,-1.5,.1,30);camera.position.set(0,0,6);camera.lookAt(0,0,0);
      scene.add(new THREE.AmbientLight(0xffffff,1.7));
      const key=new THREE.DirectionalLight(0xfff0de,1.0);key.position.set(-3,5,6);scene.add(key);
      const fill=new THREE.DirectionalLight(0xecf5ff,.42);fill.position.set(4,1,-1);scene.add(fill);
      makePouch();viewport();await makeBeans();await selectPack(activeIndex);
      // Compile materials and upload the initial texture while the original still photo is visible.
      // The first user scroll must not pay the shader compilation cost.
      animateScene(0);renderer.compile(scene,camera);renderer.render(scene,camera);
      ready=true;stage.dataset.engine='three-ready';stage.dataset.geometry='closed-gusset-6-surfaces';stage.dataset.vertices=String(group.children.reduce((sum,m)=>sum+(m.geometry?.attributes.position.count||0),0));stage.dataset.orbit=String(beans.length);
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;ready=false;fallback('photo-fallback')});
      render();if(reduce.matches||photoOnly())fallback(reduce.matches?'photo-reduced':'photo-mobile');
    }catch(e){failed=true;fallback('photo-fallback');console.warn('Równo: zdjęcie zamiast WebGL ('+e.message+')')}
    finally{initializing=false}
  }
  window.addEventListener('rowno:slide',e=>{activeIndex=e.detail.index;if(ready){stage.classList.remove('show-three');canvas.style.opacity='0';selectPack(activeIndex)}});
  window.addEventListener('resize',()=>{if(photoOnly()||reduce.matches){fallback(reduce.matches?'photo-reduced':'photo-mobile');return}if(!ready)initialize();else{viewport();schedule()}});
  window.addEventListener('scroll',()=>{if(!ready&&!failed)initialize();else schedule()},{passive:true});
  if('IntersectionObserver' in window)new IntersectionObserver(items=>{visible=items[0].isIntersecting;if(visible)schedule()},{threshold:.01}).observe(hero);
  reduce.addEventListener('change',()=>{if(reduce.matches)fallback('photo-reduced');else initialize()});
  mobile.addEventListener('change',()=>{if(photoOnly())fallback('photo-mobile');else if(!ready)initialize();else{viewport();schedule()}});tiny.addEventListener('change',()=>{if(photoOnly())fallback('photo-mobile');else{initialize();viewport();schedule()}});
  activeIndex=Number(stage.dataset.index||0);
  if(photoOnly()||reduce.matches)fallback(photoOnly()?'photo-mobile':'photo-reduced');
  else if('requestIdleCallback' in window)requestIdleCallback(initialize,{timeout:350});else setTimeout(initialize,180);
})();
