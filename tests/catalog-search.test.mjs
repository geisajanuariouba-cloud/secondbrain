import test from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
registerHooks({resolve(specifier,context,nextResolve){try{return nextResolve(specifier,context);}catch(e){if(specifier.startsWith("./")&&!specifier.includes(".ts"))return nextResolve(specifier+".ts",context);throw e;}}});
const {normalizeQuery,canSearch,prefixQuery,searchUrl,searchCatalog,enrichMatch}=await import("../src/app/livros/catalog-search.ts");
const {catalogRating,fromCatalog}=await import("../src/app/livros/book-photo-model.ts");
const {coverThumbnail}=await import("../src/app/livros/book-covers.ts");

test("normalizes typing, meaningful input, ISBN search and URL-safe prefix fallback",()=>{
 assert.equal(normalizeQuery("  Hábitos    Atômicos "),"Hábitos Atômicos");
 assert.equal(canSearch(" "),false);assert.equal(canSearch("H"),false);assert.equal(canSearch("Ha"),true);
 const url=new URL(searchUrl("9780345816023"));assert.equal(url.searchParams.get("isbn"),"9780345816023");
 assert.equal(new URL(searchUrl("Harry Pot",1,true)).searchParams.get("q"),"Harry Pot*");
 assert.equal(prefixQuery('foo:bar*'), 'foo\\:bar\\**');
});
test("uses edition art, catalog ratings, and thumbnail URL without changing original",()=>{
 const work={key:"/works/OL1W",title:"Título",author_name:["Autor"],cover_i:100,ratings_average:4.15,ratings_count:12,number_of_pages_median:325};
 const m=fromCatalog(work);
 assert.equal(m.ratingAverage,4.15);assert.equal(m.ratingCount,12);assert.equal(m.pages,325);assert.equal(m.pagesEstimated,true);
 assert.equal(m.backCoverUrl,undefined);assert.equal(m.spineUrl,undefined);
 assert.equal(coverThumbnail(m.coverUrl),"https://covers.openlibrary.org/b/id/100-M.jpg?default=false");
 assert.match(m.coverUrl,/-L.jpg/);assert.deepEqual(catalogRating({...work,ratings_average:8}),{});
});
test("automatic prefix retry, localized works, caching, and enrichment use real-source metadata only",async()=>{
 const original=globalThis.fetch;let calls=0;
 try{
 globalThis.fetch=async(url)=>{
 calls++;if(decodeURIComponent(String(url)).includes("/works/OL1W.json"))return Response.json({description:{value:"Sinopse original"},subjects:["Assunto"]});
 if(calls===1)return Response.json({docs:[],numFound:0});
 return Response.json({docs:[{key:"/works/OL1W",title:"English title",author_name:["Author"],cover_i:100,editions:{docs:[{key:"/books/OL2M",title:"Título",cover_i:123,language:["por"]}]}}],numFound:1});
 };
 const controller=new AbortController(),result=await searchCatalog("Títu",1,controller.signal);
 assert.equal(calls,2);assert.equal(result.docs[0].title,"Título");assert.equal(result.docs[0].cover_i,123);
 await searchCatalog("Títu",1,controller.signal);assert.equal(calls,2);
 const m=await enrichMatch(fromCatalog(result.docs[0]),result.docs[0].key,controller.signal);
 assert.equal(m.synopsis,"Sinopse original");assert.deepEqual(m.genre,["Assunto"]);assert.equal(m.spineUrl,undefined);
 }finally{globalThis.fetch=original;}
});
