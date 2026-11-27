const alphabet = {
 W:["1100011","1100011","1100011","1101011","1111111","1110111","1100011"],
 A:["011110","110011","110011","111111","110011","110011","110011"],
 L:["11000","11000","11000","11000","11000","11000","11111"],
 K:["110011","110110","111100","111000","111100","110110","110011"],
 I:["1111","0110","0110","0110","0110","0110","1111"],
 C:["011110","110011","110000","110000","110000","110011","011110"],
 E:["11111","11000","11000","11110","11000","11000","11111"],
 R:["111110","110011","110011","111110","111100","110110","110011"],
 S:["011111","110000","110000","011110","000011","000011","111110"]
};
function glyphs(word) {
 let x=0, d="";
 for(const letter of word){
  const rows=alphabet[letter];
  rows.forEach((row,y)=>{for(let i=0;i<row.length;i++) if(row[i]==="1") d+="M"+(x+i)+" "+y+"h1v1h-1z";});
  x+=rows[0].length+1;
 }
 return {d,width:x-1};
}
function Word({word,y,scale,fill}) {
 const {d,width}=glyphs(word);
 return <g transform={`translate(${(320-width*scale)/2} ${y}) scale(${scale}) skewX(-5)`}>
  <path d={d} transform="translate(.7 1.1)" stroke="#281e30" strokeWidth="1.55" fill="#281e30"/>
  <path d={d} stroke="#271d30" strokeWidth="1.2" fill="#271d30"/>
  <path d={d} transform="translate(0 .48)" fill={word==="WALL"?"#a59c95":"#c76d20"}/>
  <path d={d} fill={fill}/>
 </g>;
}
export default function PixelTitle(){
 return <svg role="img" aria-label="Wall Kickers" className="pixelTitle" viewBox="0 0 325 124"><defs><linearGradient id="gold" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop offset="0" stopColor="#ffed77"/><stop offset=".48" stopColor="#ffdf50"/><stop offset=".49" stopColor="#ffc83c"/><stop offset="1" stopColor="#ffbd2e"/></linearGradient></defs><Word word="WALL" scale={7.8} y={5} fill="#fff9db"/><Word word="KICKERS" scale={6.7} y={64} fill="url(#gold)"/></svg>;
}
