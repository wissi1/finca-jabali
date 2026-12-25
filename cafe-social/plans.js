// The plans for the mobile café, drawn as they were on paper: from the side the guests sit on, in metres, z to the right (the
// bicycle is on the left) and v up. The trailer itself is left out: the page lays a drawing over the real one.
//
// sketch(name, words) returns { svg, z0, z1, v0, v1 }: the drawing's code and the piece of the side view it covers, 150 units to the
// metre. Set --p on the svg, 0 to 1, and it draws itself line by line. words translates its labels.

const S = 150, r1 = n => Math.round(n * 10) / 10;

function view([z0, z1, v0, v1], draw, words) {
  const X = z => r1((z - z0) * S), Y = v => r1((v1 - v) * S), a = [], t = [], W = r1((z1 - z0) * S), H = r1((v1 - v0) * S);
  const add = (tag, c) => a.push([tag, c]), path = (d, c) => add(`path d="${d}"`, c), say = (at, s) => t.push(`<text ${at}>${words[s] ?? s}</text>`);
  const d = {
    z0, z1, v0, v1,
    rect: (p, q, u, w, c = 'o', r = 0) => add(`rect x="${X(Math.min(p, q))}" y="${Y(Math.max(u, w))}" width="${r1(Math.abs(q - p) * S)}" height="${r1(Math.abs(w - u) * S)}" rx="${r}"`, c),
    line: (P, c = 'o') => path('M' + P.map(p => X(p[0]) + ' ' + Y(p[1])).join('L'), c),
    poly: (P, c) => path('M' + P.map(p => X(p[0]) + ' ' + Y(p[1])).join('L') + 'Z', c),
    circ: (z, v, r, c = 'o') => add(`circle cx="${X(z)}" cy="${Y(v)}" r="${r1(r * S)}"`, c),
    text: (z, v, s, an = 'middle') => say(`x="${X(z)}" y="${Y(v) + 5}" text-anchor="${an}"`, s),
    lead: (z, v, tz, tv, s, an = 'start') => { path(`M${X(z)} ${Y(v)}L${X(tz)} ${Y(tv)}`, 'd'); add(`circle cx="${X(z)}" cy="${Y(v)}" r="2.2"`, 'dot'); say(`x="${X(tz) + (an === 'start' ? 4 : an === 'end' ? -4 : 0)}" y="${Y(tv) + (an === 'middle' ? (tv > v ? -4 : 14) : 5)}" text-anchor="${an}"`, s); },
    dimH: (p, q, v, s) => { path(`M${X(p)} ${Y(v)}H${X(q)}M${X(p)} ${Y(v) - 5}v10M${X(q)} ${Y(v) - 5}v10`, 'd'); say(`x="${(X(p) + X(q)) / 2}" y="${Y(v) - 6}" text-anchor="middle"`, s); },
    dimV: (u, w, z, s) => { path(`M${X(z)} ${Y(u)}V${Y(w)}M${X(z) - 5} ${Y(u)}h10M${X(z) - 5} ${Y(w)}h10`, 'd'); say(`transform="translate(${X(z) - 6} ${(Y(u) + Y(w)) / 2}) rotate(-90)" text-anchor="middle"`, s); },
  };
  draw(d);
  let g = ''; for (let i = Math.ceil(z0 * 10 - 1e-6); i <= z1 * 10 + 1e-6; i++) g += `M${X(i / 10)} 0V${H}`; for (let i = Math.ceil(v0 * 10 - 1e-6); i <= v1 * 10 + 1e-6; i++) g += `M0 ${Y(i / 10)}H${W}`;
  const n = a.length, svg = `<svg class="sketch" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><path d="${g}" class="squares"/>${a.map(([tag, c], i) => `<${tag} class="${c}" pathLength="1" style="--i:${(i / n).toFixed(3)}"/>`).join('')}<g class="words">${t.join('')}</g></svg>`;
  return { svg, z0, z1, v0, v1, unit: S };
}

// ── the first ideas
const first = (() => {
  const feet=d=>{for(const z of[-.42,.42]){d.line([[z,.147],[z,0]],'o');d.line([[z-.04,0],[z+.04,0]],'t')}};
  const stoolS=(d,z,h)=>d.poly([[z-.12,h],[z+.12,h],[z+.145,0],[z+.1,0],[z+.09,h*.5],[z-.09,h*.5],[z-.1,0],[z-.145,0]],'f seat');
  const gasS=(d,z=-.3,y=.165)=>{d.rect(z-.115,z+.115,y,y+.38,'f gas',9);d.rect(z-.07,z+.07,y+.38,y+.47,'f gas',2)},gasT=(d,z=-.3,x=.145)=>{d.circ(z,x,.115,'f gas');d.circ(z,x,.03)};
  const tankS=(d,z,y)=>{d.rect(z-.12,z+.12,y,y+.33,'f water',5);d.rect(z-.07,z+.07,y+.33,y+.36,'f water',2)},tankT=(d,z,x)=>{d.rect(z-.12,z+.12,x-.14,x+.14,'f water',5);d.circ(z+.06,x+.08,.025)};
  const cookS=(d,z,y,w=.43,pot=1)=>{d.rect(z-w/2,z+w/2,y,y+.075,'f gas s');if(pot){d.poly([[z-w*.38,y+.1],[z-w*.14,y+.1],[z-w*.2,y+.24],[z-w*.32,y+.24]],'f box');d.poly([[z+w*.14,y+.1],[z+w*.38,y+.1],[z+w*.32,y+.24],[z+w*.2,y+.24]],'f box')}};
  const cupsS=(d,z,y,n=4)=>{for(let i=0;i<n;i++)d.poly([[z+i*.08,y+.07],[z+i*.08+.06,y+.07],[z+i*.08+.052,y],[z+i*.08+.008,y]],'f cup s')},cupT=(d,z,x)=>d.circ(z,x,.036,'f cup s');
  const chessS=(d,z,y)=>{d.rect(z-.18,z+.18,y,y+.016,'f game s');for(let i=0;i<4;i++)for(const s of[-1,1])d.line([[z+s*(.06+i*.034),y+.016],[z+s*(.06+i*.034),y+.055]],'o')};
  const boxS=(d,z,y)=>{d.rect(z-.18,z+.18,y,y+.2,'f elec',4);for(const s of[-1,1])d.circ(z+s*.09,y+.1,.06)},boxT=(d,z,x,turn)=>turn?d.rect(z-.075,z+.075,x-.18,x+.18,'f elec',3):d.rect(z-.18,z+.18,x-.075,x+.075,'f elec',3);
  const lamp=(d,a,b,sag=.1)=>{const f=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t)],n=Math.max(3,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.24));d.line(Array.from({length:17},(_,i)=>f(i/16)));for(let i=1;i<n;i++){const[p,q]=f(i/n);d.circ(p,sag?q-.045:q,.032,'f elec s')}};
  const flag=(d,a,b,sag=.08)=>{const f=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t)],n=Math.round((b[0]-a[0])/.17);d.line(Array.from({length:17},(_,i)=>f(i/16)));for(let i=0;i<n;i++){const[p,q]=f((i+.5)/n);d.poly([[p-.065,q],[p+.065,q],[p+.065,q-.12],[p+.033,q-.1],[p,q-.12],[p-.033,q-.1],[p-.065,q-.12]],'f '+['seat','cup','elec','game'][i%4])}};
  const pole=(d,z,h,y=0)=>d.line([[z,y],[z,h]],'o');
  const bust=(d,z,y0,top)=>{d.circ(z,top-.1,.095,'p');const h=top-.22;d.line([[z-.17,y0],[z-.19,h-.12],[z-.12,h-.02],[z,h],[z+.12,h-.02],[z+.19,h-.12],[z+.17,y0]],'p')};
  const chairS=(d,z,s)=>{d.rect(z-.2,z+.2,.43,.45,'f seat');d.line([[z-s*.17,0],[z+s*.25,.84]]);d.line([[z+s*.21,0],[z-s*.15,.43]]);d.rect(z+s*.18,z+s*.22,.62,.84,'f seat')};
  const sit=(d,z,h,s=1)=>{const b=h+.02;d.circ(z,b+.72,.095,'p');d.line([[z,b+.62],[z-s*.03,b]],'p');d.line([[z-s*.03,b],[z+s*.36,b+(h<.4?.12:.02)],[z+s*.34,.03],[z+s*.42,.03]],'p');d.line([[z,b+.5],[z+s*.14,b+.3],[z+s*.32,b+.33]],'p')};
  const legs=(d,p,q,h)=>{d.rect(p,q,h-.02,h,'f wood');for(const z of[q-.05])d.line([[z,h-.02],[z,0]],'t')};
  return {
    crates: d => {feet(d);gasS(d,-.31);tankS(d,-.29,.36);d.rect(-.13,.47,.165,.385,'f gas');d.rect(-.15,.49,.385,.403,'f wood');cookS(d,.17,.403,.3);
  d.rect(1.15,1.47,0,.4,'f cup');d.rect(2.03,2.35,0,.4,'f elec');d.rect(1.15,2.35,.4,.42,'f wood');for(const z of[1.35,1.75,2.15])stoolS(d,z,.28);cupsS(d,1.25,.42,3);chessS(d,1.75,.42);bust(d,1.48,.42,1.13);bust(d,2.12,.42,1.13);sit(d,.8,.28,-1);stoolS(d,.8,.28);
  pole(d,1.05,1.92);pole(d,2.55,1.92);lamp(d,[1.05,1.9],[2.55,1.9]);flag(d,[1.05,1.68],[2.55,1.68]);
  d.lead(-.35,.25,-.62,.25,'gas','end');d.lead(-.3,.66,-.4,1.12,'water, lifted','middle');d.lead(.12,.56,.2,.94,'cooker','middle');d.text(.8,1.2,'cook');d.lead(1.22,.2,1.32,-.16,'crate with cups');d.lead(2.2,.2,2.3,-.16,'crate with music');d.lead(1.85,.45,2.6,.62,'chess');d.lead(1.6,1.75,1.75,2.08,'lights and paper flags');d.dimV(0,.42,2.85,'42 cm')},
    frame: d => {feet(d);gasS(d,-.31);tankS(d,-.28,.165);for(const z of[-.44,.44])d.line([[z,.337],[z,2.1]],'t');for(const y of[.72,1.06,2.1])d.line([[-.44,y],[.44,y]],'t');d.rect(-.44,.44,.72,.735,'f wood');d.rect(-.14,.44,.4,.415,'f wood');boxS(d,.24,.415);cupsS(d,-.36,.735,3);d.rect(-.45,.45,1.045,1.063,'f wood');d.rect(-.16,.4,.8,.812,'f box s');cookS(d,.12,.812);d.poly([[-.62,1.98],[.62,1.98],[.62,2.26],[-.62,2.26]],'f water');for(const z of[-.31,0,.31])d.line([[z,1.98],[z,2.26]],'d');
  legs(d,1.15,1.75,.72);d.line([[1.2,.7],[1.2,0]],'t');chessS(d,1.45,.72);chairS(d,2.05,1);chairS(d,.85,-1);sit(d,2.05,.44,-1);pole(d,2.75,2.1);lamp(d,[.44,2.08],[2.75,2.08],.14);flag(d,[.62,1.72],[2.75,1.72],.06);bust(d,.12,1.063,1.7);
  d.lead(-.33,.3,-.5,-.14,'water, gas behind','middle');d.text(.12,1.8,'cook');d.lead(-.04,.9,-.6,1.25,'cooker, far side','middle');d.lead(.42,1.05,.62,1.15,'bar');d.lead(.2,.6,.0,-.2,'music','middle');d.lead(-.33,.78,-.6,.95,'cups','end');d.lead(1.45,.76,1.45,1.05,'chess','middle');d.text(0,2.12,'cloth roof');d.dimV(0,2.26,3.0,'226 cm')},
  };
})();

// ── the two that were worked out with things one can buy
const second = (() => {
  const feet=d=>{for(const z of[-.42,.42]){d.line([[z,.147],[z,0]],'o');d.line([[z-.04,0],[z+.04,0]],'t')}};
  const gasS=(d,z=-.31,y=.165,h=.19)=>{d.rect(z-.1,z+.1,y,y+h*.78,'f gas',12);d.rect(z-.06,z+.06,y+h*.78,y+h,'f gas',2)},gasT=(d,z=-.31,x=.15)=>{d.circ(z,x,.1,'f gas');d.circ(z,x,.03)};
  const tankS=(d,z,y,w=.23)=>{d.rect(z-w/2,z+w/2,y,y+.33,'f water',5);d.rect(z-.07,z+.07,y+.33,y+.36,'f water',2)},tankT=(d,z,x)=>{d.rect(z-.115,z+.115,x-.14,x+.14,'f water',5);d.circ(z+.06,x+.08,.025)};
  const pots=(d,z,y)=>{d.poly([[z-.18,y+.12],[z-.07,y+.12],[z-.095,y+.27],[z-.155,y+.27]],'f box');d.poly([[z+.07,y+.12],[z+.18,y+.12],[z+.155,y+.27],[z+.095,y+.27]],'f box')};
  const cookS=(d,z,y)=>{pots(d,z,y);d.rect(z-.245,z+.245,y,y+.1,'f gas s');d.rect(z-.245,z+.245,y+.1,y+.35,'h')},cookT=(d,z,x)=>{d.rect(z-.245,z+.245,x-.16,x+.16,'f gas s');for(const s of[-1,1])d.circ(z+s*.12,x,.09,'f box');d.line([[z-.245,x-.18],[z+.245,x-.18]],'t')};
  const stoolS=(d,z)=>{d.rect(z-.16,z+.16,.43,.45,'f seat s',3);for(const s of[-1,1])for(const k of[.15,.09])d.line([[z+s*k,.43],[z+s*k*1.3,0]])},stoolT=(d,z,x)=>{for(const a of[1,-1])for(const b of[1,-1])d.line([[z,x],[z+a*.142,x+b*.142]]);d.circ(z,x,.16,'f seat s')};
  const chairS=(d,z,s)=>{d.rect(z-.19,z+.17,.43,.45,'f seat s');d.line([[z-s*.2,0],[z+s*.13,.5],[z+s*.225,.78]]);d.line([[z+s*.2,0],[z-s*.15,.43]]);d.poly([[z+s*.175,.62],[z+s*.2,.62],[z+s*.24,.78],[z+s*.215,.78]],'f seat s')},chairB=(d,z)=>{for(const s of[-1,1]){d.line([[z+s*.19,0],[z+s*.19,.64]]);d.line([[z+s*.165,0],[z+s*.165,.43]])}d.rect(z-.185,z+.185,.43,.455,'f seat s',2);d.rect(z-.205,z+.205,.62,.78,'f seat s',4);d.rect(z-.05,z+.05,.735,.76,'o',3)},chairT=(d,z,x)=>{const s=Math.sign(x);d.rect(z-.185,z+.185,x-.17,x+.17,'f seat',4);d.rect(z-.205,z+.205,x+s*.19,x+s*.225,'f seat s',3)};
  const cupsS=(d,z,y,n=3)=>{for(let i=0;i<n;i++)d.poly([[z+i*.085,y+.075],[z+i*.085+.07,y+.075],[z+i*.085+.06,y],[z+i*.085+.01,y]],'f cup s')},cupT=(d,z,x)=>d.circ(z,x,.036,'f cup s');
  const chessS=(d,z,y)=>{d.rect(z-.18,z+.18,y,y+.016,'f game s');for(let i=0;i<4;i++)for(const s of[-1,1])d.line([[z+s*(.06+i*.034),y+.016],[z+s*(.06+i*.034),y+.055]],'o')};
  const lamp=(d,a,b,sag=.1)=>{const f=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t)],n=Math.max(3,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.24));d.line(Array.from({length:17},(_,i)=>f(i/16)));for(let i=1;i<n;i++){const[p,q]=f(i/n);d.circ(p,sag?q-.045:q,.032,'f elec s')}};
  const flag=(d,a,b,sag=.08)=>{const f=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t)],n=Math.round((b[0]-a[0])/.17);d.line(Array.from({length:17},(_,i)=>f(i/16)));for(let i=0;i<n;i++){const[p,q]=f((i+.5)/n);d.poly([[p-.065,q],[p+.065,q],[p+.065,q-.12],[p+.033,q-.1],[p,q-.12],[p-.033,q-.1],[p-.065,q-.12]],'f '+['seat','cup','elec','game'][i%4])}};
  const pole=(d,z,h,y=0)=>d.line([[z,y],[z,h]],'o');
  const bust=(d,z,y0,top)=>{d.circ(z,top-.1,.095,'p');const h=top-.22;d.line([[z-.17,y0],[z-.19,h-.12],[z-.12,h-.02],[z,h],[z+.12,h-.02],[z+.19,h-.12],[z+.17,y0]],'p')};
  const leg=(d,p,q,h)=>{d.rect(p,q,h-.012,h,'f wood');d.line([[q-.06,h-.012],[q-.06,0]],'t')};
  const T=.78, chestBody=d=>{d.rect(-.18,.44,.348,.768,'f wood');d.rect(-.44,.44,.768,T,'f wood s');d.rect(-.44,-.405,.348,.768,'f wood')};
  const lidFrame=d=>{for(const z of[-.42,.4])d.rect(z,z+.035,.347,.672,'f wood s');d.rect(-.44,.44,.672,.708,'f wood')};
  const H=.72;
  return {
    chest: d => {feet(d);gasS(d);tankS(d,-.3,.36);chestBody(d);d.line([[-.18,.558],[.44,.558]],'d');d.rect(-.16,.42,.38,.74,'f game');d.text(.13,.63,'games');d.text(.13,.5,'side');bust(d,.05,T,1.7);cookS(d,.05,T);leg(d,.44,.99,.745);leg(d,.99,1.54,.745);
   chairB(d,.72);bust(d,1.27,.745,1.3);chairB(d,1.27);cupsS(d,.94,.745,2);pole(d,.43,2.12,T);pole(d,1.68,1.92);for(let i=0;i<5;i++)d.poly([[.4+i*.264,2.13-i*.042],[.4+(i+1)*.264,2.13-(i+1)*.042],[.4+(i+1)*.264,2.01-(i+1)*.042],[.4+i*.264,2.01-i*.042]],i%2?'f box':'f seat');lamp(d,[.44,1.98],[1.68,1.76],.05);
   d.text(.05,1.8,'cook');d.lead(-.19,1.05,-.3,1.4,'cooker, lid up','end');d.lead(-.38,.6,-.6,.84,'water','end');d.lead(-.34,.24,-.55,-.13,'gas 904','middle');d.lead(.97,.8,.9,1.05,'cups','middle');d.lead(1.45,1.92,1.85,2.1,'awning, lights');d.dimH(.44,1.54,-.18,'table 110 cm');d.dimV(0,.745,1.95,'74 cm');d.dimV(0,T,2.25,'78 cm')},
    table: d => {feet(d);gasS(d);tankS(d,-.3,.165);lidFrame(d);d.rect(-.44,.44,.708,H,'f wood s');bust(d,.05,H,1.7);cookS(d,.05,H);d.rect(.345,.36,H,H+.38,'f cup s');for(let i=0;i<3;i++)leg(d,.44+i*.88,1.32+i*.88,H);for(let i=0;i<4;i++)stoolS(d,.77+i*.66);chessS(d,.88,H);cupsS(d,1.95,H,3);for(const z of[1.43,2.75])bust(d,z,H,1.3);
   pole(d,.42,2.04,H);pole(d,3.2,2.04);lamp(d,[.42,2.02],[3.2,2.02],.08);flag(d,[.42,1.82],[3.2,1.82]);
   d.text(.05,1.8,'cook');d.lead(-.19,.78,-.55,1.05,'cooker','end');d.lead(-.38,.45,-.62,.86,'water','end');d.lead(-.33,.24,-.55,-.13,'gas 904, behind','middle');d.lead(.355,1.02,.62,1.32,'menu board','middle');d.lead(.95,.76,1.0,1.02,'chess','middle');d.lead(2.1,.78,2.15,1.02,'cups','middle');d.lead(2.4,1.93,2.5,2.17,'lights and paper flags');d.dimH(.44,1.32,-.18,'leaf 1');d.dimH(1.32,2.2,-.18,'leaf 2');d.dimH(2.2,3.08,-.18,'leaf 3');d.dimV(0,H,3.42,'72 cm')},
  };
})();

const PLANS = { crates: [[-1.1, 3.0, -0.28, 2.35], first.crates], frame: [[-1.1, 3.2, -0.28, 2.45], first.frame], chest: [[-1.1, 3.0, -0.28, 2.35], second.chest], table: [[-1.1, 3.5, -0.28, 2.35], second.table] };
export const sketch = (name, words = {}) => view(...PLANS[name], words);
