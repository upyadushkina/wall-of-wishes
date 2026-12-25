import { copy as c } from './config.js';
import { main, brand } from './common.js';
main.innerHTML = `${brand}
  <section class="poster">
    <img src="/assets/decorations/02-rainbow.png" alt="">
    <h1>${c.title}</h1>
    <img src="/assets/decorations/03-rosette.png" alt="">
    <img src="/assets/decorations/06-eight-point-star.png" alt="">
    <a class="primary" href="/wish">${c.call} ↗</a>
  </section>`;
