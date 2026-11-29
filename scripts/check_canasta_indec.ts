import { completarConIndec, filasDeHoja, periodoDeEtiqueta, type FilaCanasta } from "./canasta_indec";

let fallas = 0;
function ok(cond: boolean, que: string) {
  if (!cond) {
    fallas++;
    console.error(`✗ ${que}`);
  }
}
function lanza(fn: () => unknown, que: string) {
  try {
    fn();
    ok(false, `${que} (no lanzó)`);
  } catch {
    /* esperado */
  }
}

ok(periodoDeEtiqueta("Oct-26") === "2026-10", "Oct-26 → 2026-10");
ok(periodoDeEtiqueta("Jan-17") === "2017-01", "Jan-17 → 2017-01");
ok(periodoDeEtiqueta("Hogar 1") === null, "texto no es período");

const api: FilaCanasta[] = [];
for (let i = 0; i < 14; i++) {
  const mes = String((i % 12) + 1).padStart(2, "0");
  const anio = 2025 + Math.floor(i / 12);
  api.push({ periodo: `${anio}-${mes}`, cba: 100_000 + i * 1000, cbt: 220_000 + i * 2200 });
}
const ultimoApi = api[api.length - 1];
const hoja: unknown[][] = [
  ["Canasta básica alimentaria y canasta básica total"],
  ["Período", "CBA", "Inversa Engel", "CBT"],
  ...api.map((f) => [etiqueta(f.periodo), fmt(f.cba), "2.20", fmt(f.cbt)]),
  ["Mar-26", "113,000.00", "2.20", "248,600.00"],
  ["Fuente: INDEC"],
  ["Variaciones"],
  ["Mar-26", "2.6", "39.6", ""],
];
const indec = filasDeHoja(hoja);
ok(indec.length === 15, `lee 15 meses de la hoja (leyó ${indec.length})`);

const r = completarConIndec(api, indec);
ok(r.agregados.length === 1 && r.agregados[0] === "2026-03", "agrega sólo marzo 2026");
ok(r.filas[r.filas.length - 1].cba === 113_000, "el mes agregado trae la CBA de la planilla");

ok(completarConIndec(api, indec.slice(0, 14)).agregados.length === 0, "sin meses nuevos no agrega nada");

const distinta = indec.map((f) => (f.periodo === ultimoApi.periodo ? { ...f, cba: f.cba * 1.01 } : f));
lanza(() => completarConIndec(api, distinta), "si la planilla no coincide con la API, aborta");

const engelMal = indec.map((f) => (f.periodo === "2026-03" ? { ...f, engel: 2.5 } : f));
lanza(() => completarConIndec(api, engelMal), "si CBT/CBA no da la inversa de Engel, aborta");

lanza(() => completarConIndec(api, indec.slice(10)), "con poco solape, aborta");

if (fallas) {
  console.error(`check_canasta_indec: ${fallas} falla(s)`);
  process.exit(1);
}
console.log("check_canasta_indec: OK");

function etiqueta(p: string) {
  const [a, m] = p.split("-");
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(m) - 1]}-${a.slice(2)}`;
}
function fmt(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2 });
}
