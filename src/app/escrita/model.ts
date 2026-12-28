import type {ImageAppearance,ResponsivePlacement} from './image-model';
export type GratitudeDay = { date: string; items: string[] };
export type WritingEntry = { id: string; date: string; text: string };
export type WritingBook = { id: string; name: string; subtitle: string; tone: string; entries: WritingEntry[]; dated?:boolean };
export type VisionCard = { id: string; image: string; title: string; meaning: string; source?: string; appearance?:ImageAppearance; placement?:ResponsivePlacement };
export type Energy = Record<string, number>;
export type ResetSession = { date: string; minutes: number; kind: 'breathing' | 'walk' };
export const GRATITUDE_KEY = 'self-care-gratitude';
export const BOOKS_KEY = 'escrita-books-v1';
export const ENERGY_KEY = 'escrita-energy-v1';
export const SESSIONS_KEY = 'escrita-sessions-v1';
export const boardKey = (year:number) => `escrita-vision-${year}-v1`;
export const TONES = ['lilac','sage','peach','blue','sand','rose','ink'] as const;
export const DEFAULT_BOOKS:WritingBook[] = [
  {id:'journal',name:'Meu diário',subtitle:'Reflexões e memórias',tone:'sage',entries:[]},
  {id:'dreams',name:'Sonhos',subtitle:'O que quero construir',tone:'peach',entries:[]},
  {id:'ideas',name:'Ideias',subtitle:'Pensamentos que quero guardar',tone:'blue',entries:[]},
];
export function shiftDay(iso:string, amount:number) {const d=new Date(`${iso}T12:00:00`); d.setDate(d.getDate()+amount);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function weekDays(iso:string) {const d=new Date(`${iso}T12:00:00`);const start=shiftDay(iso,-((d.getDay()+6)%7));return Array.from({length:7},(_,i)=>shiftDay(start,i));}
export function datesFrom(gratitude:GratitudeDay[],books:WritingBook[]) {return [...gratitude.flatMap(d=>d.items.filter(x=>x.trim()).map(()=>d.date)), ...books.flatMap(b=>b.entries.filter(e=>e.text.trim()).map(e=>e.date))];}
export function writingStats(dates:string[],today:string) {const unique=[...new Set(dates.filter(d=>d<=today))].sort();const set=new Set(unique);let streak=0;let cursor=set.has(today)?today:shiftDay(today,-1);while(set.has(cursor)){streak++;cursor=shiftDay(cursor,-1);}let best=0,run=0,previous='';for(const date of unique){run=previous&&shiftDay(previous,1)===date?run+1:1;best=Math.max(best,run);previous=date;}return {streak,best,month:dates.filter(x=>x.startsWith(today.slice(0,7))&&x<=today).length,total:dates.filter(x=>x<=today).length,days:set};}
export function appendGratitude(current:GratitudeDay[],date:string,text:string) {const clean=text.trim();if(!clean)return current;return current.some(x=>x.date===date)?current.map(x=>x.date===date?{...x,items:[...x.items,clean]}:x):[{date,items:[clean]},...current];}
export function moveCard<T>(items:T[],from:number,to:number){if(from===to||from<0||to<0||from>=items.length||to>=items.length)return items;const next=items.slice();const [item]=next.splice(from,1);next.splice(to,0,item);return next;}
export function readArray<T>(key:string,fallback:T[]):T[]{try{const raw=localStorage.getItem(key);if(raw){const result=JSON.parse(raw);if(Array.isArray(result))return result as T[];}}catch{}return fallback;}
