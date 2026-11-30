// El vigilante del Boletín Oficial: un dato manual vencido sin norma nueva espera a la fuente; con
// norma nueva, queda vencido con el link. Lo usa scripts/vigia/check-datos-vencen.ts.
import { veredicto, vigiladoDe, VIGILADOS } from "./vigia/vigilante-bo";

let fallas = 0;
const ok = (c: boolean, q: string) => (c ? console.log(`OK   ${q}`) : (fallas++, console.error(`✗ ${q}`)));

const decreto = { id: "1", fecha: "2026-12-02", titulo: "FERIADOS NACIONALES Y DÍAS NO LABORABLES Decreto 900/2026 DNU-2026-900-APN-PTE - Establécense días no laborables con fines turísticos.", url: "https://www.boletinoficial.gob.ar/detalleAviso/primera/1/20261202" };
const otro = { id: "2", fecha: "2026-11-20", titulo: "MINISTERIO DE ECONOMÍA Resolución 1500/2026", url: "https://www.boletinoficial.gob.ar/detalleAviso/primera/2/20261120" };
const turismo = vigiladoDe("Días no laborables turísticos (Ley 27.399 art. 7)")!;

ok(turismo !== null, "los días turísticos están vigilados");
const sin = veredicto([otro], turismo.patron, "2026-09-12", "2026-11-30");
ok(!sin.publico && /no publicó nada nuevo/.test(sin.texto), "sin decreto nuevo: espera a la fuente");
const con = veredicto([otro, decreto], turismo.patron, "2026-09-12", "2026-12-02");
ok(con.publico && con.avisos.length === 1 && con.avisos[0].id === "1", "con el decreto publicado: vencido, con el link");
const viejo = veredicto([{ ...decreto, fecha: "2026-01-10" }], turismo.patron, "2026-09-12", "2026-12-02");
ok(!viejo.publico, "un decreto anterior a la ventana no cuenta (es el del año pasado)");
ok(vigiladoDe("Escalas uocra") === null, "lo que ya tiene su rastreador (gremios, CNTCP, IPC) no se vigila acá");
ok(VIGILADOS.every((v) => v.antes > 0 && v.antes <= 90), "cada vigilado mira una ventana acotada");

if (fallas) {
  console.error(`check_vigilante_bo: ${fallas} falla(s)`);
  process.exit(1);
}
console.log("check_vigilante_bo: OK");
