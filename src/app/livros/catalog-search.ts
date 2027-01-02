import type { CatalogBook,PhotoMatch } from "./book-photo-model";
import { validISBN,preferredBook } from "./book-photo-model";
const fields="key,title,author_name,cover_i,first_publish_year,number_of_pages_median,edition_count,ratings_average,ratings_count,editions,editions.key,editions.title,editions.cover_i,editions.language";
export const CATALOG_PAGE=16;
export const normalizeQuery=(term:string)=>term.normalize("NFC").trim().replace(/\s+/g," ").slice(0,150);
export const canSearch=(term:string)=>normalizeQuery(term).length>=2;
// Escape user text before adding the final prefix wildcard; never pass arbitrary SOLR syntax in fallback.
export const prefixQuery=(term:string)=>normalizeQuery(term).split(/\s+/).map(x=>x.replace(/[+\-!(){}\[\]^"~*?:\\/|&]/g,"\\$&")).join(" ")+"*";
export function searchUrl(term:string,page=1,prefix=false){
 const value=normalizeQuery(term),isbn=validISBN(value);
 const p=new URLSearchParams({[isbn?"isbn":"q"]:isbn|| (prefix?prefixQuery(value):value),page:String(page),limit:String(CATALOG_PAGE),lang:"pt",fields});
 return "https://openlibrary.org/search.json?"+p;
}
export function catalogFetch(url:string,init:RequestInit={}){
 const target=new URL(url);if(target.origin!=="https://openlibrary.org")throw Error("Invalid catalog source");
 return fetch("/livros/catalogo?"+new URLSearchParams({path:target.pathname+target.search}),init);
}
type CatalogResponse={docs:CatalogBook[];total:number};
const cache=new Map<string,CatalogResponse>();
export async function searchCatalog(term:string,page:number,signal:AbortSignal):Promise<CatalogResponse>{
 const key=normalizeQuery(term).toLocaleLowerCase()+"|"+page;
 const cached=cache.get(key);if(cached)return cached;
 const fetchPage=async(prefix=false)=>{
  const r=await catalogFetch(searchUrl(term,page,prefix),{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
  if(!r.ok)throw Error("catalog unavailable");const j=await r.json();
  const docs:Array<CatalogBook>=Array.isArray(j.docs)?j.docs.filter((b:CatalogBook)=>b.title&&b.key).map(preferredBook):[];
  return {docs,total:Number(j.numFound??j.num_found??0)};
 };
 let data=await fetchPage();
 if(!data.docs.length&&page===1&&!validISBN(term)&&normalizeQuery(term).length>=3&&!signal.aborted)data=await fetchPage(true);
 if(!signal.aborted){cache.set(key,data);if(cache.size>40)cache.delete(cache.keys().next().value!);}
 return data;
}
export async function enrichMatch(match:PhotoMatch,workKey:string|undefined,signal:AbortSignal):Promise<PhotoMatch>{
 const key=workKey?.startsWith("/works/")?workKey:workKey?"/works/"+workKey:undefined;
 if(!key||!/^\/works\/OL\d+W$/.test(key))return match;
 try{
 const r=await catalogFetch("https://openlibrary.org"+key+".json",{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
 if(!r.ok)return match;
 const d=await r.json();
 const description=typeof d.description==="string"?d.description:typeof d.description?.value==="string"?d.description.value:undefined;
 return {...match,synopsis:description?.trim().slice(0,6000)||match.synopsis,genre:match.genre.length?match.genre:Array.isArray(d.subjects)?d.subjects.filter((x:unknown)=>typeof x==="string").slice(0,3):[]};
 }catch{return match;}
}
