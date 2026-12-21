'use strict';
// Only the pure standard libraries are opened. No JS bindings or package loader.
const {lua:l,lauxlib:a,lualib:lib,to_luastring:encode,to_jsstring:decode}=require('fengari');
function run(source,input){
  const L=a.luaL_newstate(),arrays=new Set();
  for(const [name,open] of [['_G','base'],['math','math'],['table','table'],['string','string'],['utf8','utf8']]){
    a.luaL_requiref(L,encode(name),lib['luaopen_'+open],1);l.lua_pop(L,1);
  }
  for(const name of ['dofile','loadfile','print']){l.lua_pushnil(L);l.lua_setglobal(L,encode(name))}
  function push(x,depth=0){
    if(depth>48)throw Error('Lua input too deep');
    if(x===null)return l.lua_pushnil(L);
    if(typeof x==='boolean')return l.lua_pushboolean(L,x);
    if(typeof x==='string')return l.lua_pushstring(L,encode(x));
    if(typeof x==='number')return l.lua_pushnumber(L,x);
    l.lua_newtable(L);
    if(Array.isArray(x))arrays.add(l.lua_topointer(L,-1));
    for(const [k,v] of Object.entries(x)){
      push(v,depth+1);
      if(Array.isArray(x))l.lua_rawseti(L,-2,Number(k)+1);
      else l.lua_setfield(L,-2,encode(k));
    }
  }
  let count=0;
  function read(depth=0){
    if(depth>48||++count>50000)throw Error('Lua result is cyclic or too large');
    switch(l.lua_type(L,-1)){
      case l.LUA_TNIL:return null;
      case l.LUA_TBOOLEAN:return l.lua_toboolean(L,-1);
      case l.LUA_TSTRING:return decode(l.lua_tostring(L,-1));
      case l.LUA_TNUMBER:return l.lua_tonumber(L,-1);
      case l.LUA_TTABLE:{
        const index=l.lua_gettop(L),values=[],fields=[];
        l.lua_pushnil(L);
        while(l.lua_next(L,index)){
          if(l.lua_isinteger(L,-2)){
            const k=l.lua_tointeger(L,-2);
            if(k<1||k>50000)throw Error('Expected array indices from 1');
            values[k-1]=read(depth+1);
          }else if(l.lua_type(L,-2)===l.LUA_TSTRING)fields.push([decode(l.lua_tostring(L,-2)),read(depth+1)]);
          else throw Error('Expected string or integer keys');
          l.lua_pop(L,1);
        }
        if(values.length&&fields.length||Object.keys(values).length!==values.length)throw Error('Use a dense array or a string-keyed object');
        return values.length||!fields.length&&arrays.has(l.lua_topointer(L,index))?values:Object.fromEntries(fields);
      }
      default:throw Error('Return a JSON-compatible value.');
    }
  }
  try{
    if(a.luaL_dostring(L,encode(source)))throw Error(l.lua_tojsstring(L,-1));
    l.lua_getglobal(L,encode('main'));
    push(input);
    if(l.lua_pcall(L,1,1,0))throw Error(l.lua_tojsstring(L,-1));
    return read();
  }finally{l.lua_close(L)}
}
module.exports={run};
