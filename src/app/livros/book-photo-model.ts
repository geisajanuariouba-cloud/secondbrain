import type { Book } from "./reading-model";

export type CatalogBook = {
  key: string; title: string; author_name?: string[]; number_of_pages_median?: number;
  cover_i?: number; first_publish_year?: number; isbn?: string[]; subject?: string[];
  ratings_average?: number; ratings_count?: number; edition_count?: number; edition_key?: string[]; publisher?: string[]; editions?:{docs?:{key:string;title?:string;cover_i?:number;language?:string[]}[]};
};
export type PhotoMatch = {
  key: string; title: string; author: string; pages?: number; pagesEstimated?: boolean;
  coverUrl?: string; genre: string[]; isbn?: string; year?: number; publisher?: string;
  catalogUrl: string; exactISBN: boolean; backCoverUrl?: string; spineUrl?: string; ratingAverage?: number; ratingCount?: number; synopsis?: string; catalogSource?: string;
};

const cleanup = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const stop = new Set(["a","o","as","os","de","da","do","das","dos","e","em","um","uma","the","of","and","in","a","an","to","por","by"]);
export const words = (s: string) => cleanup(s).split(/\s+/).filter(w=>w.length>1&&!stop.has(w));
export function validISBN(input: string): string | null {
  const s=input.toUpperCase().replace(/[^0-9X]/g,"");
  if (/^\d{13}$/.test(s) && /^97[89]/.test(s)) {
    const sum=[...s.slice(0,12)].reduce((n,x,i)=>n+Number(x)*(i%2?3:1),0);
    return (10-sum%10)%10===Number(s[12])?s:null;
  }
  if (/^\d{9}[\dX]$/.test(s)) {
    const sum=[...s].reduce((n,x,i)=>n+(x==="X"?10:Number(x))*(10-i),0);
    return sum%11===0?s:null;
  }
  return null;
}
export function isbnFromText(text: string): string | null {
  const options: string[] = [];
  for (const line of text.split(/[\r\n]+/)) {
    if (/isbn/i.test(line)) options.push(...(line.match(/(?:97[89][\s-]*)?\d(?:[\d -]{7,20})[\dX]/gi)||[]));
    options.push(...(line.match(/97[89](?:[ -]*\d){10}/g)||[]));
  }
  return options.map(validISBN).find(Boolean)??null;
}
export function readableLines(text: string) {
  return text.split(/[\r\n]+/).map(x=>x.normalize("NFKC").replace(/[^\p{L}\p{N}\s:'’\-]/gu," ").replace(/\s+/g," ").trim()).filter(x=>x.length>=3&&x.length<=90&&/[\p{L}]/u.test(x)&&!/^isbn\b|^www\b|^(best[ -]?seller|editora|edi[cç][aã]o|new york times|new york times bestseller)\b/i.test(x)).slice(0,8);
}
export function photoQueries(text: string): string[] {
  const lines=readableLines(text);
  // Multi-line covers and an author-first cover both benefit from short fallback queries.
  const candidate=[lines.slice(0,3).join(" "),lines.slice(0,2).join(" "),lines[0],lines[1],lines[2]];
  return [...new Set(candidate.filter((x):x is string=>!!x&&words(x).length>0).map(x=>x.slice(0,120)))].slice(0,4);
}
export function matchScore(book: CatalogBook, text: string) {
  const found=new Set(words(text));const title=words(book.title),author=words(book.author_name?.join(" ")??"");
  const coverage=(w:string[])=>w.length?w.filter(x=>found.has(x)).length/w.length:0;
  const t=coverage(title),a=coverage(author);
  return {title:t,author:a,score:.72*t+.28*a};
}
export function preferredBook(b:CatalogBook):CatalogBook {
  const edition=b.editions?.docs?.[0];
  // The search service orders editions using query relevance and the requested language.
  return edition?.title?{...b,title:edition.title,cover_i:edition.cover_i??(edition.title===b.title?b.cover_i:undefined)}:b;
}
export function rankedBooks(items: CatalogBook[], text: string) {
  const unique=new Map<string,CatalogBook>();
  for(const x of items)if(x.key&&x.title&&x.author_name?.length&&!unique.has(x.key))unique.set(x.key,preferredBook(x));
  return [...unique.values()].map(book=>({book,...matchScore(book,text)})).sort((a,b)=>b.score-a.score).slice(0,8);
}
export function confidentMatch(items: ReturnType<typeof rankedBooks>) {
  const a=items[0],b=items[1];
  // Work identity rather than edition. Require full title/author, sufficient words,
  // and a clear margin over any competing candidate; otherwise ask the reader.
  if(!a||a.title<.99||a.author<.99||words(a.book.title).length<2||!a.book.author_name?.length)return null;
  if(b&&a.score-b.score<.18)return null;
  return a.book;
}
export const safePages = (n:unknown) => typeof n==="number"&&Number.isInteger(n)&&n>0&&n<20000?n:undefined;
const safeYear = (n:unknown) => typeof n==="number"&&Number.isInteger(n)&&n>0&&n<=new Date().getFullYear()+2?n:undefined;
export function catalogRating(b:CatalogBook): Pick<PhotoMatch,"ratingAverage"|"ratingCount"> {
  const ratingAverage=typeof b.ratings_average==="number"&&Number.isFinite(b.ratings_average)&&b.ratings_average>0&&b.ratings_average<=5?b.ratings_average:undefined;
  const ratingCount=typeof b.ratings_count==="number"&&Number.isInteger(b.ratings_count)&&b.ratings_count>0?b.ratings_count:undefined;
  return ratingAverage&&ratingCount?{ratingAverage,ratingCount}:{};
}
export function fromCatalog(b:CatalogBook):PhotoMatch {
  return {...catalogRating(b),catalogSource:"Open Library",key:b.key,title:b.title.trim(),author:b.author_name?.join(", ").trim()||"",pages:safePages(b.number_of_pages_median),pagesEstimated:!!safePages(b.number_of_pages_median),coverUrl:b.cover_i?"https://covers.openlibrary.org/b/id/"+b.cover_i+"-L.jpg?default=false":undefined,genre:(b.subject??[]).slice(0,3),year:safeYear(b.first_publish_year),publisher:undefined,catalogUrl:"https://openlibrary.org"+b.key,exactISBN:false};
}
type ISBNData={title?:string;authors?:{name?:string}[];number_of_pages?:number;cover?:{small?:string;medium?:string;large?:string};subjects?:{name?:string}[];publishers?:{name?:string}[];publish_date?:string;url?:string;};
export function exactISBNMatch(data:ISBNData,isbn:string):PhotoMatch|null {
  if(!validISBN(isbn)||!data.title?.trim()||!data.authors?.some(x=>x.name?.trim()))return null;
  const author=data.authors.map(x=>x.name?.trim()).filter(Boolean).join(", ");
  const y=data.publish_date?.match(/\b(\d{4})\b/)?.[1];
  const cover=data.cover?.large??data.cover?.medium??data.cover?.small;
  return {catalogSource:"Open Library",key:"ISBN:"+isbn,title:data.title.trim(),author,pages:safePages(data.number_of_pages),coverUrl:/^https?:\/\/covers\.openlibrary\.org\//.test(cover??"")&&cover?cover.replace(/^http:/,"https:"): "https://covers.openlibrary.org/b/isbn/"+isbn+"-L.jpg?default=false",genre:(data.subjects??[]).map(x=>x.name).filter((x):x is string=>!!x).slice(0,3),isbn,year:safeYear(Number(y)),publisher:data.publishers?.[0]?.name,catalogUrl:"https://openlibrary.org/isbn/"+isbn,exactISBN:true};
}
function isbnKey(input?:string):string|null {
  const s=input?validISBN(input):null;if(!s)return null;if(s.length===13)return s;
  const base="978"+s.slice(0,9),sum=[...base].reduce((n,x,i)=>n+Number(x)*(i%2?3:1),0);
  return base+((10-sum%10)%10);
}
export function findDuplicate(books:Book[],match:PhotoMatch) {
  const matchISBN=isbnKey(match.isbn);
  return books.find(b=>matchISBN&&isbnKey(b.isbn)===matchISBN)
    ?? books.find(b=>cleanup(b.title)===cleanup(match.title)&&cleanup(b.author)===cleanup(match.author)&&(!matchISBN||!isbnKey(b.isbn)||isbnKey(b.isbn)===matchISBN));
}
