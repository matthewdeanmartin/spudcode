'use strict';
const {specification} = require('./write-dating');
const grader = require('./check-dating');

// Public fixtures are independent of the hidden transcripts and oracle.
const task = require('./python-contract').pythonTask({
  filename:'game.py',
  specification,
  examples:[
    {input:'1 0 0 0 0\n1 0\n2 0\n3 0\n',expected:'0.693\n1.099\n1.386\nBEST 1.386'},
    {input:'0 1 0 0 0\n\n0 1\n',expected:'INVALID\n0.693'},
    {input:'0 0 0 0 1\n1 1\n',expected:'0.480'},
    {input:'-1 0 0 0 0\n9 1\n3 0\n1 0\n2 0\n',expected:'INVALID\n-1.386\n-0.693\n-1.099\nBEST -0.693'},
    {input:'0 0 1 1 0\nx y\n1 1\n',expected:'INVALID\n0.961'},
  ],
});

async function grade(source,execute) {
  const runs = await execute({source,filename:task.filename,inputs:grader.inputs()});
  const {checks,summary} = grader.gradeTranscripts(source,runs);
  return {score:checks.filter(c=>c.passed).length,summary,checks};
}
module.exports = {task,grade};
