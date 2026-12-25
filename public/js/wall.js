import {mount} from './scene.js';
import {subscribe} from './common.js';
const view = await mount();
subscribe('wishes',(records,incoming,data,initial)=>{
  if (initial || data.hiddenArt) view.setHiddenArt(data.hiddenArt || []);
  if (initial || data.wishes.length) view.update(records,incoming);
},()=>{}); // The projection stays animated and quiet during a network interruption.
