import test from 'node:test';
import assert from 'node:assert/strict';
import {validISBN,isbnFromText,photoQueries,rankedBooks,confidentMatch,fromCatalog,exactISBNMatch,findDuplicate} from '../src/app/livros/book-photo-model.ts';
test('ISBN only accepts correct checksums and extracts printed barcode number',()=>{
  assert.equal(validISBN('978-0-14-143951-8'),'9780141439518');
  assert.equal(validISBN('0141439513'),'0141439513');
  assert.equal(validISBN('9780141439517'),null);
  assert.equal(isbnFromText('Jane Austen\nISBN 978-0-14-143951-8'),'9780141439518');
  assert.equal(isbnFromText('1234567890'),null);
});
test('cover OCR uses bounded queries without boilerplate',()=>{
  const q=photoQueries('BEST SELLER\nOrgulho e Preconceito\nJane Austen\nEditora X');
  assert.ok(q.some(x=>x.includes('Orgulho e Preconceito')));
  assert.ok(q.every(x=>!x.includes('BEST SELLER')&&!x.includes('Editora')&&x.length<=120));
  assert.ok(q.length<=4);
});
test('clear title and author match may add a work, never fabricate a specific ISBN',()=>{
  const source=[{key:'/works/OL1W',title:'Orgulho e Preconceito',author_name:['Jane Austen'],number_of_pages_median:352,cover_i:1},{key:'/works/OL2W',title:'Outros poemas',author_name:['Outra Autora']}];
  const match=confidentMatch(rankedBooks(source,'Jane Austen\nOrgulho e Preconceito'));
  assert.equal(match?.key,'/works/OL1W');
  const b=fromCatalog(match);assert.equal(b.pages,352);assert.equal(b.pagesEstimated,true);assert.equal(b.isbn,undefined);assert.equal(b.exactISBN,false);
});
test('ambiguous title or missing author must not auto-add',()=>{
  const a={key:'/works/OL1W',title:'A Vida Inteira',author_name:['Ana Maria']};
  const b={key:'/works/OL2W',title:'A Vida Inteira',author_name:['Ana Maria']};
  assert.equal(confidentMatch(rankedBooks([a,b],'A vida inteira Ana Maria')),null);
  assert.equal(confidentMatch(rankedBooks([a],'A vida inteira')),null);
});
test('ISBN edition retains exact metadata and protects legacy duplicate',()=>{
  const m=exactISBNMatch({title:'Pride and Prejudice',authors:[{name:'Jane Austen'}],number_of_pages:352},'9780141439518');
  assert.equal(m?.pages,352);assert.equal(m?.exactISBN,true);
  assert.equal(findDuplicate([{id:'old',title:'Pride and Prejudice',author:'Jane Austen',isbn:'0141439513',status:'Lendo',genre:[],currentPage:8,totalPages:352}],m)?.id,'old');
  assert.equal(exactISBNMatch({title:'Only title'},'9780141439518'),null);
});
