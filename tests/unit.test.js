// RNCWEB
import test from 'node:test';
import assert from 'node:assert/strict';
import {estado,abertura,progresso} from '../src/engine/timeline.js';
import {filtrar,produtos,linkWhats} from '../src/data/comercial.js';
test('timeline reversível e encaixe nas duas extremidades',()=>{assert.equal(abertura(0),0);assert.equal(abertura(1),1);assert.equal(abertura(3),0);assert.equal(estado(1.5,[0,1,3]),2);assert.equal(progresso(150,[0,100,300]),1.25)});
test('filtros cumulativos e ordenação preservam dados',()=>{assert.equal(filtrar(produtos,{marca:'Apple',condicao:'Seminovo'}).length,1);assert.equal(filtrar(produtos,{busca:'inexistente'}).length,0);assert.equal(filtrar(produtos,{ordem:'menor'})[0].marca,'Xiaomi');assert.equal(produtos[0].marca,'Apple')});
test('WhatsApp configurável e codificação de caracteres',()=>{assert.equal(linkWhats('','&'), '');assert.ok(linkWhats('5511999999999','A&B').endsWith('A%26B'))});
