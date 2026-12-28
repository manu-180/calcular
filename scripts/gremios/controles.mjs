const PERMITIDOS = [
  /^src\/data\/convenios\/(comercio|uocra|uocra-577|uocra-historico|camioneros)\.ts$/,
  /^src\/data\/novedades\.ts$/,
  /^scripts\/vigia\/circulares-gremios\.ts$/,
  /^scripts\/check_(escalas_vigentes|convenios|camioneros)\.ts$/,
  /^docs\/research\/[\w.-]+\.md$/,
  /^private\/[\w.-]+\.xlsx$/,
];

export const fueraDeLugar = (archivos) => archivos.filter((a) => !PERMITIDOS.some((p) => p.test(a)));

export function mesesCambiados(antes, despues) {
  const ids = new Set([...Object.keys(antes), ...Object.keys(despues)]);
  return [...ids].filter((id) => {
    const a = antes[id] ?? {};
    const d = despues[id] ?? {};
    return [...new Set([...Object.keys(a), ...Object.keys(d)])].some((k) => a[k] !== d[k]);
  });
}

// La segunda lectura no ve lo cargado: si las dos coinciden celda por celda, un dígito mal leído tuvo que
// leerse mal dos veces igual. Los controles del repo no alcanzan, porque quien carga también puede tocarlos.
export function comparar({ antes, despues, lectura }) {
  const problemas = [];
  const leido = new Map(lectura.meses.map((m) => [m.id, new Map(m.celdas.map((c) => [c.clave, c.valor]))]));
  const cambiados = mesesCambiados(antes, despues);

  for (const id of Object.keys(antes)) if (!despues[id]) problemas.push(`${id}: desapareció un mes ya publicado`);
  for (const id of cambiados) {
    if (!despues[id]) continue;
    if (!leido.has(id)) problemas.push(`${id}: cambió y la segunda lectura no lo encontró en los PDF`);
  }
  for (const [id, celdas] of leido) {
    if (!despues[id]) {
      problemas.push(`${id}: está en los PDF y no se cargó`);
      continue;
    }
    for (const [clave, valor] of Object.entries(despues[id])) {
      if (!celdas.has(clave)) problemas.push(`${id} ${clave}: cargado ${valor}, la segunda lectura no lo trae`);
      else if (celdas.get(clave) !== valor) problemas.push(`${id} ${clave}: cargado ${valor}, segunda lectura ${celdas.get(clave)}`);
    }
  }

  const orden = Object.keys(despues);
  for (const id of cambiados) {
    const previo = despues[orden[orden.indexOf(id) - 1]];
    if (!despues[id] || !previo) continue;
    for (const [clave, valor] of Object.entries(despues[id])) {
      if (/^(snr|no-remunerativo|bono-unica-vez)/.test(clave) || !previo[clave]) continue;
      const salto = valor / previo[clave] - 1;
      if (salto < -0.001 || salto > 0.15) problemas.push(`${id} ${clave}: salta ${(salto * 100).toFixed(1)} % contra el mes anterior`);
    }
  }
  return problemas;
}

const SITIOS = ["faecys.org.ar", "camarco.org.ar", "uocra.org", "fadeeac.org.ar", "camioneros.org.ar"];

export function enlaceOficial(url) {
  const enlace = new URL(url.includes("file=") ? decodeURIComponent(url.split("file=").pop()) : url);
  if (enlace.protocol !== "https:" || !SITIOS.some((s) => enlace.hostname === s || enlace.hostname === `www.${s}`)) throw new Error(`link fuera de los sitios oficiales: ${enlace.href}`);
  return enlace.href;
}

// Los controles se ejecutan después de que un modelo los editó: lo agregado tiene que ser un dato, no un programa.
const PROGRAMA = /\b(import|require|process|globalThis|global|eval|Function|constructor|fetch|exec\w*|spawn\w*|child_process|WebSocket|Buffer|await|while)\b|=>|\\[xu]/;
export const codigoRaro = (diff) =>
  diff
    .split("\n")
    .filter((l) => l.startsWith("+") && !l.startsWith("+++"))
    .map((l) => l.slice(1).trim())
    .filter((l) => !l.startsWith("//") && PROGRAMA.test(l.replace(/"(?:[^"\\]|\\["n])*"/g, '""')));
