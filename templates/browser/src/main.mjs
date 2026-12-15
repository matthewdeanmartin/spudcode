import { greet } from './app.mjs';

document.querySelector('form').addEventListener('submit', event => {
  event.preventDefault();
  const name = new FormData(event.currentTarget).get('name');
  document.querySelector('output').textContent = greet(name);
});
