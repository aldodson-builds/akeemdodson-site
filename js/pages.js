/* Shared behaviour for the inner pages (/book/ and /chasingthedream/). */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
$('#yr').textContent=new Date().getFullYear();

/* mobile nav */
$('#burger').onclick=()=>$('#navlinks').classList.toggle('open');
$$('#navlinks a').forEach(a=>a.onclick=()=>$('#navlinks').classList.remove('open'));

/* cursor glow */
const glow=$('#glow');
addEventListener('pointermove',e=>{glow.style.left=e.clientX+'px';glow.style.top=e.clientY+'px'});

/* reveal on scroll */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;e.target.classList.add('in');io.unobserve(e.target)}),{threshold:.15});
$$('.rv').forEach((el,i)=>{el.style.transitionDelay=(i%3)*80+'ms';io.observe(el)});

/* 3D book cover follows the pointer */
$$('.cover-stage').forEach(stage=>{
  const cover=stage.querySelector('.cover');
  stage.addEventListener('pointermove',e=>{if(reduce)return;const r=stage.getBoundingClientRect();
    cover.style.transform=`rotateY(${-22+((e.clientX-r.left)/r.width-.5)*30}deg) rotateX(${6-((e.clientY-r.top)/r.height-.5)*16}deg)`});
  stage.addEventListener('pointerleave',()=>cover.style.transform='');
});

/* partner links: while the href is "#", show a "coming soon" note instead of going anywhere */
$$('a.partner').forEach(a=>a.addEventListener('click',e=>{
  if(a.getAttribute('href')!=='#')return;
  e.preventDefault();a.nextElementSibling.textContent='The new partnership packet is on its way. Join the squad to hear when it drops.';
}));

/* signup forms: post to the Vercel function with their list ("book" or "movie") */
const SIGNUP_MSG={
  book:{ok:"You're on the list. Check your inbox for the free Starter Kit.",already:"You're already on the list. We'll be in touch."},
  movie:{ok:"You're in the squad. Check your inbox.",already:"You're already in the squad. Updates are on the way."}
};
$$('form[data-list]').forEach(f=>f.addEventListener('submit',async e=>{
  e.preventDefault();const list=f.dataset.list,ep=f.dataset.endpoint,note=f.nextElementSibling,btn=f.querySelector('button');
  const email=f.email.value.trim(),website=f.website.value;
  if(btn.disabled)return;btn.disabled=true;btn.style.opacity=.6;note.textContent='Adding you to the list…';
  try{
    const r=await fetch(ep,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,list,website})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(d.error||'Something went wrong. Please try again.');
    note.textContent=d.already?SIGNUP_MSG[list].already:SIGNUP_MSG[list].ok;f.reset();
  }catch(err){note.textContent=err.message&&!/fetch|JSON/i.test(err.message)?err.message:'Something went wrong. Please try again.'}
  finally{btn.disabled=false;btn.style.opacity=''}
}));
