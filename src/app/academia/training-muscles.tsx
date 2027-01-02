"use client";
// Same calibrated generic illustration geometry as Saúde. Highlights reflect selected exercise groups only.
type Region={m:string;d:string;marker:[number,number]};
// Paths are calibrated in the original illustration coordinate system (1536×1024).
// The teaching figure is generic; color is based only on logged sets, not on a real person's anatomy.
const front:Region[]=[
 {m:"Ombros",d:"M344 174 C304 163 274 184 265 212 C256 229 262 251 269 266 C286 242 300 224 320 208 C334 197 339 187 344 174Z",marker:[300,207]},
 {m:"Peitoral",d:"M343 181 C364 179 394 184 400 197 L400 255 C382 273 355 277 328 265 C311 257 301 240 307 222 C314 202 328 189 343 181Z",marker:[356,226]},
 {m:"Bíceps",d:"M300 239 C288 235 274 253 267 277 C257 299 250 323 247 347 C249 357 258 360 269 350 C287 329 300 302 308 275 C313 258 309 246 300 239Z",marker:[276,300]},
 {m:"Antebraços",d:"M250 347 C261 348 269 359 260 378 C243 416 216 448 197 477 C192 485 186 484 188 471 C196 434 207 396 221 371 C230 354 242 347 250 347Z",marker:[225,407]},
 {m:"Abdômen",d:"M368 270 C379 264 393 266 400 276 L400 437 C389 452 371 448 360 419 C347 392 334 353 331 321 C328 300 338 283 354 273Z",marker:[374,344]},
 {m:"Quadríceps",d:"M331 429 C343 424 359 435 369 456 C381 483 389 527 387 568 C384 614 371 650 346 679 C337 686 326 680 315 664 C301 638 299 606 302 568 C306 513 315 466 331 429Z",marker:[347,555]},
 {m:"Panturrilhas",d:"M323 703 C339 693 351 703 359 730 C371 773 361 817 349 864 L338 923 C335 936 321 934 316 920 C303 879 295 834 299 787 C304 745 312 715 323 703Z",marker:[330,794]},
];
const back:Region[]=[
 {m:"Ombros",d:"M1087 170 C1054 162 1018 177 999 199 C983 217 987 240 990 262 C1009 235 1030 213 1053 199 C1070 188 1083 181 1087 170Z",marker:[1032,208]},
 {m:"Costas",d:"M1118 143 C1104 145 1089 158 1075 171 C1059 185 1050 203 1050 222 C1041 228 1033 248 1042 280 C1058 330 1085 382 1129 433 L1129 202 C1128 183 1124 162 1118 143Z",marker:[1094,286]},
 {m:"Tríceps",d:"M1017 242 C1000 247 986 267 980 288 C972 311 972 335 979 351 C984 360 993 350 1000 336 C1016 306 1028 276 1027 258 C1026 248 1023 242 1017 242Z",marker:[1001,296]},
 {m:"Antebraços",d:"M980 349 C990 349 994 361 987 379 C971 420 945 452 922 475 C917 484 911 479 914 466 C923 433 933 400 951 372 C960 357 971 349 980 349Z",marker:[953,407]},
 {m:"Glúteos",d:"M1084 403 C1106 399 1124 415 1130 444 L1130 485 C1127 505 1110 519 1085 516 C1060 516 1045 506 1044 483 C1040 450 1056 417 1084 403Z",marker:[1087,459]},
 {m:"Posteriores",d:"M1047 510 C1065 521 1093 522 1115 510 C1126 528 1127 556 1119 592 C1109 637 1095 673 1078 693 C1062 702 1049 678 1040 649 C1027 612 1025 569 1034 531 C1038 520 1043 514 1047 510Z",marker:[1080,603]},
 {m:"Panturrilhas",d:"M1051 701 C1068 694 1090 704 1099 733 C1112 768 1102 813 1084 840 L1078 911 C1076 929 1064 925 1058 913 C1040 870 1026 832 1028 792 C1030 754 1037 719 1051 701Z",marker:[1067,777]},
];

const normalized=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/^peito$/,"peitoral").replace(/^posterior$/,"posteriores");
export function TrainingMuscles({groups}:{groups:string[]}){
 const selected=new Set(groups.map(normalized));
 if(selected.has("pernas"))for(const g of ["quadriceps","gluteos","posteriores","panturrilhas"])selected.add(g);
 return <svg viewBox="92 0 1354 1024" role="img" aria-label={"Ilustração genérica com grupos da ficha destacados: "+groups.join(", ")}>
  <image href="/health/muscle-anatomy.webp" width="1536" height="1024" preserveAspectRatio="none"/>
  {[{regions:front,axis:404},{regions:back,axis:1132}].map(({regions,axis})=><g key={axis}>{[false,true].map(mirror=><g key={String(mirror)} transform={mirror?`translate(${axis*2} 0) scale(-1 1)`:undefined}>{regions.filter(r=>selected.has(normalized(r.m))).map((r,i)=><path key={r.m+i} d={r.d} fill="#267db6" fillOpacity=".72" style={{mixBlendMode:"color"}} stroke="#235e8e" strokeOpacity=".3" strokeWidth="1.5"/>)}</g>)}</g>)}
 </svg>
}
