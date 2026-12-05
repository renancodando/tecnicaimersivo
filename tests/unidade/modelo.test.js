// RNCWEB · contrato entre o modelo editável do Blender e a animação do site.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Box3 } from 'three';

async function abrir(nome) {
  const bytes = await readFile(new URL('../../public/modelos/' + nome + '.glb', import.meta.url));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
}

test('o exterior exportado encaixa a tampa e a tela na mesma moldura', async () => {
  const { scene, asset } = await abrir('protagonista');
  assert.equal(asset.copyright, 'RNCWEB');
  const largura = (nome) => {
    const peca = scene.getObjectByName(nome);
    assert.ok(peca?.children.length, nome);
    const caixa = new Box3().setFromObject(peca, true);
    return caixa.max.x - caixa.min.x;
  };
  assert.ok(Math.abs(largura('vidro') - largura('carcaca')) < .015);
  assert.ok(largura('vidro') < largura('moldura'));
});

test('o pacote interno decodifica as quatro camadas e a óptica de cada módulo', async () => {
  const { scene } = await abrir('celular-interno');
  for (const nome of ['placa', 'bateria', 'cameras', 'carcaca_interna']) {
    assert.ok(scene.getObjectByName(nome)?.children.length, nome);
  }
  const materiais = new Set();
  scene.getObjectByName('cameras').traverse(obj => materiais.add(obj.material?.name));
  assert.ok(materiais.has('lente') && materiais.has('blindagem'));
});
