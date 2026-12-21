'use strict';
// Preserve the original public hash routes. Ordinary anchors stay on the product page.
if(location.hash.startsWith('#/'))location.replace('./demo.html'+location.search+location.hash);
