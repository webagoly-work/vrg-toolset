// start.mjs: opens HEX.   node Hex/desktop/tools/start.mjs [--dev]
import { spawn } from 'node:child_process';
import { APP, findElectron, cleanEnv } from './electron.mjs';

const child = spawn(findElectron(), [APP, ...process.argv.slice(2)], { stdio: 'inherit', env: cleanEnv() });
child.on('exit', code => { process.exitCode = code ?? 1; });
