// RNCWEB · pipeline reproduzível: Blender (modelagem + AO no Cycles) → gltf-transform (meshopt, instâncias, quantização) → public/modelos
import { execFileSync } from 'node:child_process';
import { mkdirSync, copyFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

const blender = process.env.BLENDER || 'blender';
const saida = 'producao/saida';
const destino = 'public/modelos';
mkdirSync(saida, { recursive: true });
mkdirSync(destino, { recursive: true });
const rodar = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] });

rodar(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'producao/blender/protagonista.py', '--', saida]);
rodar(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'producao/blender/celular.py', '--', saida, ...process.argv.slice(2)]);
for (const nome of ['protagonista', 'celular-exterior', 'celular-interno']) {
  rodar('npx', ['-y', '@gltf-transform/cli@4.5.1', 'optimize', `${saida}/${nome}.glb`, `${destino}/${nome}.glb`,
    '--compress', 'meshopt', '--instance', String(nome !== 'protagonista'), '--join', 'true', '--flatten', 'false', '--palette', 'false', '--simplify', 'false', '--texture-compress', 'false', '--prune-attributes', 'false']);
}
for (const ao of ['placa-ao.webp', 'chapa-ao.webp']) copyFileSync(`${saida}/${ao}`, `${destino}/${ao}`);
for (const f of ['protagonista.glb', 'celular-exterior.glb', 'celular-interno.glb', 'placa-ao.webp', 'chapa-ao.webp']) {
  const b = readFileSync(`${destino}/${f}`);
  console.log(`RNCWEB · ${f}: ${(statSync(`${destino}/${f}`).size / 1024).toFixed(1)} KB (gzip ${(gzipSync(b, { level: 9 }).length / 1024).toFixed(1)} KB)`);
}
