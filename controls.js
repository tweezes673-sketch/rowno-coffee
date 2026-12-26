'use strict';
(() => {
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let openControl = null, seq = 0;
  function enhance(root) {
    closeOpen(false);
    for (const select of root.querySelectorAll('select')) {
      if (select.dataset.customSelect) continue;
      select.dataset.customSelect = 'true';
      const originalLabel = select.closest('label');
      const field = document.createElement('div'), label = document.createElement('span');
      field.className = 'select-field';
      label.className = 'field-label';
      label.id = 'select-label-' + (++seq);
      label.textContent = originalLabel ? Array.from(originalLabel.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim() : (select.getAttribute('aria-label')||'Wybór');
      const parent = originalLabel || select;
      parent.before(field); field.append(label, select);
      if (originalLabel) originalLabel.remove();
      select.classList.add('native-select-hidden');
      select.tabIndex = -1; select.setAttribute('aria-hidden','true');
      const wrap = document.createElement('div');
      wrap.className = 'select-wrap';
      const trigger = document.createElement('button');
      trigger.type = 'button'; trigger.className = 'select-trigger';
      trigger.setAttribute('aria-haspopup','listbox'); trigger.setAttribute('aria-expanded','false');
      const value = document.createElement('span');
      value.id = 'select-value-' + seq;
      const icon = document.createElement('span');
      icon.className = 'select-chevron'; icon.setAttribute('aria-hidden','true');
      trigger.setAttribute('aria-labelledby', label.id + ' ' + value.id);
      trigger.append(value,icon);
      const list = document.createElement('div');
      list.className = 'select-menu'; list.id='select-options-'+seq;
      list.setAttribute('role','listbox'); list.setAttribute('aria-labelledby',label.id); list.hidden=true;
      trigger.setAttribute('aria-controls',list.id);
      const opts = Array.from(select.options).map((option,i)=>{
        const btn = document.createElement('button');
        btn.type='button';btn.className='select-option';btn.setAttribute('role','option');btn.tabIndex=-1;
        btn.dataset.index=i;btn.disabled=option.disabled;btn.textContent=option.textContent;
        list.append(btn);
        btn.addEventListener('click',()=>choose(i));
        btn.addEventListener('keydown',e=>onOptionKey(e,i));
        return btn;
      });
      wrap.append(trigger,list); field.append(wrap);
      const control = {field,trigger,list,wrap,close};
      function synchronize() {
        value.textContent=select.selectedOptions[0]?.textContent||'Wybierz';
        opts.forEach((b,i)=>b.setAttribute('aria-selected',String(i===select.selectedIndex)));
      }
      function close(focus=true) {
        if(list.hidden)return;
        list.hidden=true;trigger.setAttribute('aria-expanded','false');wrap.classList.remove('open-up');
        if(openControl===control)openControl=null;
        if(focus&&trigger.isConnected)trigger.focus({preventScroll:true});
      }
      function open() {
        if(openControl&&openControl!==control)openControl.close(false);
        list.hidden=false;trigger.setAttribute('aria-expanded','true');openControl=control;
        const r=trigger.getBoundingClientRect();
        wrap.classList.toggle('open-up', innerHeight-r.bottom<Math.min(list.scrollHeight,240)+12 && r.top>180);
        synchronize(); const b=opts[select.selectedIndex]||opts.find(x=>!x.disabled); b?.focus({preventScroll:true});b?.scrollIntoView({block:'nearest'});
      }
      function choose(i) {
        if(opts[i]?.disabled)return;
        select.selectedIndex=i;synchronize();select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));
        close(true);
      }
      function move(i,dir) {
        let n=i;
        for(let k=0;k<opts.length;k++){n=(n+dir+opts.length)%opts.length;if(!opts[n].disabled){opts[n].focus({preventScroll:true});opts[n].scrollIntoView({block:'nearest'});return}}
      }
      function onOptionKey(e,i){
        if(['ArrowDown','ArrowUp','Home','End','Escape','Tab','Enter',' '].includes(e.key))e.stopPropagation();
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();move(i,e.key==='ArrowDown'?1:-1)}
        else if(e.key==='Home'||e.key==='End'){e.preventDefault();const valid=opts.filter(x=>!x.disabled);(e.key==='Home'?valid[0]:valid.at(-1))?.focus()}
        else if(e.key==='Escape'){e.preventDefault();close(true)}
        else if(e.key==='Tab'){close(false)}
        else if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(i)}
      }
      trigger.addEventListener('click',()=>list.hidden?open():close(true));
      trigger.addEventListener('keydown',e=>{
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();open()}
        else if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();close(true)}
      });
      select.addEventListener('change',synchronize);
      synchronize();
    }
  }
  function closeOpen(focus=false){if(openControl)openControl.close(focus)}
  document.addEventListener('pointerdown',e=>{if(openControl&&!openControl.field.contains(e.target))closeOpen(false)});
  function setupFAQ(){
    for(const detail of document.querySelectorAll('.info details')){
      const summary=detail.querySelector('summary'),content=detail.querySelector('.faq-content');if(!summary||!content)continue;
      let animation=null,wanted=detail.open;
      summary.addEventListener('click',e=>{
        if(reduced()){animation?.cancel();animation=null;content.style.height='';content.style.opacity='';return}
        e.preventDefault();wanted=!wanted;const from=detail.open?content.getBoundingClientRect().height:0;animation?.cancel();detail.open=true;
        const to=wanted?content.scrollHeight:0;
        animation=content.animate([{height:from+'px',opacity:wanted?.55:1},{height:to+'px',opacity:wanted?1:.1}],{duration:wanted?235:190,easing:'cubic-bezier(.16,1,.3,1)',fill:'forwards'});
        animation.onfinish=()=>{animation.cancel();animation=null;if(!wanted)detail.open=false;content.style.height='';content.style.opacity=''};
      });
    }
  }
  window.RownoControls=Object.freeze({enhance,closeOpen,setupFAQ});
  setupFAQ();
})();
