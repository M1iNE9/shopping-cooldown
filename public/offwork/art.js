// All scenery is drawn on a small integer grid. No image downloads or font requests.
const Art = (() => {
  const ink = '#353233', fur = '#ffa846', sun = '#ffcb69', ginger = '#d96a30', white = '#fff4d4'
  function brush(canvas, w, h) {
    canvas.width = w
    canvas.height = h
    const c = canvas.getContext('2d')
    const r = (x,y,w,h,col) => {
      c.fillStyle = col
      c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
    }
    // Scan in rows so arc edges keep the same pixel size as the sprites.
    function oval(x,y,rx,ry,col) {
      for (let i=-ry;i<=ry;i++) {
        const a = Math.round(rx*Math.sqrt(1-i*i/((ry+.35)**2)))
        r(x-a,y+i,2*a+1,1,col)
      }
    }
    function line(x,y,X,Y,n,col) {
      const d = Math.max(1,Math.abs(X-x),Math.abs(Y-y))
      for(let i=0;i<=d;i++) r(x+(X-x)*i/d,y+(Y-y)*i/d,n,n,col)
    }
    function sprite(x,y,rows,keys) {
      rows.forEach((row,j)=>[...row].forEach((v,i)=>{ if(keys[v]) r(x+i,y+j,1,1,keys[v]) }))
    }
    return {c,r,oval,line,sprite}
  }
  const face = [
    '....####...............####....',
    '...#FFFF##...........##FFFF#...',
    '...#FSSFFF##..#####..#FFSSF#...',
    '..#FSppFFF###########FFFppSF#..',
    '..#FSppFSSSSFFFGFFFSSSSSFpSF#..',
    '..#FSpFSSSGGFFFGGFFFGGSSSFSG#..',
    '..#FFSSFFFGGFFFGGFFFGGFFFFFG#..',
    '..#FSFFFFFFGFFFGGFFFGFFFFFGG#..',
    '.#FSFFFFFFFFFFFGFFFFFFFFFFFGG#.',
    '.#FSFFFFFFFFFFFFFFFFFFFFFFFGG#.',
    '#FSFFFFF##FFFFFFFFFFF##FFFFFGG#',
    '#FSFFFFF##FFFFFFFFFFF##FFFFFGG#',
    '#FFFFFFF##FFFFwwwFFFF##FFFFFGG#',
    '#FFFPPPPFFwwww###wwwwFFPPPPFGG#',
    '#FFwwwwwwwwwwww#wwwwwwwwwwwwGG#',
    '.#Fwwwwwwwww#ww#ww#wwwwwwwwGG#.',
    '.#Gwwwwwwwwww##w##wwwwwwwwwGG#.',
    '..##wwwwwwwwwwwwwwwwwwwwwGG##..',
    '....##wwwwwwwwwwwwwwwwwww##....',
    '......####wwwwwwwwwww####......',
    '..........###########..........',
  ]
  function head(b,x,y,happy=false) {
    b.sprite(x,y,face,{F:fur,S:sun,G:ginger,'#':ink,w:white,p:'#f3896a',P:'#f88361'})
    if (happy) {
      for (const d of [7,20]) {
        b.r(x+d,y+10,4,3,fur)
        b.r(x+d+1,y+10,2,1,ink)
        b.r(x+d,y+11,1,2,ink)
        b.r(x+d+3,y+11,1,2,ink)
      }
    }
  }
  function logo(canvas) {head(brush(canvas,31,21),0,0)}
  function cat(canvas,happy) {
    const b = brush(canvas,53,45), {r,oval,line} = b
    // Curved striped tail
    for (const [n,col] of [[7,ink],[5,fur]]) {
      const k = (7-n)/2
      line(17+k,32+k,9+k,34+k,n,col)
      line(9+k,34+k,3+k,30+k,n,col)
      line(3+k,30+k,1+k,23+k,n,col)
      oval(4,23,n===7?3:2,n===7?3:2,col)
    }
    r(2,22,5,3,white); r(3,26,5,2,ginger); r(5,31,5,2,ginger); r(11,35,2,4,ginger)
    // Shoes, legs and knapsack
    oval(24,38,5,5,ink); oval(24,38,4,4,fur)
    r(22,40,7,3,ink); r(22,39,6,3,white)
    oval(38,38,5,5,ink); oval(38,38,4,4,fur)
    r(38,36,5,5,ink); r(38,36,4,4,white)
    oval(29,30,11,10,ink); oval(29,30,10,9,fur); oval(33,31,6,7,white)
    oval(18,27,8,10,ink); oval(18,27,7,9,'#365980')
    r(12,22,12,9,'#578ac0'); r(13,22,9,2,'#98cbdd')
    r(10,28,11,7,ink); r(11,29,9,5,'#4e81aa'); r(11,29,9,1,'#84b5df')
    r(15,30,2,2,'#ffdb86')
    line(24,23,28,35,3,ink); line(25,23,29,35,1,'#6199c5')
    oval(24,30,4,5,ink); oval(24,30,3,4,fur); oval(24,32,3,2,white)
    oval(40,28,4,4,ink); oval(40,28,3,3,white)
    r(24,21,14,4,ink); r(25,22,12,2,'#ed6540')
    head(b,16,2,happy)
  }
  function coin(canvas) {
    const {sprite} = brush(canvas,16,16)
    sprite(0,0,[
      '.....######.....','...##yyyyyy##...','..#ywwwwyyyyg#..','.#ywwggggggyyg#.','.#ywgyyyyyygyg#.',
      '#ywgyyywwyyygog#','#ywgyyywwyyygog#','#yygyyywwyyygog#',
      '#yygyyywwyyygog#','#yygyyywwyyygog#','#yygyyyggyyywog#','.#yygyyyyygwoo#.','.#oyygggggwooo#.',
      '..#ooyyyyyyoo#..','...##oooooo##...','.....######.....'
    ],{'#':'#75421f',g:'#e48b19',y:'#ffd13d',w:'#fff4a0',o:'#f59417'})
  }
  function scene(canvas, small=false) {
    const w=small?216:384, h=small?207:132, ox=w-384, oy=h-132
    const {c,r,oval,line} = brush(canvas,w,h)
    let seed=1215
    const rnd=n=>{seed=seed*16807%2147483647;return Math.floor(seed/2147483647*n)}
    const sky=c.createLinearGradient(0,0,0,h-40)
    sky.addColorStop(0,'#85d7f9');sky.addColorStop(.65,'#b6ecfb');sky.addColorStop(1,'#fffbce')
    r(0,0,w,h,sky)
    function cloud(x,y,s) {
      const a=(dx,dy,ww,hh,col)=>r(x+dx*s,y+dy*s,ww*s,hh*s,col)
      const light='#fffef0'
      a(-6,0,57,1,'#d8f4fa')
      a(0,-2,44,3,'#e5f7fa');a(5,-5,32,4,'#e5f7fa')
      a(12,-6,22,4,'#e5f7fa');a(0,-3,40,2,light);a(3,-5,28,3,light)
      a(7,-7,8,3,light);a(14,-9,15,6,light);a(17,-12,10,4,light)
      a(19,-13,6,1,light);a(29,-7,4,4,light);a(34,-5,3,4,light)
      a(-6,2,11,1,light);a(27,2,9,1,light);a(45,-2,5,1,light)
    }
    if(small){ cloud(145,26,1.6); cloud(174,76,1);cloud(-10,61,1) }
    c.translate(ox,oy)
    cloud(146,21,.95);cloud(304,20,1.45);cloud(212,39,1.6);cloud(370,33,1.1)
    cloud(161,55,1);cloud(263,54,.62);cloud(346,55,.9)
    for(const [x,y] of [[190,34],[183,31],[196,27],[289,24],[294,21]]) {
      r(x-2,y-1,2,1,'#507d8a');r(x,y,1,1,'#507d8a');r(x+1,y-1,2,1,'#507d8a')
    }
    function ridge(nodes,col,jitter,detail) {
      let v=0
      for(let i=1;i<nodes.length;i++){
        const [x1,y1]=nodes[i-1],[x2,y2]=nodes[i]
        for(let x=x1;x<x2;x++){
          if(x%3===0) v=Math.max(-jitter,Math.min(jitter,v+rnd(3)-1))
          const y=Math.round(y1+(y2-y1)*(x-x1)/(x2-x1))+v
          r(x,y,1,106-y,col)
          if(detail&&rnd(6)===1)r(x,y+1,1+rnd(3),1+rnd(3),detail)
        }
      }
    }
    ridge([[0,84],[84,79],[143,70],[158,65],[172,64],[207,43],[212,43],[228,58],[244,52],[274,67],[300,54],[340,66],[384,45]],'#86c7cf',1,'#9fd6d8')
    ridge([[0,89],[132,87],[160,72],[182,75],[216,60],[233,66],[246,65],[290,78],[318,68],[370,60],[384,63]],'#62b6b2',1,'#72c5be')
    ridge([[0,77],[95,76],[152,81],[176,73],[208,78],[224,74],[243,80],[260,76],[301,84],[354,73],[384,76]],'#459996',1,'#53aba1')
    // Sunlit lake
    r(0,83,310,26,'#70d3d9');r(0,83,310,1,'#beeee2');r(0,89,280,8,'#8bdfdd')
    for(let i=0;i<100;i++)r(rnd(265),84+rnd(13),rnd(14)+1,1,['#acf1e3','#60c9d0','#fffad6'][rnd(3)])
    function pine(x,y,s) {
      const a=(dx,dy,ww,hh,col)=>r(x+dx*s,y+dy*s,Math.max(1,ww*s),Math.max(1,hh*s),col)
      a(-1,-22,2,22,'#46776a')
      for (let j=0;j<3;j++){
        for(let l=0;l<7+j;l++){
          const n=1+Math.floor(l*.68)
          a(-n,-24+5*j+l,n*2,1.4,'#28776c')
          a(-n,-24+5*j+l,n,1.4,'#439b75')
        }
      }
    }
    for(let x=265;x<395;x+=5)pine(x,83,.5+rnd(7)/10)
    ridge([[0,100],[190,104],[235,91],[273,79],[300,76],[320,75],[365,79],[384,74]],'#87c957',1,'#b4e46c')
    // Little cottage
    const wood='#744637', roof='#af4931'
    r(299,58,49,24,wood);r(300,59,46,21,'#e4a76c')
    r(301,63,23,17,'#ffdb94');r(325,64,21,16,'#dc9559')
    r(333,36,7,16,wood);r(334,36,5,15,'#b66547');r(332,35,9,3,wood);r(333,35,7,1,'#ffca8a')
    for(let i=0;i<19;i++){
      const n=Math.floor(i*.91)
      r(312-n,42+i,27+n*2,1,wood)
      r(313-n,42+i,24+2*n,1,i%4===0?'#ee7046':roof)
      r(312-n,42+i,n*2+1,1,'#ffdf9a')
      r(312+n,42+i,3,1,'#e95834')
      r(312-n,42+i,2,1,'#ff8453')
      if (i%4===1) for(let j=0;j<4;j++)r(316+n+j*5,42+i,2,1,'#d05a3d')
    }
    line(293,61,311,41,2,wood);line(312,41,330,61,2,wood)
    line(295,61,312,42,1,'#ffe297');line(312,42,329,61,1,'#ffba71')
    r(331,61,26,2,wood);r(330,60,26,1,'#ff8951')
    function win(x,y){
      r(x,y,7,8,wood);r(x+1,y+1,5,6,'#ffea91');r(x+3,y,1,7,wood);r(x,y+3,7,1,wood);r(x-1,y+8,9,1,wood)
    }
    win(309,51);win(334,66);win(302,65)
    r(313,65,9,16,wood);r(314,66,7,14,'#915139');r(315,67,5,5,'#ffce6c')
    r(318,67,1,5,wood);r(319,74,1,1,'#ffdf7c')
    r(310,80,14,2,'#b88454');r(309,82,16,1,'#f8cc85')
    r(337,31,4,2,'#eeffeb');r(339,28,6,2,'#eeffeb');r(344,25,7,2,'#eeffeb')
    function bush(x,y,s,p) {
      const [shade,main,light]=p
      oval(x,y,s,Math.round(s*.83),shade)
      oval(x-1,y-2,s-1,Math.round(s*.73),main)
      oval(x-2,y-Math.round(s*.51),Math.round(s*.68),Math.round(s*.32),light)
      for(let i=0;i<s*1.5;i++)r(x+rnd(s*1.6)-s*.8,y+rnd(s)-s*.65,2+rnd(3),1+rnd(2),[main,shade,light][rnd(3)])
    }
    const forest=['#226654','#36885a','#5cad54'], lime=['#3b9255','#84c34b','#b4db4d']
    for (let i=0;i<9;i++)bush(270+i*4,82+rnd(5),5+rnd(5),i%2?forest:lime)
    for (let i=0;i<6;i++)bush(329+i*5,82+rnd(5),5+rnd(5),i%2?lime:forest)
    r(370,41,7,42,wood);r(371,46,2,36,'#a3673a');line(360,53,370,64,3,wood)
    for(const [x,y,s] of [[379,46,15],[362,40,14],[388,32,17],[369,26,13],[385,14,15]])bush(x,y,s,forest)
    bush(361,37,9,lime);bush(367,22,10,lime);bush(382,16,12,lime)
    // Winding path, daisies, split rail fence
    r(0,101,384,31,'#9bd54c')
    for(let x=0;x<384;x+=2) {
      const y=97+Math.floor(3*Math.sin(x/22))+rnd(3)
      r(x,y,2,106-y,'#bde662')
    }
    for(let i=0;i<720;i++) {
      const x=rnd(384),y=95+rnd(37)
      r(x,y,1+rnd(4),1,['#dbed68','#75be45','#6ebd45','#b8e955'][rnd(4)])
    }
    for(let i=0;i<4;i++){
      const y=83+i*5,x=319-7*i
      r(x-8,y,11+i*4,3,'#ffdf95');r(x-12,y+2,15+i*4,3,'#ffd889')
    }
    for(let x=0;x<384;x++) {
      const y=108-Math.round(6*Math.sin((x-241)/51))
      r(x,y,1,13,'#f1b766');r(x,y+1,1,10,'#ffda88');r(x,y+2,1,6,'#ffe29b')
      if(rnd(5)===0)r(x,y+2+rnd(9),2+rnd(3),1,'#efb668')
    }
    function fence(x,y,count) {
      for(const n of [3,8]) {
        r(x,y+n,count*13,3,'#9d683e');r(x,y+n,count*13,1,'#f8c377')
      }
      for(let i=0;i<=count;i++){
        const a=x+13*i
        r(a,y,4,14,'#845230');r(a,y,3,12,'#e09251');r(a,y,1,11,'#ffd580');r(a,y-1,3,2,'#ffcf84')
      }
    }
    fence(327,84,5);fence(157,90,4)
    for(let x=-5;x<180;x+=10)bush(x,109+rnd(6),5+rnd(10),rnd(2)?forest:lime)
    for(let x=0;x<410;x+=8) {
      const s=4+Math.round((Math.abs(x-218)/160)**2*6)+rnd(4)
      bush(x,134+rnd(5),s,x%3?forest:lime)
    }
    for(let i=0;i<100;i++){
      const x=rnd(384),y=90+rnd(42)
      if(y<99&&x<271 || y>100&&y<122 || (x>279&&x<328&&y<101))continue
      r(x,y,1,3,'#468b46')
      const color=['#fffde4','#ffeb62','#fffde4','#ff9662'][rnd(4)]
      r(x-1,y-1,3,1,color);r(x,y-2,1,3,color);r(x,y-1,1,1,'#f6ac36')
    }
    if(!small){
      // Keep the sky clear for the live amount and button.
      let mist=c.createLinearGradient(0,0,196,0)
      mist.addColorStop(0,'#d6f5fd');mist.addColorStop(.52,'#d6f5fdf5');mist.addColorStop(1,'#d6f5fd00')
      c.save();c.globalAlpha=.9;r(0,0,196,132,mist);c.restore()
    }
  }
  return {logo,cat,scene,coin}
})()
