const lessons = [
  {title:'Keep your population alive',body:'You start with 50 population size, one Trait and one Allele. Three computer opponents share your landscape. Survive all 15 rounds, then compare points from Traits, attached Alleles and your secret Objective.'},
  {title:'Read a Landscape Shift',body:'A shift changes the ideal values for six fitness axes. Each point of mismatch adds one six-sided die before defenses. The total rolled is the population size you lose.',question:'Your Size is 5. The new optimum is 7. With no defenses, how many mismatch dice does Size add?',answers:['1 die','2 dice','7 dice'],correct:1,why:'The gap between 5 and 7 is 2. Each point adds one die.'},
  {title:'Play your first Trait',body:'During Selection, each axis exactly at its optimum earns a card when you draw for matches. During card play, select a Trait in your hand, then confirm below the cards. Try it here with Rapid Maturation.',practice:true},
  {title:'Use your gene pool',body:'A played Trait stays in your gene pool. Use each Trait’s active ability once on your turn. Its passive works automatically. Rapid Maturation gives 2 extra population during reproduction. Attach one compatible Allele per Trait. Plant and Animal Traits establish your lineage, and Root Traits fit either lineage.'},
  {title:'Finish your turn',body:'In Genetic Drift, draw one card for every full 10 population below 100. Select all required discards, confirm them, then trim your hand to seven. During reproduction, gain your Fecundity plus growth bonuses, up to 100 population.',question:'Your Fecundity is 5 and you have Rapid Maturation. At population 40, how much do you gain?',answers:['2','5','7'],correct:2,why:'Fecundity 5 plus the Trait’s growth bonus of 2 gives 7.'},
  {title:'Choose an Objective',body:'At the end of round 5, keep one of the two secret Objectives you were dealt. Pick one your gene pool can support. In round 15, surviving players score their Traits, Alleles and highest completed Objective tier. Choose Play to return to your table.'}
];
function openTutorial(){
  clearTimeout(timer);
  const dialog=el('dialog'),body=el('dialogBody');
  let step=0;
  function showLesson(){
    const lesson=lessons[step];
    body.innerHTML='<section class="lesson"><small>Beginner tutorial · '+(step+1)+' of '+lessons.length+'</small><h2 tabindex="-1">'+safe(lesson.title)+'</h2><p>'+safe(lesson.body)+'</p><div class="exercise"></div><div class="feedback" aria-live="polite"></div><div class="lesson-nav"><button id="backLesson">Back</button><button class="primary" id="nextLesson">'+(step===lessons.length-1?'Play':'Next')+'</button></div></section>';
    const area=body.querySelector('.exercise'),feedback=body.querySelector('.feedback'),next=el('nextLesson');
    el('backLesson').disabled=step===0;
    el('backLesson').onclick=()=>{step--;showLesson()};
    next.onclick=()=>{if(step===lessons.length-1)dialog.close();else{step++;showLesson()}};
    if(lesson.answers){
      area.innerHTML='<p><b>'+safe(lesson.question)+'</b></p>';
      next.disabled=true;
      lesson.answers.forEach((answer,i)=>{const b=document.createElement('button');b.textContent=answer;area.append(b);b.onclick=()=>{const right=i===lesson.correct;feedback.textContent=right?lesson.why:'Try again. '+lesson.why;next.disabled=!right}});
    }
    if(lesson.practice){
      next.disabled=true;
      area.innerHTML='<button class="practice-card"><img alt="" src="'+cardArt.T24+'"><strong>Rapid Maturation</strong><small>Root Trait · Fecundity</small></button><button class="confirm-practice" hidden>Play Rapid Maturation</button>';
      const select=area.querySelector('.practice-card'),confirm=area.querySelector('.confirm-practice');
      select.onclick=()=>{select.setAttribute('aria-pressed','true');confirm.hidden=false;confirm.focus()};
      confirm.onclick=()=>{feedback.textContent='Rapid Maturation is now in your practice gene pool.';select.disabled=true;confirm.hidden=true;next.disabled=false;next.focus()};
    }
    body.querySelector('h2').focus();
  }
  dialog.showModal();showLesson();
  dialog.addEventListener('close',()=>{if(location.hash==='#tutorial')history.replaceState(null,'',location.pathname+location.search);render()},{once:true});
}
el('tutorial').onclick=openTutorial;
if(location.hash==='#tutorial')openTutorial();
