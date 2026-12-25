import {theme,copy as c} from './config.js';
import {mount} from './scene.js';
import {random} from './layout.js';
import {$,main} from './common.js';

const phrases = [
  'Սեր ու լույս','Միասին՝ միշտ','Երազանքներ','Խաղաղություն','Միշտ ժպտանք','Բարի տարի',
  'More long dinners','Joy to everyone!','A little more time','Dance with me','Hugs & kisses','Create together',
  'Тёплых встреч','Обнимаю!','Мира и любви','С Новым годом!','Больше чудес','Пусть сбудется',
  'Երաժշտություն ու ծիծաղ','A garden on every balcony','Пусть все будут дома','Լավ լուրեր բոլորին',
];
const colors = [0,1,2,3,5,7,8,9];
const TAU = Math.PI*2;
function example(id) {
  const rng = random(Math.imul(id,987654319));
  const pick = arr => arr[Math.floor(rng()*arr.length)];
  const ink = () => theme.palette[pick(colors)];
  const strokes = [];
  function curve(n,fn,color = ink(),width = 17) {
    const points = Array.from({length:n+1},(_,j)=>{
      const [x,y] = fn(j/n);
      return [.5+.29*x+(rng()-.5)*.009,.5+.46*y+(rng()-.5)*.018];
    });
    strokes.push({tool:'pen',color,width,points});
  }
  const circle = (x,y,r,color) => curve(32,t=>[x+r*Math.cos(TAU*t),y+r*Math.sin(TAU*t)],color);
  const motif = Math.floor(rng()*7);
  if (id%3 !== 0) {
    if (motif === 0) {
      for (let i=0;i<4;i++) curve(48,t=>[(1.35-i*.22)*Math.cos(t*Math.PI),.68-(1.35-i*.22)*Math.sin(t*Math.PI)],ink(),30);
    } else if (motif === 1) {
      curve(65,t=>[Math.sin(TAU*t)**3,-.05*(13*Math.cos(TAU*t)-5*Math.cos(2*TAU*t)-2*Math.cos(3*TAU*t)-Math.cos(4*TAU*t))]);
    } else if (motif === 2) {
      const ray = ink();
      circle(0,0,.58,ray);
      for (let i=0;i<15;i++) curve(2,t=>[(.73+t*.31)*Math.cos(i*TAU/15),(.73+t*.31)*Math.sin(i*TAU/15)],ray,14);
      for (const x of [-.2,.2]) curve(2,t=>[x,-.17+t*.12],theme.palette[0]);
      curve(14,t=>[t*.6-.3,.13+.18*Math.sin(t*Math.PI)],theme.palette[0]);
    } else if (motif === 3) {
      const petals = 4+Math.floor(rng()*5);
      curve(115,t=>{
        const r = .63+.31*Math.cos(t*TAU*petals);
        return [r*Math.cos(TAU*t),r*Math.sin(TAU*t)];
      });
      circle(0,0,.21,ink());
    } else if (motif === 4) {
      for (let j=0;j<3;j++) curve(70,t=>[t*2.8-1.4,.28*Math.sin(TAU*t*2.5)+j*.48-.52]);
    } else if (motif === 5) {
      curve(10,t=>{const r = Math.round(t*10)%2 ? .42 : 1;
        return [r*Math.sin(t*TAU),-r*Math.cos(t*TAU)];});
    } else {
      for (const x of [-.66,.66]) curve(26,t=>[x+.65*Math.cos(t*TAU),.39*Math.sin(t*TAU)]);
      for (const x of [-.66,.66]) circle(x,0,.19,ink());
      curve(16,t=>[t-0.5,.54+.24*Math.sin(Math.PI*t)]);
    }
  }
  return {id,seed:Math.floor(rng()*2**32),scale:.89+rng()*.15,rotation:(rng()-.5)*.24,
    text_content:id%3 === 1 ? '' : pick(phrases), text_color:ink(),drawing_json:strokes};
}
main.innerHTML = `<details open><summary>${c.demo}</summary>
  <div class="controls">
    ${[10,50,100,300,500,1000].map(n=>`<button data-size="${n}">${n}</button>`).join('')}
    <button data-add="1">${c.incoming}</button><button data-add="12">${c.burst}</button>
    <button id="full">${c.full}</button><output></output><small>${c.loading}</small>
  </div></details>`;
const view = await mount(), records = new Map();
function add(count,reset = false) {
  if (reset) records.clear();
  const ids = [];
  for (let i=0;i<count;i++) {
    const id = records.size+1;
    records.set(id,example(id));
    ids.push(id);
  }
  view.update(records,reset ? [] : ids);
  $('output').textContent = `${c.count}: ${records.size}`;
}
$('.controls').onclick = e => {
  if (e.target.dataset.add) add(Number(e.target.dataset.add));
  if (e.target.dataset.size) add(Number(e.target.dataset.size),true);
};
$('#full').onclick = () => {
  $('details').open = false;
  view.fullscreen();
};
window.addEventListener('keydown',event=>{
  if (event.key.toLowerCase() === 'h') $('details').hidden = !$('details').hidden;
});
add(50,true);
if ('serviceWorker' in navigator) {
  try {
    await navigator.serviceWorker.register('/sw-demo.js',{scope:'/demo'});
    await navigator.serviceWorker.ready;
    $('small').textContent = c.offline;
  } catch { $('small').textContent = c.error; }
} else $('small').textContent = '';
