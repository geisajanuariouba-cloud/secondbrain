export type CoachIntent = "repeat" | "remaining" | "status" | "pause" | "resume" | "next" | "help";
export function parseCoachIntent(input:string):CoachIntent {
 const s=input.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
 if(/\b(?:quanto|quantas|quantos)\b.*\b(?:falta|faltam|resta|restam|fazer|repeticoes|series)\b|\bquanto falta\b|\bquantas faltam\b/.test(s))return "remaining";
 if(/\b(?:como (?:eu )?(?:estou|to|vou|estou indo)|estou fazendo certo|meu movimento|meu progresso|minha execucao)\b/.test(s))return "status";
 if(/\b(?:repete|repetir|fala de novo|diga de novo|orientacao|me explica)\b/.test(s))return "repeat";
 if(/\b(?:pausar|pausa|pare|parar|descansar|preciso descansar)\b/.test(s)&&! /\b(?:nao|sem)\b/.test(s))return "pause";
 if(/\b(?:retomar|continue|continuar|voltar|vamos voltar)\b/.test(s)&&! /\b(?:nao|sem)\b/.test(s))return "resume";
 if(/\b(?:proxima serie|avancar|pular descanso)\b/.test(s)&&! /\b(?:nao|sem)\b/.test(s))return "next";
 return "help";
}
export function remainingCue(targets:{sets:number;reps:number},series:number,reps:number,stage:string):string {
 if(stage==="done")return "O exercício foi encerrado. Você pode consultar suas séries registradas na ficha.";
 if(stage==="setup"||stage==="loading"||stage==="error")return `O plano é de ${targets.sets} ${targets.sets===1?"série":"séries"} de ${targets.reps} ${targets.reps===1?"repetição":"repetições"}.`;
 if(stage==="rest"){const left=Math.max(0,targets.sets-series);return `A série ${series} foi concluída. ${left===1?"Resta":"Restam"} ${left} ${left===1?"série":"séries"}.`;}
 const left=Math.max(0,targets.reps-reps),other=Math.max(0,targets.sets-series);
 return `Faltam ${left} ${left===1?"repetição":"repetições"} nesta série${other>0?` e ${other} ${other===1?"série":"séries"} depois dela`:""}. Faça no seu ritmo.`;
}
export function statusCue(tracked:boolean,stage:string,hint:string):string {
 if(stage==="done")return "O exercício terminou. Veja os registros de séries e repetições.";
 if(stage==="rest")return "Estamos no intervalo. Aproveite para recuperar o fôlego.";
 if(stage==="paused")return "Estamos em pausa. Retome apenas quando estiver confortável.";
 if(stage!=="active")return "Ainda não estou acompanhando o movimento. Ative a câmera para começar.";
 if(!tracked)return "Ainda não consigo identificar os pontos necessários do movimento. Ajuste o enquadramento sem pressa.";
 return hint.includes("Movimento detectado")?"Os pontos necessários do movimento foram detectados. Continue no seu ritmo. A câmera não consegue confirmar se a execução é perfeita.":hint;
}
