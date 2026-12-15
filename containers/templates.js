'use strict';
// Fixtures are public. The model owns only the named source file.
module.exports={
  python:{entry:'service.py',source:'def greet(name):\n    return "Hi " + name\n',
    unit:'from flask import Flask\nfrom service import greet\napp=Flask(__name__)\napp.get("/<name>")(greet)\ndef test_route():\n    assert app.test_client().get("/Ada").data == b"Hi Ada"\n'},
  javascript:{entry:'service.mjs',source:'export const greet = name => "Hi " + name\n',
    unit:'import {Hono} from "hono"; import {test} from "node:test"; import assert from "node:assert/strict"; import {greet} from "./service.mjs";\nconst app=new Hono().get("/:name",c=>c.text(greet(c.req.param("name"))));\ntest("route",async()=>assert.equal(await (await app.request("/Ada")).text(),"Hi Ada"));\n'},
  ruby:{entry:'service.rb',source:'def greet(name)\n  "Hi #{name}"\nend\n',
    unit:'require "minitest/autorun"\nrequire "sinatra/base"\nrequire "rack/test"\nrequire_relative "service"\nclass App < Sinatra::Base\n  get("/:name") { greet(params[:name]) }\nend\nclass TestRoute < Minitest::Test\n  include Rack::Test::Methods\n  def app; App; end\n  def test_route\n    get "/Ada"\n    assert_equal "Hi Ada", last_response.body\n  end\nend\n'},
  bash:{entry:'command.sh',source:'greet() { printf "Hi %s\\n" "$1"; }\n',
    unit:'source "$BATS_TEST_DIRNAME/command.sh"\napp() { case "$1" in greet) shift; greet "$@" ;; *) return 2 ;; esac; }\n@test "route" { run app greet Ada; [ "$status" -eq 0 ]; [ "$output" = "Hi Ada" ]; }\n'},
  powershell:{entry:'Greet.ps1',source:'function Get-Greeting { [CmdletBinding()] param([string]$Name) "Hi $Name" }\n',
    unit:'BeforeAll { . "$PSScriptRoot/Greet.ps1" }\nDescribe Greeting { It "accepts a name" { Get-Greeting Ada | Should -Be "Hi Ada" } }\n'},
  sqlite:{entry:'names.sql',source:'SELECT name FROM users ORDER BY name;\n',
    input:"CREATE TABLE users(name TEXT); INSERT INTO users VALUES('Ben'),('Ada');",expected:'["Ada"]\n["Ben"]'},
};
