(() => {
  'use strict';
  const axes = ['Dispersal','Size','Fecundity','Plasticity','Specialization','Immunity'];
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const die = sides => 1 + Math.floor(Math.random() * sides);
  function shuffle(list) {
    const a = list.slice();
    for (let i=a.length-1; i>0; i--) { const j=die(i+1)-1; [a[i],a[j]]=[a[j],a[i]]; }
    return a;
  }
  const kind = c => c.type.toLowerCase();
  let s;
  const actor = () => s.players[s.active];
  const say = message => { s.log.unshift(message); if (s.log.length>150) s.log.pop(); };
  const lineage = p => p.traits.find(t=>['Animal','Plant'].includes(t.card.lineage))?.card.lineage || 'Unassigned';
  function values(p) {
    const v=p.offset.map(n=>5+n);
    for (const t of p.traits) {
      v[t.card.axis]+=Number(t.card.modifier)||0;
      if (t.allele && ['plus','minus'].includes(t.allele.effect))
        v[t.allele.axis]+=(t.allele.effect==='plus'?1:-1)*t.level;
    }
    return v.map(n=>clamp(n,1,10));
  }
  function draw(p,n) {const cards=s.deck.splice(0,n); p.hand.push(...cards); return cards.length;}
  function discardTrait(p,index) {
    const [t]=p.traits.splice(index,1);
    s.deck.push(t.card); if(t.allele) s.deck.push(t.allele);
    return t.allele?2:1;
  }
  function change(p,delta) {
    if (p.pop===0) return;
    p.pop=clamp(p.pop+delta,0,100);
    if (!p.pop) {
      s.deck.push(...p.hand.splice(0));
      while(p.traits.length) discardTrait(p,0);
      say(p.name+' went extinct.');
    }
  }
  const ctx = () => ({values,lineage,pop:p=>p.pop,change,log:say,draw,roll:die});
  function finish() {
    s.ended=true; s.phase='finished';
    s.results=s.players.map(p=>{
      const traitPoints=p.pop?p.traits.reduce((n,t)=>n+(Number(t.card.points)||0),0):0;
      const allelePoints=p.pop?p.traits.reduce((n,t)=>n+(Number(t.allele?.points)||0),0):0;
      const objectivePoints=p.pop&&p.chosen?Cards.scoreObjective(p.chosen,p,values(p),s.peak):0;
      return {name:p.name,pop:p.pop,score:traitPoints+allelePoints+objectivePoints,traitPoints,allelePoints,objectivePoints};
    }).sort((a,b)=>Number(!!b.pop)-Number(!!a.pop)||b.score-a.score||b.pop-a.pop);
    const top=s.results[0];
    say(top.pop?'Game over. '+s.results.filter(x=>x.pop===top.pop&&x.score===top.score).map(x=>x.name).join(' and ')+' won with '+top.score+' points.':'All four populations went extinct.');
  }
  function enterTurn(){
    if (!s.players.some(p=>p.pop)) return finish();
    while(s.turnIndex<4 && !s.players[s.order[s.turnIndex]].pop) s.turnIndex++;
    if(s.turnIndex===4) return afterRound();
    s.active=s.order[s.turnIndex];actor().protected=false; s.phase='survival';
    s.exchanged=false; s.aiCount=0; s.knowledge=null;
  }
  function beginRound() {
    s.round++; s.order=[0,1,2,3].map(n=>(n+s.first)%4); s.turnIndex=0;
    s.active=s.first;
    if (s.round===6 || s.round===11) for (const i of s.order) if(s.players[i].pop) draw(s.players[i],2);
    s.event=s.schedule[s.round-1];
    revealLandscape();
    for(const p of s.players) {p.startPop=p.pop; p.targeted=false; for(const t of p.traits) t.used=false;}
    say('Round '+s.round+' · '+s.event.name);
    Landscape.apply(s.event,s.peak,s.players,ctx());
    enterTurn();
  }
  function nextRound(){s.first=(s.first+1)%4;beginRound();}
  function afterRound(){
    if (!s.players.some(p=>p.pop)||s.round===15) return finish();
    if(s.round===5) {
      const waiting=s.order.find(i=>s.players[i].pop&&!s.players[i].chosen);
      if(waiting!==undefined){s.active=waiting;s.phase='objective';return;}
    }
    nextRound();
  }
  function nextTurn(){s.turnIndex++;enterTurn();}
  function newGame() {
    const base=shuffle(Cards.main||Cards.deck), objectives=shuffle(Cards.objectives);
    s={version:18,players:[],active:0,round:0,phase:'',peak:Array(6).fill(5),deck:base,log:[],first:die(4)-1,ended:false,results:[],schedule:[]};
    for(const name of ['You','Fern','Atlas','Moss']){
      const p={name,pop:50,offset:Array(6).fill(0),hand:[],traits:[],objectives:objectives.splice(0,2),chosen:null};
      s.players.push(p);
    }
    for(const p of s.players) for(const type of ['trait','allele']) p.hand.push(...base.splice(base.findIndex(c=>kind(c)===type),1));
    for(let era=0;era<3;era++){
      const cards=Landscape.cards.filter(c=>c.era===era);
      s.schedule.push(...shuffle(cards.filter(c=>!c.extinction)).slice(0,4),cards.find(c=>c.extinction));
    }
    beginRound();return s;
  }
  function survive() {
    const p=actor(), v=values(p), event=Landscape.survival(s.event,p,ctx());
    let count=0,loss=0;
    for(let i=0;i<6;i++){
      const guard=p.traits.reduce((n,t)=>n+(t.card.axis===i?2*Number(t.card.passive==='tolerance')+Number(t.allele?.effect==='tolerance'):0),0);
      const n=Math.max(0,Math.abs(v[i]-s.peak[i])-guard-(event.remove[i]||0));
      count+=n;
    }
    if(p.traits.some(t=>t.card.passive==='dormancy'))count=Math.max(0,count-1);
    for(let j=0;j<count;j++)loss+=die(6);
    for(let j=0;j<event.extra;j++) loss+=die(6);
    say(p.name+' rolled '+count+' mismatch dice'+(event.extra?' and '+event.extra+' event dice':'')+' and lost '+Math.min(loss,p.pop)+' population size.');
    change(p,-loss); if(!p.pop)return nextTurn();
    const reward=Landscape.after(s.event,p,ctx()); if(reward)draw(p,reward);
    s.selection=Math.floor(p.startPop/10);s.phase='selection';
  }
  function matchDraw(){
    const p=actor(), n=values(p).filter((v,i)=>v===s.peak[i]).length;
    const actual=draw(p,n);say(p.name+' drew '+actual+' for '+n+' matching axes.');s.phase='play';
  }
  function drift(){
    const p=actor();s.remaining=Math.floor((100-p.pop)/10);
    const n=draw(p,s.remaining);say(p.name+' drew '+n+' for genetic drift and must discard '+s.remaining+'.');
    s.phase='drift'; advanceDrift();
  }
  function advanceDrift(){
    const p=actor();
    if(s.remaining>0&&(p.hand.length||p.traits.length))return;
    s.phase=p.hand.length>7?'trim':'growth';
  }
  function grow(){
    const p=actor(), bonus=p.traits.reduce((n,t)=>n+2*Number(t.card.passive==='growth')+2*Number(t.allele?.effect==='growth')+2*Number(t.card.passive==='nesting'&&values(p)[2]>=6),0);
    const old=p.pop;change(p,values(p)[2]+bonus);say(p.name+' grew by '+(p.pop-old)+' to '+p.pop+'.');nextTurn();
  }
  function compatible(p,c,skip=-1){
    return c.lineage==='Root'||p.traits.every((t,i)=>i===skip||t.card.lineage==='Root'||t.card.lineage===c.lineage);
  }
  const distance=(v,peak)=>v.reduce((n,x,i)=>n+Math.abs(x-peak[i]),0);
  function actions(){
    if(!s||s.ended)return [];
    const a=[], p=actor(), v=values(p), phase=s.phase;
    function add(label,group,detail,fn,priority=0,card=null,switchWarning=null){
      const active=s.active,round=s.round,version=s.revision||0;
      a.push({label,group,detail,priority,card,switchWarning,run(){
        if(s.phase!==phase||s.active!==active||s.round!==round||(s.revision||0)!==version)return;
        s.revision=version+1;fn();revealLandscape();
      }});
    }
    if(phase==='survival') add('Check survival','Survival','Roll for differences between your population and the landscape.',survive);
    if(phase==='selection'){
      if(s.selection>0)p.traits.forEach(t=>{
        if(!['plus','minus'].includes(t.allele?.effect))return;
        for(const d of [-1,1]){
          const level=t.level+d;if(level<0||level>3)continue;
          t.level=level;const future=values(p);t.level-=d;
          if(distance(future,s.peak)>=distance(v,s.peak))continue;
          add(t.allele.name+' · level '+level,'Selection',s.selection+' selection steps available.',()=>{
            t.level=level;if(!level){s.deck.push(t.allele);t.allele=null;}s.selection--;
          },5,t.allele);
        }
      });
      add('Draw for matches','Selection','Finish selection and draw one card per exact match.',matchDraw);
    }
    if(phase==='orderLandscape'){
      const top=s.schedule.slice(s.round,s.round+2);
      top.forEach((card,i)=>{
        if(i && (top[0].era!==card.era || top[0].extinction || card.extinction))return;
        const projected=projectPeaks(card);
        add('Put '+card.name+' on top','Choose the next Landscape',card.text,()=>{
          const other=top[1-i];
          if(other && !other.extinction){
            const from=s.round+1-i;
            const end=s.schedule.findIndex(c=>c.era===other.era && c.extinction);
            if(end>from){
              s.schedule.splice(from,1);
              s.schedule.splice(end-1,0,other);
            }
          }
          if(card!==top[0]){
            for(const q of s.players)q.forecast=null;
            s.revealedRound=null;
          }
          p.forecast={round:s.round+1,card};s.knowledge=card.name+' · '+card.text;s.phase='play';
        },-distance(v,projected));
      });
    }
    if(phase==='prepare'){
      const target=planningPeaks();
      for(let i=0;i<axes.length;i++)for(const d of [-1,1]){
        const next=clamp(v[i]+d,1,10);
        if(next!==v[i]+d)continue;
        const score=Math.abs(v[i]-target[i])-Math.abs(next-target[i]);
        add(axes[i]+' '+(d>0?'+':'')+d+' ('+v[i]+' → '+next+')',axes[i],'Accumulate this change before the next Landscape.',()=>{p.offset[i]+=d;s.phase='play';},score);
      }
      add('Keep current values','Preparation','Finish inspecting.',()=>s.phase='play',0.1);
    }
    if(phase==='traitReaction'||phase==='attackReaction')reactionActions(p,add);
    if(phase==='play') playActions(p,v,add);
    if(phase==='exchange'){
      if(s.remaining===2)add('Cancel exchange','Exchange controls','Return to card play and keep both cards.',()=>{
        s.remaining=0;s.exchanged=false;s.phase='play';
      },-100);
      p.hand.forEach((c,i)=>add(c.name,'Exchange','Discard this card. '+s.remaining+' still needed.',()=>{
        s.deck.push(p.hand.splice(i,1)[0]); if(!--s.remaining){draw(p,1);s.phase='play';}
      },-c.points||0,c));
    }
    if(phase==='pick'){
      s.offer.forEach((c,i)=>add(c.name,'Choose a card',c.text,()=>{
        p.hand.push(s.offer.splice(i,1)[0]);s.deck.push(...s.offer);s.offer=[];s.phase='play';
      },kind(c)==='trait'?4:1,c));
    }
    if(phase==='drift'||phase==='trim'){
      const trim=phase==='trim';
      function lost(n){
        if(trim){if(p.hand.length<=7)s.phase='growth';}
        else{s.remaining-=n;advanceDrift();}
      }
      p.hand.forEach((c,i)=>add('Discard '+c.name,'Hand',trim?'Reduce hand to seven cards.':s.remaining+' cards left to discard.',()=>{
        s.deck.push(p.hand.splice(i,1)[0]);lost(1);
      },kind(c)==='trait'&&!compatible(p,c)?8:3-(c.points||0)*.2,c));
      if(!trim)p.traits.forEach((t,i)=>{
        add('Discard '+t.card.name,'Gene pool',t.allele?'Also discard its attached Allele.':'Remove this Trait.',()=>lost(discardTrait(p,i)),-3,t.card);
        if(t.allele)add('Discard '+t.allele.name,'Gene pool','Keep the host Trait.',()=>{
          s.deck.push(t.allele);t.allele=null;t.level=0;lost(1);
        },-2,t.allele);
      });
    }
    if(phase==='growth') add('Reproduce and end turn','Growth','Gain population size equal to Fecundity plus growth bonuses.',grow);
    if(phase==='objective')p.objectives.forEach(o=>add(o.name,'Choose an Objective',o.text||o.description,()=>{
      p.chosen=o;p.objectives=[o];say(p.name+' committed to a secret Objective.');afterRound();
    },Cards.scoreObjective(o,p,v,s.peak)));
    return a;
  }
  function revealLandscape(){
    if(s.round===15||s.ended||s.revealedRound===s.round+1)return;
    const active=s.players.some((p,seat)=>p.pop>0&&p.traits.some((t,i)=>
      t.card.passive==='reveal'&&!(s.phase==='traitReaction'&&s.pending.owner===seat&&s.pending.slot===i)));
    if(active)s.revealedRound=s.round+1;
  }
  function publicForecast(){
    return s.round<15&&s.revealedRound===s.round+1?{round:s.round+1,card:s.schedule[s.round]}:null;
  }
  function planningPeaks(){
    const target=s.peak.slice();
    if((!s.knowledge&&!publicForecast()) || s.round===15)return target;
    return projectPeaks(s.schedule[s.round]);
  }
  function projectPeaks(card){
    const target=s.peak.slice();
    for(const {axis,op,amount} of card.shifts){
      const n=amount.startsWith('d')?(Number(amount.slice(1))+1)/2:Number(amount);
      target[axis]=clamp(op==='='?n:target[axis]+(op==='+'?n:-n),1,10);
    }
    return target;
  }
  function resolveAttack(p,target,effect,multiplier){
    if(effect==='predation'){
            const roll=die(6)*multiplier;
            const guard=target.traits.filter(x=>x.card.passive==='guard').length*2;
            const n=Math.min(target.pop,Math.max(0,roll-guard)); change(target,-n);change(p,n);
            say(p.name+' predated '+target.name+' for '+n+' population size.');
          }else{
            const immunity=clamp(values(target)[5]+2*target.traits.filter(t=>t.card.passive==='induced').length,1,10), check=die(10);
            const amount=check>immunity?2:Number(check===immunity);
            const n=Math.min(amount*multiplier,target.hand.length);
            for(let j=0;j<n;j++)p.hand.push(target.hand.splice(die(target.hand.length)-1,1)[0]);
            say(p.name+' rolled '+check+' against '+target.name+'’s Immunity '+immunity+' and took '+n+' '+(n===1?'card.':'cards.'));
          }
  }
  function resumePlay(){
    s.active=s.pending.owner;s.phase='play';delete s.pending;
  }
  function reactionActions(p,add){
    const pending=s.pending, owner=s.players[pending.owner];
    const shield=s.phase==='attackReaction';
    const reaction=p.hand.find(c=>c.effect===(shield?'shield':'substitute'));
    function spend(){s.deck.push(p.hand.splice(p.hand.indexOf(reaction),1)[0]);}
    if(shield){
      add('Play '+reaction.name,'Play Mutation',reaction.text,()=>{
        spend();p.protected=true;say(p.name+' used Defensive Curl and canceled the attack.');resumePlay();
      },8,reaction);
    }else{
      const slot=owner.traits[pending.slot];
      for(const replacement of p.hand.filter(c=>kind(c)==='trait'&&compatible(owner,c,pending.slot))){
        add('Replace '+slot.card.name+' with '+replacement.name,'Play Mutation',reaction.text,()=>{
          spend();p.hand.splice(p.hand.indexOf(replacement),1);
          s.deck.push(slot.card);slot.card=replacement;
          say(p.name+' substituted '+replacement.name+' into '+owner.name+'’s gene pool.');resumePlay();
        },(slot.card.points-replacement.points)*2+Number(slot.card.active==='peek')*2+Number(slot.card.active==='predation')-Number(replacement.active==='peek')*2-.5,reaction);
      }
    }
    add('Pass','Reaction',shield?'Let the attack resolve.':'Let the Trait enter play.',()=>{
      resumePlay();if(shield)resolveAttack(owner,p,pending.effect,pending.multiplier);
    },0);
  }
  function playActions(p,v,add){
    const targetPeak=planningPeaks();
    const canAttack=(target,effect)=>target!==p&&target.pop&&!target.protected&&!target.targeted&&(effect==='predation'? values(target)[1]<=v[1]:target.hand.length>0);
    function look(){
      const c=s.schedule[s.round];s.knowledge=c?c.name+' · '+c.text:'This is the final Landscape.';p.forecast=c?{round:s.round+1,card:c}:null;s.phase='prepare';
    }
    function shift(i,d){p.offset[i]+=d;}
    function fit(i,d){return Math.abs(v[i]-targetPeak[i])-Math.abs(clamp(v[i]+d,1,10)-targetPeak[i]);}
    p.traits.forEach(t=>{
      if(t.used)return;
      const c=t.card, effect=c.active;
      const act=(label,detail,fn,score)=>add(label,'Activate',detail,()=>{t.used=true;fn();},score,c);
      if(effect==='shift')for(const d of [-2,-1,1,2].filter(d=>v[c.axis]+d>=1&&v[c.axis]+d<=10)) act(c.name+' · '+axes[c.axis]+' '+(d>0?'+':'')+d,c.text,()=>shift(c.axis,d),fit(c.axis,d)*5);
      if(effect==='predation'||effect==='parasite') for(const target of s.players.filter(q=>canAttack(q,effect))){
        act(c.name+' · target '+target.name,c.text,()=>{
          target.targeted=true;
          const multiplier=t.allele?.effect==='amplify'?2:1;
          if(target.hand.some(k=>k.effect==='shield')){
            s.pending={owner:s.active,target:s.players.indexOf(target),effect,multiplier};
            s.phase='attackReaction';s.active=s.pending.target;
            say(p.name+' targets '+target.name+' with '+c.name+'.');
          }else resolveAttack(p,target,effect,multiplier);
        },effect==='predation'?5+1/target.pop:(5+target.hand.length*.03)*(10.5-values(target)[5])/10);
      }
      if(effect==='peek')act(c.name+' · forecast and adapt',c.text,look,(s.knowledge||publicForecast())?8:23);
      if(effect==='draw'&&s.deck.length)act(c.name+' · draw one',c.text,()=>draw(p,1),4);
      if(effect==='mutualDraw'&&s.deck.length>=2){
        for(const partner of s.players.filter(q=>q!==p&&q.pop>0&&lineage(q)===c.lineage)){
          act(c.name+' · draw with '+partner.name,c.text,()=>{
            draw(p,1);draw(partner,1);
            say(p.name+' and '+partner.name+' each drew one card with '+c.name+'.');
          },4);
        }
      }
    });
    p.hand.forEach((c,i)=>{
      const type=kind(c);
      const remove=()=>p.hand.splice(i,1)[0];
      if(type==='trait'){
        const switching=!compatible(p,c);
        const indices=p.traits.map((_,j)=>j);
        const choices=switching?[indices.filter(j=>p.traits[j].card.lineage!=='Root' && p.traits[j].card.lineage!==c.lineage)]:indices.map(j=>[j]);
        if(!switching && p.traits.length<5)choices.unshift([]);
        for(const replaced of choices){
          const lost=replaced.map(j=>p.traits[j]);
          const names=lost.map(t=>t.card.name+(t.allele?' (with '+t.allele.name+')':'')).join(', ');
          const warning=switching?'Switch from '+lineage(p)+' to '+c.lineage+'? Discard '+names+' to play '+c.name+'.':null;
          const label=switching?'Switch to '+c.lineage+' and play '+c.name:lost.length?'Replace '+names+' with '+c.name:'Play '+c.name;
          const score=lost.length?(c.points-lost.reduce((sum,t)=>sum+t.card.points+(t.allele?.points||0),0))*.7-.6:11+(c.active==='peek'?5:0)+(c.passive==='tolerance'?2:0);
          add(label,'Play Trait',c.text,()=>{
            remove();
            for(const j of replaced.slice().reverse())discardTrait(p,j);
            if(switching)say(p.name+' switched to '+c.lineage+' and discarded '+names+'.');
            p.traits.push({card:c,allele:null,level:0,used:false});say(p.name+' played '+c.name+'.');
            const slot=p.traits.length-1;
            const responder=s.players.findIndex(q=>q!==p&&q.pop&&q.hand.some(k=>k.effect==='substitute')&&q.hand.some(k=>kind(k)==='trait'&&compatible(p,k,slot)));
            if(responder>=0){s.pending={owner:s.active,slot};s.active=responder;s.phase='traitReaction';}
          },score,c,warning);
        }
      }else if(type==='allele'){
        p.traits.forEach(t=>{
          if(t.allele||!Cards.canAttach(c,t.card))return;
          const score=3+(['plus','minus'].includes(c.effect)?fit(c.axis,c.effect==='plus'?1:-1)*4:1);
          add('Attach '+c.name+' to '+t.card.name,'Attach Allele',c.text,()=>{t.allele=remove();t.level=1;},score,c);
        });
      }else{
        const mutation=(label,fn,score)=>add(label,'Play Mutation',c.text,()=>{
          remove();fn();s.deck.push(c);say(p.name+' played '+c.name+'.');
        },score,c);
        if(c.effect==='draw')mutation('Play '+c.name,()=>draw(p,c.amount),s.deck.length?3:0);
        if(c.effect==='steal')for(const q of s.players.filter(q=>q!==p&&q.pop&&q.hand.length)){
          mutation(c.name+' · take from '+q.name,()=>p.hand.push(q.hand.splice(die(q.hand.length)-1,1)[0]),3+q.hand.length*.1);
        }
        if(c.effect==='grow')mutation('Play '+c.name,()=>{
          if(c.amount==='1d10'){
            const roll=die(10), before=p.pop;
            change(p,roll);
            say(p.name+' rolled '+roll+' for '+c.name+' and gained '+(p.pop-before)+' population size.');
          }else change(p,c.amount);
        },p.pop<98?6:0);
        if(c.effect==='order'&&s.round<15)mutation('Play '+c.name,()=>{s.phase='orderLandscape';},12);
        if(c.effect==='mutual'&&s.deck.length>=2)for(const partner of s.players.filter(q=>q!==p&&q.pop>0)){
          mutation(c.name+' · partner with '+partner.name,()=>{
            draw(p,1);draw(partner,1);const roll=die(6);
            change(p,roll);change(partner,roll);
            say(p.name+' and '+partner.name+' each drew one card and rolled '+roll+' for shared population growth.');
          },5+partner.pop/100);
        }
        if(c.effect==='peek')mutation('Play '+c.name,look,(s.knowledge||publicForecast())?3:22);
        if(c.effect==='shift')for(const d of [-c.amount,c.amount])mutation(c.name+' · '+axes[c.axis]+' '+(d>0?'+':'')+d,()=>shift(c.axis,d),fit(c.axis,d)*4);
        if(c.effect==='select'&&s.deck.length)mutation('Play '+c.name,()=>{s.offer=s.deck.splice(0,c.amount);s.phase='pick';},2);
        if(c.effect==='replace')p.traits.forEach((t,j)=>{
          const candidates=s.deck.filter(k=>kind(k)==='trait'&&compatible(p,k,j));if(!candidates.length)return;
          mutation(c.name+' · replace '+t.card.name,()=>{
            const card=shuffle(candidates)[0];s.deck.splice(s.deck.indexOf(card),1);discardTrait(p,j);
            p.traits.push({card,allele:null,level:0,used:false});say(p.name+' gained '+card.name+'.');
          },t.card.points<=1&&!t.allele?1:-2);
        });
      }
    });
    if(!s.exchanged&&p.hand.length>=2) add('Exchange two cards','Exchange','Choose two cards from hand, then draw one. Once per turn.',()=>{s.exchanged=true;s.remaining=2;s.phase='exchange';},p.hand.filter(c=>kind(c)==='trait'&&!compatible(p,c)).length>=2?1.5:-1);
    add('Finish card play','End card play','Draw for drift, choose discards, then reproduce.',drift,.1);
  }
  function botStep(){
    if(!s||s.ended||s.active===0)return false;
    const a=actions();if(!a.length)throw Error('No legal action in '+s.phase);
    const forced=s.phase==='play'&&++s.aiCount>18?a.find(x=>x.group==='End card play'):null;
    const move=forced||a.map(x=>({x,rank:x.priority+Math.random()*.08})).sort((a,b)=>b.rank-a.rank)[0].x;
    move.run();return true;
  }
  window.Game={axes,newGame,actions,botStep,values,lineage,publicForecast,get state(){return s;},
    save:()=>JSON.stringify(s),restore(raw){try{const d=JSON.parse(raw);if(![2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18].includes(d?.version)||d.players?.length!==4||d.schedule?.length!==15)return false;if(d.version<18){const update=c=>Cards.byId[c.id||c]||c;d.deck=d.deck.map(update);if(d.offer)d.offer=d.offer.map(update);for(const p of d.players){p.objectives=p.objectives.map(update);if(p.chosen)p.chosen=update(p.chosen);p.hand=p.hand.map(update);for(const t of p.traits){t.card=update(t.card);if(t.allele)t.allele=update(t.allele);}}d.version=18;delete d.classic;}s=d;revealLandscape();return true;}catch{return false;}}};
})();
