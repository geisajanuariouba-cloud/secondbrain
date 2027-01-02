import type {ScrapData} from "../escrita/book-model";
// Modelo persistente da biblioteca; os registros antigos continuam na chave livros-data.
export type BookStatus = "Lendo" | "Para ler" | "Concluído" | "Pausado" | "Abandonado";
export type Book = {
  id: string; title: string; author: string; genre: string[]; status: string;
  currentPage: number; totalPages: number; currentPercent?: number; reviewTaskPending?:boolean; reviewTaskLinked?:boolean; rating?: number; coverUrl?: string; backCoverUrl?: string; spineUrl?: string; catalogRatingAverage?: number; catalogRatingCount?: number; catalogSource?: string;
  synopsis?: string; isbn?: string; color?: string; favorite?: boolean;
  pose?: "cover" | "spine" | "left" | "right" | "stack";
  format?: "Físico" | "Kindle" | "Digital" | "Audiolivro";
  finishedAt?: string; createdAt?: string; archived?: boolean;
  [field: string]: unknown;
};
export type Insight = {
  id: string; bookId: string; title: string; body: string; folder: string;
  date: string; favorite: boolean; page?: number; photo?: string; audio?: string;
};
export type ReadingSession = {
  id: string; bookId: string; date: string; seconds: number; pages: number;
  startPage: number; endPage: number; startPercent?: number; endPercent?: number; pagesEstimated?: boolean; mode: "free" | "focus"; insightIds: string[];
};
export type ActiveReading = {
  id: string; bookId: string; mode: "free" | "focus"; targetSeconds: number;
  startedAt: number; resumedAt: number | null; elapsed: number; startPage: number; startPercent?: number;
  insightIds: string[];
};
export type Word = { id: string; word: string; meaning: string; translation: string; bookId: string; date: string; favorite: boolean };
export type Decoration = { id: string; name: string; symbol: string; price: number };
export type ReadingState = {
  sessions: ReadingSession[]; insights: Insight[]; insightScrap?:ScrapData; folders: string[]; words: Word[];
  weeklyGoal: number; annualGoal: number; active: ActiveReading | null;
  view: "shelf" | "grid"; shelfDecor: string[]; ownedDecor: string[]; spent: number;
  claimedWeeks: string[]; show: string[]; version: 1; soundEffects?: boolean; shelfSize?: "compact"|"large"; shelfWood?: "oak"|"walnut"|"light"; dailyGoal?:number;
};
export const BOOKS_KEY = "livros-data";
export const STATE_KEY = "livros-leitura-v1";
export const STATUSES: BookStatus[] = ["Lendo", "Para ler", "Concluído", "Pausado", "Abandonado"];
export const DECORATIONS: Decoration[] = [
  { id: "plant", name: "Planta", symbol: "🌿", price: 20 },
  { id: "clock", name: "Relógio", symbol: "◷", price: 30 },
  { id: "lamp", name: "Luminária", symbol: "✦", price: 40 },
  { id: "vase", name: "Vaso", symbol: "❋", price: 50 },
  { id: "globe", name: "Globo", symbol: "◎", price: 75 },
  { id: "trophy", name: "Troféu", symbol: "★", price: 100 },
  { id: "feather", name: "Pena", symbol: "", price: 15 },
  { id: "coffee", name: "Café", symbol: "", price: 15 },
  { id: "moon", name: "Lua", symbol: "", price: 25 },
  { id: "gem", name: "Cristal", symbol: "", price: 35 },
  { id: "candle", name: "Vela", symbol: "", price: 20 },
  { id: "music", name: "Música", symbol: "", price: 30 },
  { id: "star", name: "Estrela", symbol: "", price: 25 },
  { id: "hourglass", name: "Ampulheta", symbol: "", price: 30 },
  { id: "leaf", name: "Folhagem", symbol: "", price: 35 },
  { id: "heart", name: "Coração", symbol: "", price: 20 },
  { id: "camera", name: "Câmera", symbol: "", price: 60 },
  { id: "telescope", name: "Telescópio", symbol: "", price: 80 },
];
export const STATUS_COLOR: Record<BookStatus,string> = {
  Lendo: "#5b9b82", "Para ler": "#7798c7", "Concluído": "#bd9b5b", Pausado: "#b28cbc", Abandonado: "#c5767c",
};
export function freshState(): ReadingState {
  return { sessions: [], insights: [], folders: [], words: [], weeklyGoal: 210, annualGoal: 12, dailyGoal:30, soundEffects:true, shelfSize:"large", shelfWood:"walnut", active: null, view: "shelf", shelfDecor: [], ownedDecor: [], spent: 0, claimedWeeks: [], show: ["goals","continue","stats","recent"], version: 1 };
}
export function bookStatus(s: string): BookStatus {
  if (s === "Finalizado" || s === "Concluído") return "Concluído";
  if (s === "Próxima Leitura" || s === "Para ler") return "Para ler";
  return STATUSES.includes(s as BookStatus) ? s as BookStatus : "Para ler";
}
export function safeNum(v: unknown, max = 10_000_000): number {
  const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.trunc(n))) : 0;
}
export function current(book: Book): number {
  const n = safeNum(book.currentPage), total = safeNum(book.totalPages);
  return total ? Math.min(total,n) : n;
}
export function progress(book: Book): number {
  if(typeof book.currentPercent === "number" && Number.isFinite(book.currentPercent)) return Math.max(0,Math.min(100,book.currentPercent));
  return safeNum(book.totalPages) ? Math.min(100,Math.round(current(book)/book.totalPages*100)) : bookStatus(book.status)==="Concluído"?100:0;
}
export function updatedPage(book: Book, page: number, end = false, now = new Date().toISOString()): Book {
  const max = safeNum(book.totalPages), next = max ? Math.min(max,safeNum(page)) : safeNum(page);
  const finished = end || (max > 0 && next === max);
  return { ...book, currentPage: finished && max ? max : next, currentPercent:finished?100:undefined, status: finished ? "Concluído" : "Lendo", finishedAt: finished ? book.finishedAt || now : undefined };
}
export function dayKey(d: Date | string | number = new Date()): string {
  const date = new Date(d);
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}
export function fromKey(s: string): Date {
  const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d,12);
}
export function shiftDay(s: string, shift: number): string {
  const d=fromKey(s);d.setDate(d.getDate()+shift);return dayKey(d);
}
export function mondayKey(s: string = dayKey()): string {return shiftDay(s,-((fromKey(s).getDay()+6)%7));}
export function elapsedSeconds(a: ActiveReading, now=Date.now()): number {
  return safeNum(a.elapsed + (a.resumedAt === null ? 0 : Math.max(0,Math.floor((now-a.resumedAt)/1000))), 31_536_000);
}
export function toggleActive(a: ActiveReading, now=Date.now()): ActiveReading {
  return a.resumedAt === null ? { ...a, resumedAt: now } : { ...a, elapsed:elapsedSeconds(a,now), resumedAt:null };
}
export function startReading(book: Book, mode: ActiveReading["mode"], minutes: number, id: string, now=Date.now()): ActiveReading {
  return {id, bookId: book.id, mode, targetSeconds: mode==="focus" ? Math.max(60,safeNum(minutes,720)*60) : 0,
    startedAt:now, resumedAt:now, elapsed:0, startPage:current(book), startPercent:progress(book), insightIds:[]};
}
export function finishReading(a: ActiveReading,b: Book,endPage: number,now=Date.now(), seconds?:number): ReadingSession {
  const max=safeNum(b.totalPages), end=max?Math.min(max,safeNum(endPage)):safeNum(endPage);
  return {id:a.id,bookId:b.id,date:new Date(a.startedAt).toISOString(),seconds:seconds===undefined?elapsedSeconds(a,now):safeNum(seconds,86400),pages:Math.max(0,end-a.startPage),startPage:a.startPage,endPage:end,mode:a.mode,insightIds:a.insightIds};
}
export function hasReadingProgress(s:ReadingSession){return s.seconds>0||s.pages>0||(typeof s.startPercent==="number"&&typeof s.endPercent==="number"&&s.endPercent>s.startPercent);}
export function sumSessions(s: ReadingSession[]) {
  return {seconds:s.reduce((n,x)=>n+safeNum(x.seconds),0),pages:s.reduce((n,x)=>n+safeNum(x.pages),0),days:new Set(s.filter(hasReadingProgress).map(x=>dayKey(x.date))).size};
}
export function periods(sessions: ReadingSession[], scope: "Semana"|"Mês"|"Ano", anchor=dayKey()) {
  const d=fromKey(anchor), start=scope==="Semana"?mondayKey(anchor):scope==="Mês"?dayKey(new Date(d.getFullYear(),d.getMonth(),1)):dayKey(new Date(d.getFullYear(),0,1));
  const end=scope==="Semana"?shiftDay(start,7):scope==="Mês"?dayKey(new Date(d.getFullYear(),d.getMonth()+1,1)):dayKey(new Date(d.getFullYear()+1,0,1));
  const items=sessions.filter(x=>{const key=dayKey(x.date);return key>=start&&key<end;});
  let keys:string[];
  if(scope==="Ano") keys=Array.from({length:12},(_,i)=>dayKey(new Date(d.getFullYear(),i,1)));
  else {keys=[];for(let k=start;k<end;k=shiftDay(k,1)) keys.push(k);}
  return {start,end,items, ...sumSessions(items), points:keys.map(key=>({key,...sumSessions(items.filter(x=>scope==="Ano"?dayKey(x.date).slice(0,7)===key.slice(0,7):dayKey(x.date)===key))}))};
}
export function streak(sessions: ReadingSession[], today=dayKey()): number {
  const seen=new Set(sessions.filter(hasReadingProgress).map(x=>dayKey(x.date))); let cursor=seen.has(today)?today:shiftDay(today,-1);let n=0;
  while(seen.has(cursor)){n++;cursor=shiftDay(cursor,-1);}return n;
}
export function achievements(sessions: ReadingSession[], books: Book[], insights: Insight[], now=dayKey()) {
  const total=sumSessions(sessions), done=books.filter(x=>bookStatus(x.status)==="Concluído").length;
  const measures=[["first","Primeiro capítulo",sessions.length,1,"Uma sessão registrada"],["hour","Uma hora de foco",total.seconds,3600,"60 minutos lendo"],["pages","Cem páginas",total.pages,100,"100 páginas em sessões"],["book","Livro concluído",done,1,"Primeiro livro finalizado"],["streak","Ritmo de leitura",streak(sessions,now),7,"7 dias seguidos"],["insight","Memória viva",insights.length,10,"10 insights anotados"],["thousand","Mil páginas",total.pages,1000,"Mil páginas em sessões"],["ten","Leitora assídua",done,10,"10 livros finalizados"]] as const;
  return measures.map(([id,title,value,goal,description])=>({id,title,value,goal,description,earned:value>=goal}));
}
export function rewards(state: ReadingState, books: Book[]) {
  const s=sumSessions(state.sessions), badges=achievements(state.sessions,books,state.insights).filter(b=>b.earned).length;
  const xp=Math.floor(s.seconds/60)*2+s.pages+state.sessions.length*5+state.insights.length*3+badges*25;
  const points=Math.floor(s.seconds/60)+Math.floor(s.pages/5)+badges*10+state.claimedWeeks.length*15;
  return {xp,level:Math.min(100,1+Math.floor(xp/100)),points,balance:Math.max(0,points-state.spent)};
}
export function timeLabel(seconds: number): string {
  const n=safeNum(seconds),h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;
  return h?String(h)+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0"):String(m).padStart(2,"0")+":"+String(s).padStart(2,"0");
}
export function makeId(): string {return typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);}
export function normalizeState(raw: unknown): ReadingState {
  const d=freshState();
  if(!raw||typeof raw!=="object") return d;
  const s=raw as Partial<ReadingState>;
  const validSession=(x:unknown):x is ReadingSession=>!!x&&typeof x==="object"&&typeof (x as ReadingSession).id==="string"&&typeof (x as ReadingSession).date==="string"&&Number.isFinite(Date.parse((x as ReadingSession).date));
  return {...d,...s,version:1,weeklyGoal:safeNum(s.weeklyGoal,10080)||d.weeklyGoal,annualGoal:safeNum(s.annualGoal,1000)||d.annualGoal,
    sessions:Array.isArray(s.sessions)?s.sessions.filter(validSession):d.sessions,
    insights:Array.isArray(s.insights)?s.insights:d.insights,words:Array.isArray(s.words)?s.words:d.words,folders:Array.isArray(s.folders)?s.folders:d.folders,
    ownedDecor:Array.isArray(s.ownedDecor)?s.ownedDecor:d.ownedDecor,shelfDecor:Array.isArray(s.shelfDecor)?s.shelfDecor:d.shelfDecor,
    spent:safeNum(s.spent),claimedWeeks:Array.isArray(s.claimedWeeks)?s.claimedWeeks:d.claimedWeeks,show:Array.isArray(s.show)?s.show:d.show,
    view:s.view==="grid"?"grid":"shelf",dailyGoal:safeNum(s.dailyGoal,1440)||d.dailyGoal,soundEffects:s.soundEffects!==false,shelfSize:s.shelfSize==="compact"?"compact":"large",shelfWood:s.shelfWood==="oak"||s.shelfWood==="light"?s.shelfWood:"walnut",
    active:s.active&&typeof s.active.id==="string"&&typeof s.active.bookId==="string"?s.active:null};
}
export function moveItem<T>(items:T[], from:number,to:number):T[] {
  if(from<0||to<0||from>=items.length||to>=items.length||from===to)return items;
  const a=items.slice(),[item]=a.splice(from,1);a.splice(to,0,item);return a;
}

export type ProgressUnit="page"|"percent";
type Entry={unit:ProgressUnit;start:number;end:number;complete:boolean;manual:boolean;now?:number};
export function recordProgress(active:ActiveReading,book:Book,input:Entry):{session:ReadingSession;book:Book}|null{
 const {unit,manual,complete}=input,now=input.now??Date.now(),total=safeNum(book.totalPages);
 const limit=unit==="percent"?100:total||10_000_000;
 if(!Number.isFinite(input.start)||!Number.isFinite(input.end)||input.start<0||input.end<0||input.start>limit||input.end>limit)return null;
 const start=unit==="page"?Math.trunc(input.start):input.start;
 const end=complete&& (unit==="percent"||total)?limit:unit==="page"?Math.trunc(input.end):input.end;
 if(end<start)return null;
 const startPage=unit==="page"?start:total?Math.round(total*start/100):current(book);
 const endPage=unit==="page"?end:total?Math.round(total*end/100):current(book);
 const session=finishReading({...active,startPage},book,endPage,now);
 if(unit==="percent"){session.startPercent=start;session.endPercent=end;session.pagesEstimated=!!total;}
 if(session.seconds===0&&session.pages===0&&!(unit==="percent"&&end>start)&&!complete)return null;
 const finished=complete||end===100;
 const next:Book=unit==="percent"?{...book,currentPage:endPage,currentPercent:finished?100:end,status:finished?"Concluído":"Lendo",finishedAt:finished?book.finishedAt||new Date(now).toISOString():undefined}:updatedPage(book,endPage,complete,new Date(now).toISOString());
 // Historical/manual logs must never regress current book progress.
 const prior=unit==="percent"?progress(book):current(book);
 const nextProgress=unit==="percent"?end:endPage;
 return {session,book:manual&&!complete&&(nextProgress<prior||bookStatus(book.status)==="Concluído")?book:next};
}
