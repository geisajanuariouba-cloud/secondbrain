import type { Book } from "./reading-model";
export type ShelfPose = NonNullable<Book["pose"]>;
export function shelfPose(book:Book):ShelfPose {
  return book.pose || (book.status==="Lendo"?"cover":"spine");
}
export function shelfDimensions(book:Book,height:number,pose=shelfPose(book)){
  const variation=book.totalPages>0?Math.min(1,book.totalPages/850):.4;
  const h=Math.round(height*(.85+(book.title.length%7)/46));
  const thickness=Math.round(Math.max(21,height*(.12+.13*variation)));
  const coverWidth=Math.round(h*.68);
  return {height:h,width:pose==="spine"?thickness:pose==="stack"?h:pose==="left"||pose==="right"?coverWidth+Math.round(h*.12):coverWidth,thickness,coverWidth};
}
export function packShelves(books:Book[],width:number,height:number,gap=5){
  const rows:Book[][]=[];let row:Book[]=[],occupied=0;
  for(const book of books){const size=shelfDimensions(book,height).width;
    if(row.length&&occupied+gap+size>width){rows.push(row);row=[];occupied=0;}
    occupied+=(row.length?gap:0)+size;row.push(book);
  }
  if(row.length)rows.push(row);return rows;
}
export function reorderOnShelf<T extends {id:string}>(items:T[],source:string,target:string){
  const a=items.findIndex(item=>item.id===source),b=items.findIndex(item=>item.id===target);
  if(a<0||b<0||a===b)return items;
  const next=items.slice(),[item]=next.splice(a,1);
  next.splice(b,0,item);return next;
}
