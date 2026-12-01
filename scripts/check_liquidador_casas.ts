// Verificación del liquidador mensual de casas particulares (src/lib/liquidador/motor.ts).
// Correr con: npx tsx scripts/check_liquidador_casas.ts
//
// Es plata que un empleador le paga a una persona todos los meses y un recibo que ella firma. Se ancla:
// que el liquidador da al centavo lo mismo que la calculadora gratis con la escala del anexo; que más allá
// del último mes publicado sigue la última escala (y no vuelve a agosto, que es lo que hace `escalaDe` con
// un mes desconocido); que el tope de antigüedad avanza con el período aunque la escala no cambie; el SAC
// proporcional; el vencimiento de aportes en día hábil; y que renuncia no paga indemnización.

import { escalaDe } from "../src/data/casas-particulares";
import { TABLA_APORTES } from "../src/data/aportes-casas-particulares";
import { calcularCasasParticulares } from "../src/lib/casas-particulares";
import { esHabil } from "../src/lib/feriados";
import {
  escalaPara,
  liquidacionFinal,
  liquidarMes,
  periodoInicial,
  vencimientoAportes,
  type Empleada,
} from "../src/lib/liquidador/motor";
import { ESTADO_CUENTA, notaCobro, pagoAprobadoDe, userIdDeReferencia } from "../src/lib/liquidador/cobros";

let fallas = 0;
function check(nombre: string, cond: boolean, detalle?: unknown) {
  if (cond) console.log(`OK   ${nombre}`);
  else {
    fallas++;
    console.error(`FAIL ${nombre}`, detalle ?? "");
  }
}
const cerca = (a: number, b: number) => Math.abs(a - b) < 0.005;

const completa: Empleada = {
  nombre: "Prueba",
  categoriaId: "tareas-generales",
  modalidad: "con-retiro",
  horasSemanales: 48,
  zonaDesfavorable: false,
  condicion: "activo-mayor-18",
  fechaIngreso: "2020-01-15",
};

// 1. Mismo número que la calculadora gratis, mes por mes de la serie.
for (const mes of ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]) {
  const r = liquidarMes(completa, mes)!;
  const ref = calcularCasasParticulares({
    categoriaId: "tareas-generales", modalidad: "con-retiro", horasSemanales: 48, zonaDesfavorable: false,
    horasExtrasComunes: 0, horasExtrasFinDeSemana: 0, mesId: mes, aniosAntiguedad: 6,
  })!;
  check(`${mes}: sueldo del mes = calculadora gratis (${ref.total})`, cerca(r.sueldoMesCompleto, ref.total), r.sueldoMesCompleto);
  const hora = escalaDe(mes).find((c) => c.id === "tareas-generales")!.horaConRetiro!;
  check(`${mes}: valor hora = anexo (${hora})`, r.valorHora === hora, r.valorHora);
}

// 2. Noviembre a mano: 48 h × 52/12 = 208 h × $4.170,52 = $867.468,16 (supera el mínimo de $511.639,37);
//    seis años (tope del mes: 1/9/2020 → nov 2026) = 6% = $52.048,09. Total $919.516,25.
const nov = liquidarMes(completa, "2026-11")!;
check("nov: básico 208 h × 4170,52", cerca(nov.conceptos[0].importe, 867468.16), nov.conceptos);
check("nov: antigüedad 6% = 52.048,09", cerca(nov.conceptos[1]?.importe ?? 0, 52048.09), nov.conceptos);
check("nov: total 919.516,25", cerca(nov.total, 919516.25), nov.total);
check("nov: sin aguinaldo", nov.sac === null);
check("nov: aviso de vacaciones (14 días con 6 años es 21: más de 5)", nov.vacaciones?.dias === 21, nov.vacaciones);

// 3. Después del último anexo rige la última escala, no la primera.
const marzo27 = liquidarMes(completa, "2027-03")!;
check("2027-03 usa la escala de diciembre de 2026", marzo27.escala.mes === "diciembre de 2026" && marzo27.escala.ultimaPublicada, marzo27.escala);
check("2027-03 valor hora = diciembre (4237,25)", marzo27.valorHora === 4237.25, marzo27.valorHora);
check("2027-03 avisa que es la última publicada", marzo27.avisos.some((a) => a.includes("última publicada")));
check("escalaPara antes de agosto 2026 es null", escalaPara("2026-07") === null);
check("liquidarMes antes del primer anexo es null", liquidarMes(completa, "2026-05") === null);

// 4. El tope de antigüedad avanza con el período: sep 2027 computa 7 años aunque la escala sea la de dic 2026.
const vieja: Empleada = { ...completa, fechaIngreso: "2012-03-01" };
check("2027-08: tope 6 años", liquidarMes(vieja, "2027-08")!.aniosAntiguedad === 6);
check("2027-09: tope 7 años", liquidarMes(vieja, "2027-09")!.aniosAntiguedad === 7);
check("2026-12: ingreso 2012 suma sólo 6 (sin retroactivo)", liquidarMes(vieja, "2026-12")!.aniosAntiguedad === 6);

// 5. SAC de diciembre: ingreso 1/9/2026, mejor remuneración = diciembre, 122 de 184 días.
const nueva: Empleada = { ...completa, fechaIngreso: "2026-09-01" };
const dic = liquidarMes(nueva, "2026-12")!;
const sueldoDic = liquidarMes(nueva, "2026-12")!.sueldoMesCompleto;
check("dic: SAC presente", dic.sac !== null);
check("dic: SAC sobre la mejor del semestre (diciembre)", cerca(dic.sac!.mejorRemuneracion, sueldoDic), dic.sac);
check("dic: SAC 122/184 días", dic.sac!.dias === 122 && dic.sac!.diasSemestre === 184, dic.sac);
check("dic: SAC = mejor/2 × 122/184", cerca(dic.sac!.importe, Math.round((sueldoDic / 2) * (122 / 184) * 100) / 100), dic.sac);
check("dic: total = sueldo + SAC", cerca(dic.total, sueldoDic + dic.sac!.importe), dic.total);
check("dic: ingreso en septiembre → vacaciones proporcionales (art. 30)", dic.vacaciones?.proporcional === true, dic.vacaciones);
check("dic: SAC completo con semestre entero", liquidarMes(completa, "2026-12")!.sac!.dias === 184);

// 6. Por horas: 8 h semanales, asistencia, con retiro, diciembre.
const horas: Empleada = { ...completa, categoriaId: "asistencia-personas", horasSemanales: 8, fechaIngreso: "2026-03-01" };
const rh = liquidarMes(horas, "2026-12")!;
check("por horas: valor hora 4518,27", rh.valorHora === 4518.27, rh.valorHora);
check("por horas: 34,67 horas al mes", rh.horasMensuales === 34.67, rh.horasMensuales);
check("por horas: no es jornada completa", !rh.jornadaCompleta);
check("por horas: aportes de menos de 12 h = tabla ARCA", rh.aportes.total === TABLA_APORTES["activo-mayor-18"][0].total, rh.aportes);
check("por horas: avisa la diferencia de obra social", rh.avisos.some((a) => a.includes("obra social")));

// 7. Mes de ingreso a mitad: proporcional por días.
const mitad: Empleada = { ...completa, fechaIngreso: "2026-11-16" };
const rm = liquidarMes(mitad, "2026-11")!;
const completoNov = liquidarMes({ ...completa, fechaIngreso: "2026-11-01" }, "2026-11")!;
check("ingreso 16/11: 15 de 30 días", cerca(rm.total, Math.round(completoNov.total * 0.5 * 100) / 100), [rm.total, completoNov.total]);
check("antes del ingreso: null", liquidarMes(mitad, "2026-10") === null);

// 8. Combinación que no existe en la escala oficial.
check("caseros con retiro: null", liquidarMes({ ...completa, categoriaId: "caseros" }, "2026-11") === null);

// 8b. Sueldo acordado: manda si supera el mínimo, la escala si no.
const pactada = liquidarMes({ ...horas, sueldoPactado: 300000 }, "2026-12")!;
check("pactado mayor: básico = 300.000", pactada.conceptos[0].importe === 300000, pactada.conceptos[0]);
const baja = liquidarMes({ ...horas, sueldoPactado: 1000 }, "2026-12")!;
check("pactado menor: manda la escala", cerca(baja.conceptos[0].importe, rh.conceptos[0].importe), baja.conceptos[0]);

// 9. Vencimiento de aportes: día 10 del mes siguiente o el primer hábil después.
check("aportes de nov 2026 vencen el jueves 10/12/2026", vencimientoAportes("2026-11").iso === "2026-12-10", vencimientoAportes("2026-11"));
for (const p of ["2026-08", "2026-09", "2026-10", "2026-12", "2027-01", "2027-04", "2027-06"]) {
  const v = vencimientoAportes(p);
  const d = new Date(`${v.iso}T00:00:00Z`);
  check(`aportes de ${p}: ${v.iso} es hábil y no antes del 10`, esHabil(d, false) && Number(v.iso.slice(8, 10)) >= 10, v);
}
check("aportes de sep 2026: el 10/10 es sábado, pasa a un hábil", vencimientoAportes("2026-09").iso > "2026-10-10");

// 10. Primer recibo gratis.
check("alta el 1/12 liquida noviembre", periodoInicial("2026-12-01") === "2026-11");
check("alta el 15/12 liquida diciembre", periodoInicial("2026-12-15") === "2026-12");
check("alta el 1/12 con ingreso 5/12 liquida diciembre", periodoInicial("2026-12-01", "2026-12-05") === "2026-12");
check("nunca antes del primer anexo", periodoInicial("2026-08-03") === "2026-08");

// 11. Liquidación final.
const despido = liquidacionFinal(completa, "2026-11-20", "despido")!;
const renuncia = liquidacionFinal(completa, "2026-11-20", "renuncia")!;
check("despido incluye indemnización", despido.conceptos.some((c) => c.concepto.startsWith("Indemnización")));
check("renuncia no incluye indemnización ni preaviso", !renuncia.conceptos.some((c) => /Indemnización|Preaviso|Integración/.test(c.concepto)));
check("despido ≥ renuncia", despido.total > renuncia.total, [despido.total, renuncia.total]);
check("días del mes: 20 × sueldo/30", cerca(renuncia.conceptos[0].importe, Math.round((renuncia.sueldoBase / 30) * 100) / 100 * 20), renuncia.conceptos[0]);
const vac = renuncia.conceptos.find((c) => c.concepto === "Vacaciones no gozadas");
check("vacaciones del año del egreso, con tope de 21 días", !!vac && /^(\d+) días/.test(vac.detalle) && Number(vac.detalle.match(/^(\d+)/)![1]) <= 21, vac);
check("egreso antes del ingreso: null", liquidacionFinal(completa, "2019-01-01", "renuncia") === null);

// 12. Cobros: sólo los aprobados con pago, la referencia propia y la nota que leen el índice y el panel.
check("cobro aprobado → id del pago", pagoAprobadoDe({ id: 1, preapproval_id: "x", status: "processed", transaction_amount: 2990, payment: { id: 123456, status: "approved" } }) === "123456");
check("cobro rechazado → null", pagoAprobadoDe({ id: 1, preapproval_id: "x", status: "processed", transaction_amount: 2990, payment: { id: 1, status: "rejected" } }) === null);
check("cobro sin pago → null", pagoAprobadoDe({ id: 1, preapproval_id: "x", status: "scheduled", transaction_amount: 2990 }) === null);
const uid = "15c9a26d-5ba6-449f-bf92-3b478633fa71";
check("referencia propia → usuario", userIdDeReferencia(`liquidador-casas:${uid}`) === uid);
check("referencia de otro producto → null", userIdDeReferencia(`suscripcion-planilla:${uid}`) === null);
const nota = notaCobro("123456", "abc123", uid);
check("nota: marca de venta única [mp:…]", /\[(?:mp|mercadopago|paypal|stripe):[0-9A-Za-z]+\]/.exec(nota)?.[0] === "[mp:123456]", nota);
check("nota: [sub:…] que lee ca_panel_ingresos", /\[sub:([^\]\s]+)\]/.exec(nota)?.[1] === "abc123", nota);
check("estados de MP mapeados", ESTADO_CUENTA.authorized === "activa" && ESTADO_CUENTA.cancelled === "cancelada" && ESTADO_CUENTA.pending === "pendiente");

console.log("");
if (fallas > 0) {
  console.error(`\n${fallas} CHECK(S) FALLARON`);
  process.exit(1);
}
console.log("Todos los checks del liquidador de casas particulares OK.");
