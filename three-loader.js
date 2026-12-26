'use strict';
// A single lazy local Three.js dependency shared by the two independent 3D scenes.
(()=>{
 let pending=null;
 window.RownoThreeLoader=()=>{
  if(window.THREE)return Promise.resolve(window.THREE);
  if(pending)return pending;
  pending=new Promise((resolve,reject)=>{
    const existing=[...document.scripts].find(s=>s.src.includes('three.r160.min.js'));
    const script=existing||document.createElement('script');
    const done=()=>window.THREE?resolve(window.THREE):reject(new Error('Brak silnika 3D'));
    script.addEventListener('load',done,{once:true});script.addEventListener('error',()=>reject(new Error('Nie można wczytać silnika 3D')),{once:true});
    if(!existing){script.src='vendor/three.r160.min.js';script.dataset.rownoThree='local';document.head.append(script)}
    setTimeout(()=>window.THREE?resolve(window.THREE):reject(new Error('Brak silnika 3D')),7000);
   }).catch(error=>{pending=null;throw error});
  return pending;
 };
})();
