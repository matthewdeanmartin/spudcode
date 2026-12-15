#!/usr/bin/env node
'use strict';
// Explicit legacy live-test command. Never launch a native shell agent.
if(require.main===module && !process.env.NODE_TEST_CONTEXT){
  require('../bench/router').main(['ibm-granite/granite-4.2-8b'])
    .catch(e=>{console.error(e.message);process.exitCode=2});
}
