/*! RNCWEB · leitura das capacidades reais do dispositivo */
let cache = null;

export function suportaWebGL2() {
  if (cache !== null) return cache;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    cache = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    cache = false;
  }
  return cache;
}

export function perfilDoDispositivo(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = (info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || '';
  const nucleos = navigator.hardwareConcurrency || 4;
  const memoria = navigator.deviceMemory || 4;
  const toque = matchMedia('(pointer: coarse)').matches;
  const texturaMax = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const software = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
  const fraca = /mali-[gt]?[0-7]\d\b|adreno \(tm\) [3-5]\d\d|powervr|intel\(r\) (hd|uhd) graphics [2-6]\d\d\b|apple a(9|10|11)/i.test(gpu);
  const forte = /rtx|radeon rx|apple m\d|geforce gtx 1[0-9]{3}|arc a/i.test(gpu);
  let pontos = 2;
  if (forte) pontos += 1.2;
  if (fraca || software) pontos -= 1.4;
  if (nucleos >= 8) pontos += 0.4; else if (nucleos <= 4) pontos -= 0.5;
  if (memoria <= 2) pontos -= 0.8;
  if (toque) pontos -= 0.35;
  if (texturaMax < 8192) pontos -= 0.4;
  return { gpu, software, pontos };
}
