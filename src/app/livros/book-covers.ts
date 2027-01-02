import type {Book} from "./reading-model";
import {validISBN,rankedBooks,exactISBNMatch,fromCatalog,catalogRating,type CatalogBook,type PhotoMatch} from "./book-photo-model";
import {searchCatalog,enrichMatch,catalogFetch} from "./catalog-search";
export function coverThumbnail(url?:string,size:"S"|"M"|"L"="M"):string|undefined{
  if(!url)return undefined;
  try{const u=new URL(url);if(u.protocol==="https:"&&u.hostname==="covers.openlibrary.org"){u.pathname=u.pathname.replace(/-[SML]\.jpg$/i,"-"+size+".jpg");return u.toString();}}catch{/* preserve local image */}
  return url;
}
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
  const resp=await catalogFetch("https://openlibrary.org/search.json?"+q,{signal});
  if(!resp.ok)return;const data=await resp.json();
  const candidate=selectCover(book,Array.isArray(data.docs)?data.docs:[]);
  return candidate&&await isUsableCover(candidate)?candidate:undefined;
}

/** Read verified fields only; callers must preserve existing personal ratings/progress and known edition details. */
export async function resolveMetadata(book:Book,signal:AbortSignal):Promise<PhotoMatch|undefined>{
 const isbn=book.isbn?validISBN(book.isbn):null;
 const matches=(docs:CatalogBook[])=>docs.filter(x=>clean(x.title)===clean(book.title)&&clean(x.author_name?.join(", ")??"")===clean(book.author));
 try{
 if(isbn){
   const r=await catalogFetch("https://openlibrary.org/api/books?bibkeys="+encodeURIComponent("ISBN:"+isbn)+"&jscmd=data&format=json",{signal:AbortSignal.any([signal,AbortSignal.timeout(12000)])});
   if(!r.ok)return;const j=await r.json();const exact=exactISBNMatch(j["ISBN:"+isbn]??{},isbn);
   if(!exact)return;
   // Only join work-level data if the ISBN search identifies one work.
   try{const data=await searchCatalog(isbn,1,signal);const docs=data.docs;if(docs.length===1)return enrichMatch({...exact,...catalogRating(docs[0])},docs[0].key,signal);}catch{/* retain verified ISBN metadata */}
   return exact;
 }
 if(!book.title||!book.author||signal.aborted)return;
 const data=await searchCatalog(book.title+" "+book.author,1,signal),docs=matches(data.docs);
 if(docs.length!==1)return;
 return enrichMatch(fromCatalog(docs[0]),docs[0].key,signal);
 }catch{return undefined;}
}
