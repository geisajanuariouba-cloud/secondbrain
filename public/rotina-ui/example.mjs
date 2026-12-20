import { shift } from "./model.mjs";

/** Synthetic data only; none of these records are copied into the saved plan. */
export function exampleState(today) {
 const days = {};
 const add = (d,id,title,area,start,duration,detail,options={})=>{
  (days[shift(today,d)]??={items:[],questions:[]}).items.push({
   id:"exemplo-"+id,title,area,start,duration,detail,fixed:false,done:false,...options,
  });
 };
 add(-2,"leitura-anterior","Ler 15 minutos","Leitura",1110,15,"Escolher um capítulo curto.",{done:true});
 add(-1,"treino-anterior","Alongamento","Treino",1080,25,"Fazer uma sessão leve.",{done:true});
 add(0,"ingles","Praticar inglês","Inglês",510,30,"Ouvir um trecho curto e anotar três expressões.",{done:true});
 add(0,"estudos","Revisar biologia","Estudos",570,45,"Revisar as anotações e resolver duas questões.",{done:true,steps:["Rever o resumo","Resolver duas questões"]});
 add(0,"reuniao","Call de planejamento","Trabalho",660,45,"Alinhar as próximas entregas do projeto fictício.",{fixed:true,type:"call",callPerson:"Equipe do exemplo",steps:["Revisar pendências","Definir próximos passos"]});
 add(0,"almoco","Preparar o almoço","Alimentação",750,45,"Separar os ingredientes e preparar uma refeição simples.");
 add(0,"financeiro","Conferir o orçamento","Financeiro",885,45,"Organizar os gastos da semana em três categorias.",{due:today});
 add(0,"treino","Treinar","Treino",1020,45,"Sessão de treino do exemplo.");
 add(0,"livro","Ler um capítulo","Leitura",null,25,"Anotar uma ideia que vale guardar.");
 add(0,"mercado","Fazer lista de compras","Compras",null,20,"Revisar o que falta para a semana.");
 add(0,"hobby","Praticar desenho","Hobbies",null,35,"Fazer um esboço rápido sem compromisso.");
 add(0,"filme","Escolher um filme","Filmes e séries",null,20,"Separar duas opções para mais tarde.");
 add(1,"ingles-amanha","Revisar vocabulário","Inglês",600,30,"Revisar as palavras anteriores.");
 add(1,"selfcare","Separar um tempo de descanso","Self care",1065,30,"Fazer uma pausa sem notificações.");
 add(2,"estudo-depois","Resolver questões","Estudos",840,50,"Treinar revisão com questões de exemplo.",{fixed:true});
 return {end:1320,dur:30,days};
}
