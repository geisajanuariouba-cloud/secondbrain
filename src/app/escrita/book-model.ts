import type {ImageAppearance} from './image-model';
import { shiftDay } from './model';
export type ScrapItem = { id:string; kind:'photo'|'text'|'sticker'|'paper'; value:string; x:number; y:number; width:number; rotation:number; color?:string; font?:string; appearance?:ImageAppearance };
export type Stroke = { id:string; points:string; color:string; width:number };
export type ScrapDay = { note:string; paper:'plain'|'lined'|'grid'|'dots'; items:ScrapItem[]; strokes:Stroke[]; mood?:number; writingMs?:number };
export type ScrapData = Record<string, ScrapDay>;
export const SCRAP_KEY='escrita-scrapbook-v1';
export const pageKey=(bookId:string,date:string)=>`${bookId}:${date}`;
export const blankPage=():ScrapDay=>({note:'',paper:'plain',items:[],strokes:[]});
export function hasContent(page?:ScrapDay){return Boolean(page&&(page.note.trim()||page.items.length||page.strokes.length||page.mood));}
export const dateWindow=(date:string,count=6)=>Array.from({length:count},(_,i)=>shiftDay(date,i-Math.floor(count/2)));
export const monthStart=(date:string)=>`${date.slice(0,7)}-01`;
export function shiftMonth(date:string,n:number){const d=new Date(`${monthStart(date)}T12:00:00`);d.setMonth(d.getMonth()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`;}
export function monthCells(month:string){const day=monthStart(month);const d=new Date(`${day}T12:00:00`);const len=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();return [...Array.from({length:d.getDay()},()=>null),...Array.from({length:len},(_,i)=>shiftDay(day,i))];}
export function photoFor(page?:ScrapDay){return page?.items.find(i=>i.kind==='photo')?.value;}
export function contentDates(data:ScrapData){return Object.entries(data).filter(([,p])=>Boolean(p.note.trim()||p.items.length||p.strokes.length)).map(([key])=>key.slice(-10));}
export function moveItem(item:ScrapItem,x:number,y:number){return {...item,x:Math.max(0,Math.min(100-item.width,x)),y:Math.max(0,Math.min(92,y))};}

// Time is accumulated in milliseconds while the editor is active and visible.
export const WRITING_IDLE_MS=60_000;
export function writingDelta(last:number,now:number,lastActivity:number,active:boolean){return active?Math.max(0,Math.min(now,lastActivity+WRITING_IDLE_MS)-last):0;}
export function formatWritingTime(ms:number){const seconds=Math.max(0,Math.floor(ms/1000));const h=Math.floor(seconds/3600),m=Math.floor(seconds/60)%60,s=seconds%60;return h?`${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`:`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;}
