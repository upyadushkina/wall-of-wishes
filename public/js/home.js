import { copy as c } from './config.js';
import { main, brand } from './common.js';
main.innerHTML = `${brand}
  <section class="poster">
    <img src="/assets/decorations/rainbow.svg" alt="">
    <h1>${c.title}</h1>
    <img src="/assets/decorations/ornament.svg" alt="">
    <img src="/assets/decorations/star.svg" alt="">
    <a class="primary" href="/wish">${c.call} ↗</a>
  </section>
  <nav><a href="/wall">${c.screen}</a><a href="/demo">${c.rehearsal}</a><a href="/admin">${c.admin}</a></nav>`;
