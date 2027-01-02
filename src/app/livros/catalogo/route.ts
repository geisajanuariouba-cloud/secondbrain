import {NextRequest,NextResponse} from "next/server";
export const dynamic="force-dynamic";
const searchFields=new Set("key title author_name cover_i first_publish_year number_of_pages_median edition_count ratings_average ratings_count subject editions editions.key editions.title editions.cover_i editions.language".split(" "));
/** Same-origin bridge to public bibliographic records. Fixed provider and read-only paths; middleware authenticates /livros. */
export async function GET(req:NextRequest){
 const source=req.nextUrl.searchParams.get("path")??"";
 if(source.length>2200||!source.startsWith("/")||source.startsWith("//"))return NextResponse.json({error:"invalid request"},{status:400});
 let url:URL;try{url=new URL(source,"https://openlibrary.org");}catch{return NextResponse.json({error:"invalid request"},{status:400});}
 if(url.origin!=="https://openlibrary.org"||url.hash||url.username||url.password)return NextResponse.json({error:"invalid request"},{status:400});
 const p=url.pathname,q=url.searchParams;
 const ok=p==="/search.json"?
   [...q.keys()].every(k=>["q","isbn","title","author","lang","limit","page","fields"].includes(k))&&
   ["q","title","author","isbn"].some(k=>(q.get(k)?.length??0)>0)&&
   ["q","title","author","isbn"].every(k=>(q.get(k)?.length??0)<=180)&&
   (q.get("lang")===null||/^[a-z]{2}$/.test(q.get("lang")!))&&
   Number(q.get("limit")??16)>=1&&Number(q.get("limit")??16)<=24&&Number(q.get("page")??1)>=1&&Number(q.get("page")??1)<=500&&
   (q.get("fields")??"key,title,author_name").split(",").every(f=>searchFields.has(f))
 :p==="/api/books"?
   [...q.keys()].every(k=>["bibkeys","jscmd","format"].includes(k))&&/^ISBN:(?:\d{13}|\d{9}[\dX])$/.test(q.get("bibkeys")??"")&&q.get("jscmd")==="data"&&q.get("format")==="json"
 :/^\/works\/OL\d+W\/editions\.json$/.test(p)?
   [...q.keys()].every(k=>["offset","limit"].includes(k))&&Number(q.get("limit")??16)>=1&&Number(q.get("limit")??16)<=24&&Number(q.get("offset")??0)>=0&&Number(q.get("offset")??0)<=12000
 :/^\/(?:works\/OL\d+W|books\/OL\d+M)\.json$/.test(p)&&!url.search;
 if(!ok)return NextResponse.json({error:"invalid request"},{status:400});
 try{
 const response=await fetch(url,{signal:AbortSignal.timeout(14000),cache:"no-store",headers:{"Accept":"application/json"},redirect:"error"});
 if(!response.ok)return NextResponse.json({error:"catalog unavailable"},{status:response.status===429?429:502});
 const raw=await response.text();if(raw.length>2_000_000)throw Error("large response");
 return NextResponse.json(JSON.parse(raw),{headers:{"Cache-Control":"private, no-store"}});
 }catch{return NextResponse.json({error:"catalog unavailable"},{status:502});}
}
