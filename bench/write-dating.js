'use strict';

const specification = `Build a playable terminal dating game: guess which mix of flowers and candy your date likes.
First stdin line gives five hidden float weights a b c d e (space separated). Then read guesses, one line per turn: two nonnegative integers F C with F+C <= 8. Print INVALID for a bad line and do not count it. For each valid guess print its score to 3 decimal places: x=ln(1+F), y=ln(1+C), score=a*x+b*y+c*x*x+d*y*y+e*x*y. After 3 valid guesses print BEST followed by the highest score to 3 decimals and stop. Stop quietly on early EOF. No prompts or extra output. Keep the code short.`;

module.exports = {
  specification,
  id: 'write-second-date',
  lang: 'python',
  prompt: `Write game.py from scratch in Python 3 (standard library only). Use write_file to create the file. ${specification}`,
  verify: context => require('./check-dating')(context),
};
