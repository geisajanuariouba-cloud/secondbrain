import test from "node:test";
import assert from "node:assert/strict";
import {packShelves,shelfDimensions,shelfPose,reorderOnShelf} from "../src/app/livros/shelf-layout.ts";
import {preferredBook,rankedBooks,exactISBNMatch} from "../src/app/livros/book-photo-model.ts";
const book=(id,pose,pages=200)=>({id,title:"Livro "+id,author:"Autor",pose,status:"Para ler",totalPages:pages,currentPage:0,genre:[]});
test("shelf packs narrow spines and wide covers by real dimensions, preserving order",()=>{
 const books=[...Array.from({length:12},(_,i)=>book(String(i),"spine",200+i*25)),book("face","cover"),book("lying","stack")];
 const rows=packShelves(books,330,140,6);
 assert.deepEqual(rows.flat(),books);
 assert.ok(rows[0].length>3);
 for(const row of rows)assert.ok(row.reduce((n,b)=>n+shelfDimensions(b,140).width,0)+(row.length-1)*6<=330);
 assert.ok(shelfDimensions(book("big","spine",850),140).width>shelfDimensions(book("thin","spine",80),140).width);
 assert.equal(shelfPose(book("unassigned",undefined)),"spine");
});
test("drag order does not mutate originals and unknown IDs do nothing",()=>{
 const a=[book("one","cover"),book("two","spine"),book("three","stack")];
 assert.deepEqual(reorderOnShelf(a,"one","three").map(b=>b.id),["two","three","one"]);
 assert.equal(a[0].id,"one");assert.equal(reorderOnShelf(a,"missing","two"),a);
});
test("localized edition title and original cover take precedence over work title",()=>{
 const item={key:"/works/OL1W",title:"Atomic Habits",author_name:["James Clear"],cover_i:1,editions:{docs:[{key:"/books/OL2M",title:"Hábitos Atômicos",cover_i:2,language:["por"]}]}};
 assert.equal(preferredBook(item).title,"Hábitos Atômicos");
 assert.equal(preferredBook(item).cover_i,2);
 assert.equal(rankedBooks([item],"Hábitos Atômicos James Clear")[0].title,1);
 assert.match(exactISBNMatch({title:"A",authors:[{name:"B"}],cover:{large:"http://covers.openlibrary.org/b/id/5-L.jpg"}},"9780141439518").coverUrl,/^https:\/\/covers.openlibrary.org/);
});
