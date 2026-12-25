#!/usr/bin/env node
// git-credential-kulcstarto — a git credential helper that takes fine-grained tokens from the Kulcstartó stick.
//
//   git config --global credential.https://github.com.helper "!node <stick>/engine/git-credential-kulcstarto.js"
//   git config --global credential.https://github.com.useHttpPath true      (lets the picker match the repo)
//
// git runs it with get / store / erase and the request on stdin (protocol.js). The person is asked through the
// terminal (prompter.js), never through git's pipes. The token reaches git on stdout and nowhere else.
//
// The vault driver:
//   KULCSTARTO_VAULT_DRIVER=keepassxc   (default) the stick's vault via keepassxc-cli — wired in the H: session.
//   KULCSTARTO_VAULT_DRIVER=fake        tests only, and only with KULCSTARTO_TEST=1: an invented fixture JSON named
//                                       by KULCSTARTO_FAKE_VAULT, answers from KULCSTARTO_TEST_ANSWERS ("1|4821").
'use strict';
const fs = require('fs');
const P = require('./protocol');
const { run } = require('./helper');
const { FakeVault } = require('./vault');
const { ScriptedPrompter, TtyPrompter } = require('./prompter');

function pickVault(env) {
  const driver = env.KULCSTARTO_VAULT_DRIVER || 'keepassxc';
  if (driver === 'fake') {
    if (env.KULCSTARTO_TEST !== '1') throw new Error('the fake vault is for tests only (KULCSTARTO_TEST=1)');
    return new FakeVault(JSON.parse(fs.readFileSync(env.KULCSTARTO_FAKE_VAULT, 'utf8')));
  }
  if (driver === 'keepassxc') throw new Error('the keepassxc-cli driver is not wired yet (H: session, K-4)');
  throw new Error('unknown KULCSTARTO_VAULT_DRIVER: ' + driver);
}

async function main() {
  const op = process.argv[2];
  const env = process.env;
  const input = op === 'get' || op === 'store' || op === 'erase' ? await P.readAll(process.stdin) : '';
  let result;
  try {
    const vault = op === 'get' ? pickVault(env) : null;
    const prompter = env.KULCSTARTO_TEST === '1' && env.KULCSTARTO_TEST_ANSWERS !== undefined
      ? new ScriptedPrompter(env.KULCSTARTO_TEST_ANSWERS.split('|')) : new TtyPrompter();
    result = await run(op, input, { vault, prompter, env, now: new Date() });
  } catch (e) {
    // Fail closed: say why on stderr, answer nothing, so git falls back to its other helpers or its own prompt.
    result = { stdout: '', stderr: ['Kulcstarto: ' + e.message], code: 0 };
  }
  for (const line of result.stderr) process.stderr.write(line + '\n');
  if (result.stdout) process.stdout.write(result.stdout);
  process.exitCode = result.code;
}

main();
