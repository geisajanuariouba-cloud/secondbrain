import type {Book} from "./reading-model";
import {validISBN,rankedBooks,type CatalogBook} from "./book-photo-model";
const clean=(v:string)=>v.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function selectCover(book:Book,docs:CatalogBook[]){
  const exact=rankedBooks(docs,book.title+" "+book.author).filter(x=>x.book.cover_i&&clean(x.book.title)===clean(book.title)&&x.author>=.99);
  if(exact.length===1)return "https://covers.openlibrary.org/b/id/"+exact[0].book.cover_i+"-L.jpg?default=false";
  return undefined;
}
export async function isUsableCover(url:string):Promise<boolean>{
  return new Promise(resolve=>{
    const img=new Image(),timer=window.setTimeout(()=>{img.onload=null;img.onerror=null;resolve(false);},6500);
    function done(ok:boolean){clearTimeout(timer);resolve(ok);}
    img.onload=()=>done(img.naturalWidth>=35&&img.naturalHeight>=50);img.onerror=()=>done(false);img.src=url;
  });
}
export async function resolveCover(book:Book,signal:AbortSignal){
  const isbn=book.isbn?validISBN(book.isbn):null;
  if(isbn){const url="https://covers.openlibrary.org/b/isbn/"+isbn+"-L.jpg?default=false";if(await isUsableCover(url))return url;return undefined;}
  if(signal.aborted||!book.title||!book.author)return;
  const q=new URLSearchParams({title:book.title,author:book.author,lang:"pt",limit:"8",fields:"key,title,author_name,cover_i,editions,editions.key,editions.title,editions.cover_i,editions.language"});
  const resp=await fetch("https://openlibrary.org/search.json?"+q,{signal});
  if(!resp.ok)return;const data=await resp.json();
  const candidate=selectCover(book,Array.isArray(data.docs)?data.docs:[]);
  return candidate&&await isUsableCover(candidate)?candidate:undefined;
}
