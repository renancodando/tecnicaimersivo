// RNCWEB
import {execFileSync} from 'node:child_process';
import {readdirSync,readFileSync} from 'node:fs';
function check(dir){for(const f of readdirSync(dir,{withFileTypes:true})){if(['node_modules','dist','.git','test-results','playwright-report'].includes(f.name))continue;const path=dir+'/'+f.name;if(f.isDirectory())check(path);else if(path.endsWith('.js')){execFileSync(process.execPath,['--check',path]);if(!readFileSync(path,'utf8').includes('RNCWEB'))throw Error('Autoria ausente: '+path)}}}check('.');console.log('Sintaxe e identificação dos módulos verificadas.');
