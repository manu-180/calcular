export type TemaPatrocinado = "ahorro";

export const SOCIOS_AR = ["mercadopago", "cocos"] as const;
export type SocioAR = (typeof SOCIOS_AR)[number];

export interface Socio {
  id: SocioAR;
  nombre: string;
  texto: string;
  temas: readonly TemaPatrocinado[];
}

// Cada línea dice qué hace el servicio, sin «el mejor» ni promesas de rendimiento: es una nota al lado de
// una cuenta oficial, y la confianza del sitio vale más que un clic.
export const SOCIOS: Record<SocioAR, Socio> = {
  mercadopago: {
    id: "mercadopago",
    nombre: "Mercado Pago",
    texto: "Cuenta que rinde todos los días y deja la plata disponible al instante.",
    temas: ["ahorro"],
  },
  cocos: {
    id: "cocos",
    nombre: "Cocos",
    texto: "Fondos comunes, bonos y plazo fijo desde el celular. Agente registrado en la CNV.",
    temas: ["ahorro"],
  },
};

export const TITULOS: Record<TemaPatrocinado, Record<string, string>> = {
  ahorro: {
    "plazo-fijo": "Otras formas de que tu plata rinda",
    aguinaldo: "Para que el aguinaldo no pierda contra los precios",
    "que-hacer-con-el-aguinaldo": "Dónde armar ese colchón",
  },
};

export function https(valor: string | undefined): string | null {
  if (!valor?.trim()) return null;
  try {
    const u = new URL(valor.trim());
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

// Next pone el valor de NEXT_PUBLIC_* en el build solo si se lee con el nombre literal: por eso un socio
// nuevo suma su línea acá y no se arma el nombre con un template.
const URLS: Record<SocioAR, string | null> = {
  mercadopago: https(process.env.NEXT_PUBLIC_AFILIADO_MERCADOPAGO_URL),
  cocos: https(process.env.NEXT_PUBLIC_AFILIADO_COCOS_URL),
};

export interface EnlacePatrocinado {
  socio: Socio;
  url: string;
}

export function enlacesDe(tema: TemaPatrocinado): EnlacePatrocinado[] {
  return SOCIOS_AR.flatMap((id) => {
    const url = URLS[id];
    const socio = SOCIOS[id];
    return url && socio.temas.includes(tema) ? [{ socio, url }] : [];
  });
}
