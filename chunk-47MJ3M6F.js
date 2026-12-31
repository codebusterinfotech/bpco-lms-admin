function m(r,n){let u=(e,b)=>Array.from({length:b-e+1},(l,i)=>e+i);return n<=7?u(1,n):r<=4?[...u(1,5),null,n]:r>=n-3?[1,null,...u(n-4,n)]:[1,null,r-1,r,r+1,null,n]}export{m as a};
