import { semestresDe } from "@/data/aguinaldo";
import { MESES_COMERCIO, respaldoComercioDe } from "@/data/convenios/comercio";
import { calcularAguinaldoComercio, calcularComercio } from "@/lib/convenios";
import { hoyAR, periodoDeMes, vigenteEn } from "@/lib/hoy";

// Las guías de Comercio muestran un ejemplo con el mes vigente. Con los números escritos a mano
// quedaron seis meses en junio de 2026, con un texto que el acuerdo de julio ya había vuelto falso.

const caso = (mesId: string, categoriaId: string) =>
  calcularComercio({ mesId, categoriaId, aniosAntiguedad: 0, jornadaFactor: 1, conPresentismo: true })!;

/** Vendedor B, jornada completa, sin antigüedad y con presentismo, en el mes que se liquida hoy. */
export function ejemploComercio() {
  const mes = vigenteEn(MESES_COMERCIO, periodoDeMes);
  return {
    mes,
    mesTxt: mes.etiqueta.toLowerCase(),
    r: caso(mes.id, "vendedor-b"),
    respaldo: respaldoComercioDe(mes.id),
  };
}

/** El aguinaldo del semestre en curso, con la mejor remuneración entre los meses que ya tienen escala. */
export function ejemploAguinaldoComercio() {
  const hoy = hoyAR();
  const semestre = semestresDe(Number(hoy.slice(0, 4))).find((s) => hoy <= s.finISO)!;
  const delSemestre = MESES_COMERCIO.filter((m) => {
    const inicio = `${periodoDeMes(m)}-01`;
    return inicio >= semestre.inicioISO && inicio <= semestre.finISO;
  });
  const sac = (mesId: string, categoriaId = "vendedor-b") => calcularAguinaldoComercio(caso(mesId, categoriaId));
  // Los meses que sólo pasan el no remunerativo al básico tienen el mismo total salvo $1 de redondeo: gana el último.
  const mejor = delSemestre.reduce(
    (a, m) => (sac(m.id).sacBruto >= sac(a.id).sacBruto - 1 ? m : a),
    delSemestre[0] ?? vigenteEn(MESES_COMERCIO, periodoDeMes),
  );
  return {
    semestre,
    mejor,
    mejorTxt: mejor.etiqueta.toLowerCase(),
    r: caso(mejor.id, "vendedor-b"),
    sac: sac(mejor.id),
    porCategoria: [
      { cat: "Maestranza A", sac: sac(mejor.id, "maestranza-a").sacBruto },
      { cat: "Vendedor B (la más común en locales)", sac: sac(mejor.id).sacBruto },
      { cat: "Administrativo F / Vendedor D", sac: sac(mejor.id, "vendedor-d").sacBruto },
    ],
  };
}
