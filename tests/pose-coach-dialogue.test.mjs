import test from "node:test";
import assert from "node:assert/strict";
import {parseCoachIntent,remainingCue,statusCue} from "../src/app/academia/pose-coach-dialogue.ts";
test("recognizes clear Portuguese commands without inferring exercise completion",()=>{
 for(const [input,intent] of [["Quanto falta?","remaining"],["Quantas repetições faltam?","remaining"],["Como estou indo?","status"],["Repete a orientação","repeat"],["Preciso de uma pausa","pause"],["Vamos voltar","resume"],["Próxima série","next"],["não quero pausar","help"],["eu quero que aumente a minha carga","help"]])assert.equal(parseCoachIntent(input),intent,input);
});
test("remaining totals use actual repetitions and distinct rest state",()=>{
 assert.match(remainingCue({sets:3,reps:12},2,8,"active"),/4 repetições.*1 série/);
 assert.match(remainingCue({sets:3,reps:12},2,12,"rest"),/Resta 1 série/);
 assert.match(remainingCue({sets:1,reps:1},1,0,"setup"),/1 série de 1 repetição/);
});
test("feedback never claims perfect execution or observation without tracking",()=>{
 assert.match(statusCue(true,"active","Movimento detectado."),/não consegue confirmar/);
 assert.match(statusCue(false,"active",""),/Ainda não consigo identificar/);
 assert.match(statusCue(true,"setup",""),/Ainda não estou acompanhando/);
});
