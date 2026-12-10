import {operationIcon} from './operation-icons.js';
const titles={placed_at:'Move / Copy',move_by:'Move',moved:'Placement',translated:'Translate',profile:'Sketch',__add__:'Join',__sub__:'Cut',__and__:'Intersect',fork:'Copy',difference:'Cut',union:'Join'};
export const humanLabel = name => name.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
export function operationTitle(operation,mode){const name=operation.split('.').at(-1);const title=titles[name]||humanLabel(name);return name==='extrude' && ['cut','join'].includes(mode)?`${title} · ${humanLabel(mode)}`:title;}
const lengths=new Set(['distance','depth','radius','diameter','width','height','length','thickness','offset','major_radius','minor_radius']);
export function parameterUnit(key){return lengths.has(key)||['position','translation','origin','point'].includes(key)?'mm':'';}
export function scalarText(value){if(value===null)return 'Automatic';if(typeof value==='number')return Number.isInteger(value)?String(value):Number(value.toPrecision(10)).toString();return String(value);}
export function createOperationPanel({onClose}) {
  const panel=document.createElement('section');panel.id='operation-panel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','false');panel.setAttribute('aria-labelledby','operation-panel-title');
  const header=document.createElement('header'),glyph=document.createElement('span'),title=document.createElement('h2');title.id='operation-panel-title';
  const close=document.createElement('button');close.type='button';close.textContent='×';close.title='Close operation';close.setAttribute('aria-label','Close operation');
  header.append(glyph,title,close);
  const subtitle=document.createElement('p');subtitle.className='operation-subtitle';
  const body=document.createElement('div');body.className='operation-fields';
  const status=document.createElement('p');status.className='operation-status';status.setAttribute('role','status');
  const footer=document.createElement('footer'),done=document.createElement('button');done.type='button';done.textContent='Done';footer.append(done);
  panel.append(header,subtitle,body,status,footer);document.body.append(panel);
  function hide(notify=true){const wasOpen=!panel.hidden;panel.hidden=true;if(notify&&wasOpen)onClose();}
  close.addEventListener('click',()=>hide());done.addEventListener('click',()=>hide());
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();hide();}});
  let drag;
  header.addEventListener('pointerdown',event=>{if(event.target.closest('button'))return;const rect=panel.getBoundingClientRect();drag={x:event.clientX-rect.left,y:event.clientY-rect.top};header.setPointerCapture(event.pointerId);event.preventDefault();});
  function clamp(x,y){panel.style.right='auto';panel.style.left=`${Math.max(0,Math.min(innerWidth-panel.offsetWidth,x))}px`;panel.style.top=`${Math.max(0,Math.min(innerHeight-panel.offsetHeight,y))}px`;}
  header.addEventListener('pointermove',event=>{if(drag)clamp(event.clientX-drag.x,event.clientY-drag.y);});
  header.addEventListener('pointerup',()=>{drag=null;});header.addEventListener('pointercancel',()=>{drag=null;});
  const resize=()=>{if(!panel.hidden){const r=panel.getBoundingClientRect();clamp(r.left,r.top);}};window.addEventListener('resize',resize);
  function field(parent,key,value,label=humanLabel(key)) {
    if(Array.isArray(value)){
      if(value.length===3 && value.every(v=>typeof v==='number')){
        const row=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=label;row.className='operation-vector';row.append(legend);
        value.forEach((v,i)=>field(row,key,v,['X','Y','Z'][i]));parent.append(row);return;
      }
      const group=document.createElement('details');group.open=value.length<=3;const summary=document.createElement('summary');summary.textContent=`${label} · ${value.length} selected`;group.append(summary);
      value.forEach((v,i)=>field(group,key,v,`${label} ${i+1}`));parent.append(group);return;
    }
    if(value && typeof value==='object'){
      if(value.feature!=null || value.sketch!=null){field(parent,key,`${value.sketch!=null?'Sketch':'Feature'} ${value.sketch??value.feature}`,label);return;}
      if(value.count!=null && Array.isArray(value.sample)){
        const group=document.createElement('details'),summary=document.createElement('summary');summary.textContent=`${label} · ${value.count} items`;group.append(summary);
        for(const [i,v] of value.sample.entries())field(group,key,v,`Sample ${i+1}`);
        const note=document.createElement('p');note.textContent='Only these samples were recorded.';group.append(note);parent.append(group);return;
      }
      const group=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=label;group.append(legend);
      for(const [k,v] of Object.entries(value))field(group,k,v);parent.append(group);return;
    }
    const row=document.createElement('label');row.className='operation-field';const caption=document.createElement('span');caption.textContent=label;
    const control=document.createElement('span');control.className='operation-value';
    const input=document.createElement('input');input.readOnly=true;input.setAttribute('aria-label',label);
    if(typeof value==='boolean'){input.type='checkbox';input.checked=value;input.disabled=true;}else {input.type='text';input.value=scalarText(value);input.title=input.value;}
    control.append(input);const unit=typeof value==='number'?parameterUnit(key):'';
    if(unit){const suffix=document.createElement('span');suffix.textContent=unit;control.append(suffix);}
    row.append(caption,control);parent.append(row);
  }
  return {
    get opened(){return !panel.hidden;},hide,
    status(message){status.textContent=message;},
    show(feature,steps=[]){
      title.textContent=operationTitle(feature.operation,feature.parameters?.operation);glyph.innerHTML=operationIcon(feature.operation);subtitle.textContent=`Operation ${feature.id} · Recorded parameters · Read-only`;body.replaceChildren();status.textContent='Loading operation…';
      if(feature.parents?.length)field(body,'inputs',feature.parents.map(id=>`Feature ${id}`),'Input geometry');
      function parameters(parent,node){
        const entries=Object.entries(node.parameters||{});
        if(entries.length)for(const [key,value] of entries)field(parent,key,value);
        else {const args=(node.arguments||[]).filter(v=>!(v&&typeof v==='object'&&!Array.isArray(v)&&(v.feature!=null||v.sketch!=null)));
          if(args.length)args.forEach((v,i)=>field(parent,`parameter_${i+1}`,v));
          else {const note=document.createElement('p');note.textContent='No additional parameters recorded.';parent.append(note);}}
      }
      if(steps.length>1){for(const step of steps){const group=document.createElement('details');group.open=true;const summary=document.createElement('summary');summary.textContent=`${operationTitle(step.operation)} · ${step.id}`;group.append(summary);parameters(group,step);body.append(group);}}
      else parameters(body,feature);
      if(feature.source){const source=document.createElement('p');source.className='operation-source';source.textContent=`${feature.source.file}:${feature.source.line}`;body.append(source);}
      panel.hidden=false;resize();close.focus({preventScroll:true});
    },
    dispose(){window.removeEventListener('resize',resize);panel.remove();}
  };
}
