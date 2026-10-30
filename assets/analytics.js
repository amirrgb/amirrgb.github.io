/* Unlinked daily page counts; detailed first-party analytics requires explicit acceptance. */
(() => {
 'use strict';
 const ENDPOINT='https://amirrajabi-site-analytics.amirrgb369.workers.dev';
 const VERSION='2026-10-30.v1',KEY='ar.analytics.choice.v1',VISITOR='ar.analytics.visitor.v1';
 const disabled=navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1';
 let running=false,visit='',visitor='',started=0,lastTick=0,lastInteraction=0,active=0,visible=0,maxScroll=0,events=[],timer=null,busy=false,cleanup=[],observerList=[],perf={},panel=null;
 const read=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}};
 const write=(key,v)=>{try{localStorage.setItem(key,JSON.stringify(v));}catch{}};
 const remove=(key)=>{try{localStorage.removeItem(key);}catch{}};
 const uid=()=>crypto.randomUUID();
 const elapsed=()=>Math.max(0,Math.round(performance.now()-started));
 const on=(obj,name,handler,opts)=>{obj.addEventListener(name,handler,opts);cleanup.push(()=>obj.removeEventListener(name,handler,opts));};
 function tick(){
  if(!running)return;
  const now=performance.now(),delta=Math.max(0,Math.min(30000,now-lastTick));lastTick=now;
  if(document.visibilityState==='visible'){visible+=delta;if(document.hasFocus()&&now-lastInteraction<60000)active+=delta;}
  const height=document.documentElement.scrollHeight-innerHeight;
  const depth=height>0?Math.round(100*scrollY/height):100;
  maxScroll=Math.max(maxScroll,Math.min(100,Math.max(0,depth)));
 }
 function event(kind,details={}){
  if(!running)return;
  events.push({event_id:uid(),kind,page_path:'/',client_at:new Date().toISOString(),elapsed_ms:elapsed(),...details});
  if(events.length>100)events.splice(0,events.length-100);
 }
 function metadata(){
  let zone='';try{zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch{}
  let referrer='';try{referrer=new URL(document.referrer).origin;}catch{}
  return {language:navigator.language||'',timezone:zone,referrer,screen_width:screen.width,screen_height:screen.height,viewport_width:innerWidth,viewport_height:innerHeight};
 }
 function payload(batch){
  tick();return {consent:true,consent_version:VERSION,visit_id:visit,visitor_id:visitor,meta:metadata(),active_ms:Math.round(active),visible_ms:Math.round(visible),elapsed_ms:elapsed(),max_scroll:maxScroll,performance:perf,events:batch};
 }
 async function send(final=false){
  if(!running||(!final&&busy))return;
  const currentVisit=visit,batch=events.splice(0,20),body=JSON.stringify(payload(batch));
  if(final){
   if(navigator.sendBeacon&&navigator.sendBeacon(ENDPOINT+'/v1/collect',new Blob([body],{type:'text/plain;charset=UTF-8'})))return;
  }
  busy=true;
  try{const result=await fetch(ENDPOINT+'/v1/collect',{method:'POST',body,headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',keepalive:true,referrerPolicy:'no-referrer'});if(!result.ok&&running&&visit===currentVisit)events.unshift(...batch);}
  catch{if(running&&visit===currentVisit)events.unshift(...batch);}finally{if(visit===currentVisit)busy=false;if(events.length>100)events.length=100;}
 }
 function stop(){
  running=false;clearInterval(timer);timer=null;
  cleanup.forEach(fn=>fn());cleanup=[];observerList.forEach(o=>o.disconnect());observerList=[];
  events=[];busy=false;
 }
 function start(){
  if(running||disabled)return;
  try{
   const saved=read(VISITOR),now=Date.now();
   visitor=saved&&typeof saved.id==='string'&&/^[0-9a-f-]{36}$/i.test(saved.id)?saved.id:uid();
   write(VISITOR,{id:visitor});
   visit=uid();started=performance.now();lastTick=started;lastInteraction=started;active=visible=maxScroll=0;events=[];perf={};running=true;
   on(document,'visibilitychange',()=>{tick();event('visibility');void send(true);});
   on(window,'pagehide',()=>{event('page_exit');void send(true);});
   on(window,'pageshow',e=>{if(e.persisted){lastTick=performance.now();lastInteraction=lastTick;void send();}});
   for(const name of ['pointerdown','keydown','scroll','touchstart'])on(window,name,()=>{lastInteraction=performance.now();},{passive:true});
   on(document,'click',e=>{
    const link=e.target instanceof Element?e.target.closest('a'):null;if(!link)return;
    const href=link.getAttribute('href')||'';
    if(href.startsWith('mailto:'))event('email_click');
    else {try{const u=new URL(href,location.href);
     if(u.origin===location.origin&&u.pathname==='/assets/Amir_Rajabi_Academic_CV.pdf')event('cv_download');
     else if(u.protocol==='https:'&&u.origin!==location.origin)event('outbound_click',{target:u.origin+u.pathname});
    }catch{}}
    void send();
   });
   if('IntersectionObserver'in window){
    const seen=new Set(),io=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting&&!seen.has(entry.target.id)){seen.add(entry.target.id);event('section_view',{section:entry.target.id});}}},{threshold:0.2});
    document.querySelectorAll('main section[id]').forEach(s=>io.observe(s));observerList.push(io);
   }
   try{
    const nav=performance.getEntriesByType('navigation')[0];
    if(nav){perf.ttfb_ms=nav.responseStart;perf.dom_content_loaded_ms=nav.domContentLoadedEventEnd;perf.load_ms=nav.loadEventEnd;perf.navigation_ms=nav.duration;}
    const fcp=performance.getEntriesByName('first-contentful-paint')[0];if(fcp)perf.fcp_ms=fcp.startTime;
    if('PerformanceObserver'in window){
     const lcp=new PerformanceObserver(list=>{const entries=list.getEntries();if(entries.length)perf.lcp_ms=entries[entries.length-1].startTime;});lcp.observe({type:'largest-contentful-paint',buffered:true});observerList.push(lcp);
     let windowStart=0,windowLast=0,windowScore=0,maxCls=0;
     const cls=new PerformanceObserver(list=>{for(const entry of list.getEntries()){if(entry.hadRecentInput)continue;if(entry.startTime-windowLast<1000&&entry.startTime-windowStart<5000){windowScore+=entry.value;}else{windowStart=entry.startTime;windowScore=entry.value;}windowLast=entry.startTime;maxCls=Math.max(maxCls,windowScore);}perf.cls=maxCls;});
     cls.observe({type:'layout-shift',buffered:true});observerList.push(cls);
    }
   }catch{}
   timer=setInterval(()=>{tick();if(running&&performance.now()-started>86400000){stop();return;}void send();},15000);
   event('page_view');void send();
  }catch{stop();}
 }
 function choose(accepted){
  if(accepted&&!disabled){write(KEY,{accepted:true,version:VERSION,expires:Date.now()+180*86400000});start();}
  else {
   stop();write(KEY,{accepted:false,version:VERSION,expires:Date.now()+180*86400000});
   remove(VISITOR);
  }
  if(panel){panel.remove();panel=null;}
 }
 function showChoice(focus=false){
  if(panel){if(focus)panel.querySelector('button')?.focus();return;}
  panel=document.createElement('aside');panel.setAttribute('role','region');panel.setAttribute('aria-label','Optional site analytics');
  Object.assign(panel.style,{position:'fixed',bottom:'12px',left:'auto',right:'12px',width:'calc(100% - 24px)',maxWidth:'330px',margin:'0',zIndex:'1000',padding:'12px',border:'1px solid #bdcdd9',borderRadius:'7px',background:'#fff',color:'#243246',boxShadow:'0 4px 24px #24324624',font:'12px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif'});
  const p=document.createElement('p');p.style.margin='0 0 9px';
  p.textContent=disabled?'Your privacy signal is enabled. Optional analytics is off.':'This site records anonymous visit counts. Detailed analytics is optional. ';
  if(!disabled){const more=document.createElement('a');more.href='/privacy.html';more.textContent='Privacy';p.append(more);}
  panel.append(p);
  const buttons=document.createElement('div');Object.assign(buttons.style,{display:'flex',flexWrap:'wrap',gap:'8px'});
  const button=(label,handler)=>{const b=document.createElement('button');b.type='button';b.textContent=label;Object.assign(b.style,{font:'inherit',padding:'5px 12px',border:'1px solid #bdcdd9',borderRadius:'4px',background:'#f4f7fa',color:'#243246',cursor:'pointer'});b.addEventListener('click',handler);buttons.append(b);};
  if(!disabled){button('Accept',()=>choose(true));button('Reject',()=>choose(false));
   if(visitor){button('Delete my recorded visits',()=>{const body=JSON.stringify({visit_id:visit,visitor_id:visitor});stop();void fetch(ENDPOINT+'/v1/forget',{method:'POST',body,headers:{'Content-Type':'text/plain'},credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>{if(r.ok){choose(false);}else{p.textContent='Deletion could not be confirmed. Please retry or contact arajabi@aut.ac.ir. Optional analytics is now stopped.';}}).catch(()=>{p.textContent='Deletion could not be confirmed. Please retry or contact arajabi@aut.ac.ir. Optional analytics is now stopped.';});});}
  }else button('Close',()=>choose(false));
  panel.append(buttons);document.body.append(panel);if(focus)buttons.querySelector('button')?.focus();
 }
 const footer=document.querySelector('footer');
 if(footer){const link=document.createElement('a');link.href='/privacy.html';link.textContent='Privacy';link.addEventListener('click',e=>{e.preventDefault();showChoice(true);});footer.append(link);}
 const choice=read(KEY);
 if(!disabled&&choice?.version===VERSION&&choice.expires>Date.now()){if(choice.accepted===true)start();}
 else if(!disabled)showChoice();
 // An unlinked daily counter. No browser/visitor metadata or identifier is sent.
 if(!disabled && !(choice?.version===VERSION && choice.expires>Date.now() && choice.accepted===false)) {
  void fetch(ENDPOINT+'/v1/count',{method:'POST',body:'{}',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{});
 }
})();
