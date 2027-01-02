import test from 'node:test';
import assert from 'node:assert/strict';
import {buildTrainingSuggestion,compareTrainingProtocols,validateTrainingProposal,RETURN_CATEGORY} from '../src/lib/health-training-agent.ts';
import {CATALOG,DEFAULT_PLANS} from '../src/lib/health-training.ts';
const today='2027-01-10';
const session=(date,name='Agachamento livre',category='A',id=date,sets=2,reps=10,loadKg=null)=>({id,date,category,finished:true,durationSeconds:130,startedAt:1,exercises:[{name,muscle:CATALOG.find(e=>e.name===name)?.muscle??[],target:{sets,reps,rest:60},sets:[{number:1,reps,loadKg,completed:true}]}]});
const suggest=(props={})=>buildTrainingSuggestion({today,plans:DEFAULT_PLANS,catalog:CATALOG,readiness:'ready',...props});
test('readiness does not encourage training through pain, fatigue or rest',()=>{
 for(const readiness of ['pain','tired','rest'])assert.equal(suggest({readiness}).kind,'rest');
 assert.equal(suggest({readiness:'unknown'}).kind,'check');
});
test('same day camera partial is treated as exposure, not extra exercise suggestion',()=>{
 const c={id:'partial',date:today,category:'A',exercise:'Agachamento livre',finished:false,sets:[{number:1,reps:3,completed:false}]};
 assert.equal(suggest({coach:[c]}).kind,'rest');
});
test('recent actual category and muscle overlap considered, no weekly calendar',()=>{
 const out=suggest({manual:[session('2027-01-09')]});
 assert.equal(out.kind,'draft');assert.notEqual(out.proposal.category,'A');
 assert.ok(out.proposal.exercises.every(e=>e.sets<=2));
});
test('after seven days only global return using actually recorded familiar movements',()=>{
 const manual=[session('2027-01-02'),session('2027-01-01','Rosca direta','B','b',3,8)];
 for(const mode of ['quick','complete']){
  const out=suggest({manual,mode});assert.equal(out.proposal.category,RETURN_CATEGORY);
  assert.equal(out.proposal.exercises.length,2);
  assert.ok(out.proposal.exercises.every(e=>e.sets<=(mode==='quick'?1:2)&&e.rest>=60&&e.reps<=(e.name==='Rosca direta'?8:10)));
  assert.ok(validateTrainingProposal(out.proposal,DEFAULT_PLANS,today));
 }
 assert.equal(suggest({manual:[manual[0]]}).kind,'check');
});
test('daily confirmation cannot change source plans or increase targets',()=>{
 const out=suggest({manual:[session('2027-01-08')],mode:'complete'}).proposal;
 assert.ok(validateTrainingProposal(out,DEFAULT_PLANS,today));
 const altered={...out,exercises:[{...out.exercises[0],reps:999}]};
 assert.equal(validateTrainingProposal(altered,DEFAULT_PLANS,today),false);
 assert.equal(validateTrainingProposal(out,DEFAULT_PLANS,'2027-01-11'),false);
});
test('protocols count independent dates, separate method, unknown load stays unknown',()=>{
 const m=[session('2027-01-01'),session('2027-01-01','Agachamento livre','A','repeat'),session('2027-01-02'),session('2027-01-03')];
 const camera={id:'c',date:'2027-01-01',category:'A',exercise:'Agachamento livre',finished:true,targets:{sets:2,reps:10},sets:[{number:1,reps:4,completed:false}]};
 const groups=compareTrainingProtocols(m,[camera],today),manual=groups.find(x=>x.source==='manual'),cam=groups.find(x=>x.source==='camera');
 assert.equal(manual.dayCount,3);assert.equal(manual.sampleReady,true);assert.equal(manual.medianVolume,null);assert.equal(manual.medianReps,10);
 assert.equal(cam.dayCount,1);assert.equal(cam.sampleReady,false);assert.equal(cam.completionPercent,0);assert.equal(cam.days[0].reps,4);
});
