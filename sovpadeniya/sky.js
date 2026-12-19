/* A little landscape painted again only on resize or when changing mode. */
(() => {
  const canvas = document.getElementById('landscape');
  const ctx = canvas.getContext('2d');
  const palettes = {
    owls: {
      sky:['#131332','#252358','#443f89','#8868b6','#eca197'],
      ridges:['#605098','#493f82','#322e65','#201f49','#12142f'],
      cloud:'#b6a4ff',light:'#ffdb94', star:'#fff2d6'
    },
    larks: {
      sky:['#273258','#485789','#9c7398','#fa9b7c','#ffda86'],
      ridges:['#9f668a','#72537a','#414470','#243551','#13243b'],
      cloud:'#ffc9a3',light:'#ffde88',star:'#fff3df'
    },
    blitz: {
      sky:['#200f3a','#40205d','#7a377f','#db6292','#ff9965'],
      ridges:['#a3457c','#693165','#442253','#2c1a44','#190f2b'],
      cloud:'#ffabd8',light:'#ffaabf', star:'#ffe1eb'
    }
  };
  function render() {
    const {width:w, height:h} = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.scale(dpr,dpr);
    const mode = document.body.dataset.mode;
    const c = palettes[mode];
    let seed = 329;
    const rnd = () => (seed = Math.imul(48271,seed) >>> 0) / 4294967296;
    const compact = w < 700;
    const unit = Math.min(w/1100,h/740,1.35);
    const dot = (x,y,r) => {ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()};
    function glimmer(x,y,r,fill) {
      ctx.save();ctx.translate(x,y);ctx.scale(r,r);
      ctx.beginPath();ctx.moveTo(0,-1.35);
      ctx.bezierCurveTo(.12,-.33,.16,-.19,1,0);
      ctx.bezierCurveTo(.16,.19,.12,.33,0,1.35);
      ctx.bezierCurveTo(-.12,.33,-.16,.19,-1,0);
      ctx.bezierCurveTo(-.16,-.19,-.12,-.33,0,-1.35);
      ctx.fillStyle=fill;ctx.fill();ctx.restore();
    }
    function glow(x,y,r,hex,alpha) {
      const g = ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,hex);g.addColorStop(1,hex+'00');
      ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
    }
    const sky=ctx.createLinearGradient(0,0,0,h);
    c.sky.forEach((v,i)=>sky.addColorStop([0,.31,.62,.83,.97][i],v));
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    glow(w/2,h*.64,w*.54,c.ridges[0],.46);
    const starCount = Math.min(780,w*h/3250);
    for(let i=0;i<starCount;i++) {
      const x=rnd()*w,y=rnd()*h*.82,r=.45+1.25*rnd()**3;
      ctx.globalAlpha=.22+rnd()*.65;
      ctx.fillStyle=i%4?c.star:c.light;
      dot(x,y,r);
    }
    for (const [x,y,r] of [[.06,.3,5],[.23,.16,7],[.17,.43,4],[.04,.63,8],[.13,.7,5],[.075,.51,3],[.75,.13,4],[.87,.31,8],[.95,.38,4],[.912,.58,6],[.817,.68,5],[.948,.72,3],[.65,.83,4],[.29,.74,4],[.8,.24,3],[.51,.06,3]]) {
      ctx.globalAlpha=.95;glimmer(x*w,y*h,r*Math.max(.7,unit),r>5?c.light:c.star);
    }
    ctx.globalAlpha=1;
    // A streak of starlight
    const sx=w*.87,sy=h*.225;
    const trail=ctx.createLinearGradient(sx,sy,sx+110*unit,sy-54*unit);
    trail.addColorStop(0,'#fff9e2bb');trail.addColorStop(1,'#fff9e200');
    ctx.fillStyle=trail;ctx.beginPath();ctx.moveTo(sx,sy-1.6);ctx.lineTo(sx+110*unit,sy-54*unit);ctx.lineTo(sx,sy+1);ctx.fill();
    glimmer(sx,sy,4.7*unit,'#fff3d2');
    // Moon or sun, kept outside the card
    if(!compact && w>850) {
      const x=Math.min(w*.135, (w-755)*.32+30),y=.263*h,r=38*unit;
      glow(x,y,3.8*r,c.light,.11);
      glow(x,y,1.7*r,c.light,.12);
      ctx.save();ctx.translate(x,y);ctx.scale(r/40,r/40);
      ctx.fillStyle=mode==='larks'?'#ffde81':mode==='owls'?'#ffe39a':'#ffc5af';
      if(mode==='larks') {
        dot(0,0,36);ctx.lineCap='round';ctx.lineWidth=4;ctx.strokeStyle=ctx.fillStyle;
        for(let i=0;i<12;i++){
          ctx.beginPath();ctx.moveTo(44,0);ctx.lineTo(51,0);ctx.stroke();ctx.rotate(Math.PI/6);
        }
      } else {
        const moon=new Path2D('M11 -39C-11 -22 -7 18 36 18C21 50 -30 46 -39 10C-46 -17 -23 -46 11 -39Z');
        ctx.fill(moon);ctx.clip(moon);
        ctx.fillStyle='#ffae4d';ctx.globalAlpha=.48;
        dot(-26,5,4.6);dot(-8,26,5.6);dot(2,20,2.4);dot(-22,-17,2.5);
      }
      ctx.restore();
      glimmer(x+.70*r,y-.5*r,.17*r,c.light);
    }
    // Long bands of cloud, with scalloped tops
    function cloud(x,y,size,opacity) {
      ctx.save();ctx.translate(x,y);ctx.scale(size,size);
      ctx.globalAlpha=opacity;ctx.fillStyle=c.cloud;
      ctx.fill(new Path2D('M-144 2Q-134-3 -97-5 Q-89-16-69-14 Q-45-49-14-26Q9-26 20-10Q51-16 65-5L119-2Q132 1 124 1Q53 6 -144 2 M77 10Q122 6 155 10Q124 14 77 10M-112 13Q-68 9 -20 12Q-34 16 -112 13'));
      ctx.restore();
    }
    for(const [x,y,s,o] of [[.013,.42,1.05,.10],[.095,.473,.68,.09],[.968,.49,1.12,.10],[.88,.528,.53,.10],[.077,.64,1.55,.18],[.218,.678,1.2,.12],[.955,.655,1.5,.17],[.8,.684,.62,.14],[.48,.78,1.6,.15]]) {
      cloud(x*w,y*h,Math.max(unit,.52)*s,o);
    }
    // Layers of pine-covered hills
    function pine(x,y,height,width) {
      if(height<2)return;
      ctx.save();ctx.translate(x,y);ctx.scale(width/60,height/120);
      ctx.beginPath();ctx.moveTo(-2,2);ctx.lineTo(-2,-24);
      for(let side of [-1,1]) {
        ctx.moveTo(0,-120);
        for(let j=1;j<=9;j++){
          const ty=-116+j*10,tx=side*(4+j*2.85)*(.8+rnd()*.36);
          ctx.lineTo(tx*.56,ty-6);ctx.lineTo(tx,ty);ctx.lineTo(tx*.7,ty-.7);
          ctx.lineTo(tx*.8,ty+1);ctx.lineTo(tx*.42,ty-.5);
        }
        ctx.lineTo(side*2,-25);ctx.lineTo(side*3,2);ctx.lineTo(0,2);ctx.closePath();
      }
      ctx.fill();ctx.restore();
    }
    const band = compact?.72:1;
    const profiles=[
      [.61,.68,.63,.735,.675,.72,.68,.74,.735,.71,.67,.68,.6],
      [.69,.65,.76,.71,.76,.78,.76,.79,.78,.76,.73,.695,.72],
      [.71,.765,.8,.83,.85,.85,.83,.86,.81,.82,.795,.76,.69],
      [.80,.83,.87,.91,.92,.946,.943,.945,.92,.899,.866,.823,.805],
      [.868,.91,.951,.975,1.02,1.03,1.04,1.04,1.02,.985,.94,.892,.873]
    ];
    for(let j=0;j<profiles.length;j++){
      const values=profiles[j];
      function line(u) {
        const i=Math.min(11,Math.floor(u*12)),t=u*12-i;
        const v=values[i]+(values[i+1]-values[i])*(j<2?t:t*t*(3-2*t));
        return h*(1-(1-v)*band)+Math.sin(u*48+j)*4+Math.sin(u*109+j)*1.5;
      }
      ctx.fillStyle=c.ridges[j];
      ctx.beginPath();ctx.moveTo(0,h);
      for(let x=0;x<w;x+=3)ctx.lineTo(x,line(x/w)+rnd()*2);
      ctx.lineTo(w,line(1));ctx.lineTo(w,h);ctx.fill();
      if(j<2)continue;
      for(let x=0;x<w;x+=(3+rnd()*3)*(j-1)) {
        const depth=Math.pow(Math.abs(x/w-.5)*2,2);
        const size=[0,0,32,63,119][j]*(.25+.94*depth)*(.4+rnd()*.8)*Math.min(1.3,h/700)*band;
        pine(x,line(x/w)+5,size,size*(.36+rnd()*.4));
      }
    }
    ctx.fillStyle=c.ridges[4];
    for(const [x,y,s] of [[.006,.95,.355],[.044,.94,.25],[.088,.958,.175],[.931,.967,.2],[.98,.97,.365],[.997,.96,.29]]) {
      const f=compact?.62:1;
      pine(x*w,y*h,s*h*f,s*h*.48*f);
    }
    for(let i=0;i<26;i++){
      const x=(i%2?.78:0)*w+rnd()*.22*w,y=(.76+rnd()*.24)*h;
      const r=1+rnd()*1.1;
      glow(x,y,r*5,c.light,.22);ctx.fillStyle=c.light;dot(x,y,r);
    }
    // Subtle paper grain
    const paper=document.createElement('canvas');
    paper.width=paper.height=168;
    const p=paper.getContext('2d'),noise=p.createImageData(168,168);
    for(let i=0;i<noise.data.length;i+=4){
      const k=rnd()>.5?255:0;
      noise.data.set([k,k,k,rnd()*10],i);
    }
    p.putImageData(noise,0,0);ctx.fillStyle=ctx.createPattern(paper,'repeat');ctx.fillRect(0,0,w,h);
  }
  let frame=0;
  function paint() {
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(render);
  }
  window.addEventListener('resize',paint);
  new MutationObserver(paint).observe(document.body,{attributes:true,attributeFilter:['data-mode']});
  paint();
})();
