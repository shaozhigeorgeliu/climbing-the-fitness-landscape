const el=id=>document.getElementById(id);
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let tab='hand',timer,painted=-1;
function modal(html){el('dialogBody').innerHTML=html;el('dialog').showModal()}
el('rules').onclick=()=>modal('<h2>How to play</h2><p>You control one population. Three computer opponents take their own turns. Each player starts with one Trait and one Allele in hand. Survive 15 rounds and finish with the most points from Traits, Alleles, and your secret Objective.</p><ol><li><b>Landscape.</b> The event shifts shared optima. Your fitness values start at 5. Roll one d6 per point of mismatch after defenses. Apply the full roll in every era. Forecast abilities privately show the next card before you choose an axis to adjust. Dice on the upcoming card are rolled at reveal.</li><li><b>Selection.</b> Adjust eligible Alleles toward an optimum. Each matching axis earns a card.</li><li><b>Adapt.</b> Select a hand card, choose its host or effect if needed, then press Play below your cards. Play any number of cards. Use each Trait once per round. Keep up to five Traits, one Allele per Trait. At five, choose a Trait to replace. Switching between Plant and Animal discards your old lineage Traits and their attached Alleles. You keep your Root Traits. Root Traits work with any lineage.</li><li><b>Drift.</b> Draw one card per full ten points below 100 population size, then choose that many discards from hand or gene pool. Trim your hand to seven.</li><li><b>Growth.</b> Add your Fecundity, up to population size 100. At zero, a population is extinct.</li></ol><p>At the end of round five, choose one of your two Objectives. At game end, score only the highest tier you meet on your chosen card: 0, 2, 4, or 6 points.</p>');
el('restart').onclick=()=>{modal('<h2>Start a new game?</h2><p>This replaces the game saved in this browser.</p><button id="confirm" class="primary">Deal new game</button>');el('confirm').onclick=()=>{el('dialog').close();Game.newGame();tab='hand';render()}};
el('handTab').onclick=()=>{tab='hand';render()};el('geneTab').onclick=()=>{tab='gene';render()};
function asCard(c){return typeof c==='string'?Cards.byId[c]:c}
function cardMarkup(c,slot){c=asCard(c);return '<article class="card '+safe(c.type)+'"><img class="specimen" alt="" src="'+cardArt[c.id]+'"><small>'+safe([c.lineage,c.type].filter(Boolean).join(' · '))+'</small><h3>'+safe(c.name)+'</h3>'+(c.type==='trait'?'<small class="trait-axis">Fitness axis · <b>'+safe(Game.axes[c.axis])+'</b></small>':'')+'<p>'+safe(c.text)+'</p>'+(c.points?'<small>'+safe(c.points)+' endgame points</small>':'')+(slot?.allele?'<p><b>'+safe(asCard(slot.allele).name)+'</b> · level '+slot.level+'</p>':'')+'</article>'}
const draft=new Set();
let draftGame,draftKey;
const playGroups=['Play Trait','Attach Allele','Play Mutation'];
function cardControls(actions,s,p){
  const play=['play','traitReaction','attackReaction'].includes(s.phase),exchange=s.phase==='exchange',handOnly=exchange||s.phase==='trim';
  if(!play&&!handOnly&&s.phase!=='drift')return;
  const bar=el('card-controls');
  const choices=actions.filter(a=>a.card&&(play?playGroups.includes(a.group):exchange?a.group==='Exchange':['Hand','Gene pool'].includes(a.group)));
  const byId=new Map(choices.map(a=>[a.card.id,a.card]));
  const expanded=new Set(draft);
  if(!play&&!handOnly)for(const t of p.traits)if(draft.has(t.card.id)&&t.allele)expanded.add(t.allele.id);
  function toggle(id){
    if(draft.has(id))draft.delete(id);
    else{
      if(play)draft.clear();
      const host=p.traits.find(t=>t.allele?.id===id);
      if(host)draft.delete(host.card.id);
      const slot=p.traits.find(t=>t.card.id===id);
      if(slot?.allele)draft.delete(slot.allele.id);
      draft.add(id);
    }
    render();
  }
  function target(tile,card,attachment){
    if(!card||!byId.has(card.id))return;
    const selected=expanded.has(card.id);
    const b=document.createElement('button');
    b.className=attachment?'discard-attachment':'card-hit';
    b.setAttribute('aria-label','Select '+card.name);
    b.setAttribute('aria-pressed',String(selected));
    if(attachment)b.textContent=(selected?'Selected · ':'Select · ')+card.name;
    else{tile.classList.add('playable');tile.classList.toggle('selected-card',selected)}
    b.onclick=()=>toggle(card.id);tile.append(b);
  }
  el('cards').querySelectorAll('.card').forEach((tile,i)=>{
    if(tab==='hand')target(tile,p.hand[i],false);
    else if(!play&&!handOnly){target(tile,p.traits[i].card,false);target(tile,p.traits[i].allele,true)}
  });
  if(!draft.size)return;
  const caption=document.createElement('p'),button=document.createElement('button');
  button.className='primary';bar.append(caption);
  if(play){
    const id=[...draft][0],opts=choices.filter(a=>a.card.id===id);
    if(!opts.length)return;
    caption.textContent=opts[0].card.name;
    const select=document.createElement('select');
    if(opts.length>1){
      select.setAttribute('aria-label','Play option');
      opts.forEach((a,i)=>select.add(new Option(a.label,i)));bar.append(select);
    }
    button.textContent='Play '+opts[0].card.name;
    button.onclick=()=>{
      const move=opts[opts.length>1?select.selectedIndex:0];
      if(move.switchWarning){
        modal('<h2>Switch lineage?</h2><p>'+safe(move.switchWarning)+'</p><button id="stayLineage" autofocus>Keep current lineage</button> <button class="primary" id="changeLineage">Discard and switch</button>');
        el('stayLineage').onclick=()=>el('dialog').close();
        el('changeLineage').onclick=()=>{el('dialog').close();move.run();render()};
      }else{move.run();render()}
    };
  }else{
    const needed=Math.min(byId.size,s.phase==='trim'?p.hand.length-7:s.remaining);
    caption.textContent=expanded.size+' of '+needed+' selected · '+[...expanded].map(id=>byId.get(id)?.name).filter(Boolean).join(', ');
    button.textContent=exchange?'Exchange selected cards':'Discard selected cards';
    button.disabled=expanded.size!==needed;
    button.onclick=()=>{
      if(button.disabled)return;
      for(const id of draft){
        const action=Game.actions().find(a=>a.card?.id===id);
        if(action)action.run();
      }
      draft.clear();render();
    };
  }
  bar.append(button);
  const cancel=document.createElement('button');cancel.textContent='Clear selection';cancel.onclick=()=>{draft.clear();render()};bar.append(cancel);
}
function render(){clearTimeout(timer);const s=Game.state,p=s.players[0],human=s.active===0,era=Math.min(2,Math.max(0,Math.floor((s.round-1)/5))),eras=['Paleozoic','Mesozoic','Cenozoic'];try{localStorage.setItem('fitness-landscape-v1',Game.save())}catch{}
el('roundbar').innerHTML='Round '+s.round+' / 15 <span class="progress">'+Array.from({length:15},(_,i)=>'<b class="'+(i<s.round?'on':'')+'"></b>').join('')+'</span>';el('era').textContent=eras[era]+' era · '+(s.round%5===0?'Mass extinction':'Landscape shift');el('eventName').textContent=s.event?.name||'The opening landscape';el('eventText').textContent=s.event?.text||'The first Landscape resolves before any Trait enters play.';if(s.event && painted!==s.event.id){el('art').src=cardArt[s.event.id];painted=s.event.id}
const key=[s.round,s.active,s.phase,s.revision].join('/');if(draftGame!==s||draftKey!==key){draft.clear();draftGame=s;draftKey=key}el('card-controls').replaceChildren();const v=Game.values(p);el('axes').innerHTML=Game.axes.map((n,i)=>'<div class="axis"><label>'+safe(n)+'<span>'+v[i]+' / '+s.peak[i]+'</span></label><div class="track"><b style="left:'+((s.peak[i]-1)*100/9)+'%"></b><i style="left:'+((v[i]-1)*100/9)+'%"></i></div></div>').join('');
const sharedForecast=Game.publicForecast();
const forecast=sharedForecast||p.forecast;
const visible=forecast&&forecast.round===s.round+1&&(sharedForecast||p.pop>0);
el('forecast').hidden=!visible;
if(visible){
 const card=forecast.card;
 const ranges=card.shifts.map(({axis,op,amount})=>{
  const rolled=amount.startsWith('d'),min=rolled?1:Number(amount),max=rolled?Number(amount.slice(1)):min;
  const value=n=>Math.max(1,Math.min(10,op==='='?n:s.peak[axis]+(op==='+'?n:-n)));
  const a=value(min),b=value(max);
  return Game.axes[axis]+' '+(a===b?a:Math.min(a,b)+'–'+Math.max(a,b));
 });
 el('forecast').innerHTML='<small>'+(sharedForecast?'Revealed to all players':'Your private forecast')+' · round '+forecast.round+'</small><h3>'+safe(card.name)+'</h3><p>'+safe(card.text)+'</p><b>Upcoming optima</b> · '+safe(ranges.join(', '));
}
el('seats').innerHTML=s.players.map((q,i)=>'<div class="seat"><span class="sig" style="background:'+['#365d44','#927246','#507780','#845b6e'][i]+'">'+['❧','✦','❖','✤'][i]+'</span><div><strong>'+safe(q.name)+'</strong><small>'+(i?'Computer':'Human')+' · '+safe(Game.lineage(q)||'Unassigned')+'</small></div><span class="pop"><b>'+q.pop+'</b><small>'+(q.pop===0?'Extinct':'Population')+'</small></span></div>').join('');
const objectives=p.chosen?[p.chosen]:p.objectives;el('obj').innerHTML=objectives.map(o=>{if(typeof o==='string')o=Cards.objectives.find(c=>c.id===o)||{};return '<div class="obj"><img class="objective-art" alt="" src="'+cardArt[o.id]+'"><strong>'+safe(o.name)+'</strong>'+safe(o.text)+'</div>'}).join('');el('log').innerHTML=s.log.slice(0,60).map(x=>'<div class="logline">'+safe(x)+'</div>').join('');
el('handTab').textContent='Hand · '+p.hand.length;el('geneTab').textContent='Gene pool · '+p.traits.length;el('handTab').className=tab==='hand'?'sel':'';el('geneTab').className=tab==='gene'?'sel':'';el('deckCount').textContent=s.deck.length+' in main deck';let cards=tab==='hand'?p.hand.map(c=>cardMarkup(c)):p.traits.map(t=>cardMarkup(t.card,t));el('cards').innerHTML=cards.length?'<div class="cards">'+cards.join('')+'</div>':'<p class="empty">Your '+(tab==='hand'?'hand':'gene pool')+' is empty.</p>';
el('turn').textContent=s.ended?'Final standings':human?(s.pending?'Your reaction':'Your turn'):s.players[s.active].name+'’s turn';el('phase').textContent=s.ended?'Game over':s.phase.replace(/([a-z])([A-Z])/g,'$1 $2');el('actions').replaceChildren();
if(s.ended){el('message').innerHTML='<strong>'+safe(s.log[0])+'</strong>'+(s.results||[]).map(r=>'<p><b>'+safe(r.name)+'</b> · '+(r.pop?r.score+' points ('+r.traitPoints+' Traits, '+r.allelePoints+' Alleles, '+r.objectivePoints+' Objective) · population '+r.pop:'Extinct')+'</p>').join('');return}
el('message').textContent=human?(s.pending?'Select your reaction card in Hand and confirm, or choose Pass. '+(s.log[0]||''):s.phase==='prepare'?'Choose one axis to shift by 1, or keep your values.':s.phase==='exchange'?'Select two cards in Hand, then confirm the exchange or cancel to keep playing.':s.phase==='drift'?'Select cards from your hand or gene pool, then confirm the entire discard. Required: '+s.remaining+'.':s.phase==='trim'?'Discard down to seven cards.':s.log[0]||'Choose an action.'):'Computer opponent is playing.';if(!human){timer=setTimeout(()=>{Game.botStep();render()},240);return}
if(s.phase==='orderLandscape'){
 const top=s.schedule.slice(s.round,s.round+2);
 el('message').innerHTML='<b>Your private inspection</b>'+top.map((card,i)=>'<p><b>'+(i+1)+'. '+safe(card.name)+'</b><br>'+safe(card.text)+'</p>').join('')+(top.length===2&&(top[0].extinction||top[1].extinction||top[0].era!==top[1].era)?'<p>The mass extinction stays in its scheduled round. Any ordinary card sent to the bottom goes just before its own era’s extinction.</p>':'');
}
const actions=Game.actions();cardControls(actions,s,p);const groups=new Map();actions.forEach(a=>{if(playGroups.includes(a.group)||['drift','trim'].includes(s.phase)||(s.phase==='exchange'&&a.card))return;let k=a.group||'Turn';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(a)});for(const [k,list] of groups){let div=document.createElement('div');div.className='actiongroup';let label=document.createElement('strong');label.textContent=k;div.append(label);if(list.length>4){const sel=document.createElement('select');sel.setAttribute('aria-label',k);list.forEach((a,i)=>sel.add(new Option(a.label,i)));const b=document.createElement('button'),hint=document.createElement('small');b.textContent='Confirm';b.onclick=()=>{list[sel.selectedIndex].run();render()};sel.onchange=()=>hint.textContent=list[sel.selectedIndex].detail||'';sel.onchange();div.append(sel,b,hint)}else list.forEach(a=>{const b=document.createElement('button');b.textContent=a.label;b.title=a.detail||'';if(actions.length===1)b.className='primary';b.onclick=()=>{a.run();render()};div.append(b)});el('actions').append(div)}}
let restored=false;try{const saved=localStorage.getItem('fitness-landscape-v1');if(saved)restored=Game.restore(saved)!==false}catch{}if(!restored)Game.newGame();render();
