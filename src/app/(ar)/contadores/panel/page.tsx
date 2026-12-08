import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/auth/sesion";
import { CATALOGO } from "@/lib/mp";
import { servicio } from "@/lib/supabase/servicio";
import { estudioDe, sincronizarSuscripcion } from "@/lib/contadores/estudio";
import { PLANES, esPlanPago, planVigente } from "@/lib/contadores/planes";
import { facturasActivas } from "@/lib/facturas/servidor";
import { diaAR } from "@/lib/hora-argentina";
import { Panel, type ClaveFila, type ClienteFila } from "./Panel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mi estudio · calcular.ar", robots: { index: false, follow: false } };

type SP = Promise<Record<string, string | string[] | undefined>>;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function PanelContadores({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const usuario = await usuarioActual();
  if (!usuario) redirect(`/login?next=${encodeURIComponent("/contadores/panel")}`);

  let estudio = await estudioDe(usuario.id, usuario.email);
  // MP vuelve con ?preapproval_id=: se sincroniza ya para que el plan se vea activo sin esperar al cron.
  const pre = uno(sp.preapproval_id);
  if (pre) {
    try {
      const r = await sincronizarSuscripcion(pre);
      if (r?.estudioId === estudio.id) estudio = await estudioDe(usuario.id, usuario.email);
    } catch (e) {
      console.error("[contadores/panel] sincronizar", e instanceof Error ? e.message : e);
    }
  }

  const db = servicio();
  const mes = `${diaAR().slice(0, 7)}-01`;
  const [clientes, claves, uso, factura] = await Promise.all([
    db.from("ca_estudio_clientes").select("id, nombre, cuit, convenio, empleados").eq("estudio_id", estudio.id).is("borrado_at", null).order("creado"),
    db.from("ca_api_claves").select("id, nombre, prefijo, creada, ultimo_uso").eq("estudio_id", estudio.id).is("revocada_at", null).order("creada"),
    db.from("ca_api_uso").select("pedidos").eq("estudio_id", estudio.id).eq("mes", mes).maybeSingle(),
    facturasActivas()
      ? db.from("ca_estudios").select("factura_doc, factura_nombre, factura_condicion, factura_domicilio").eq("id", estudio.id).single()
      : null,
  ]);

  const vigente = planVigente(estudio);
  const pedido = uno(sp.plan);
  return (
    <Panel
      email={usuario.email}
      plan={PLANES[vigente]}
      estado={estudio.estado}
      pagadoHasta={estudio.pagado_hasta}
      tieneSuscripcion={!!estudio.mp_preapproval_id && estudio.estado === "activa"}
      planPedido={esPlanPago(pedido) && vigente === "gratis" ? pedido : null}
      error={uno(sp.error)}
      avisos={estudio.avisos}
      clientes={(clientes.data ?? []) as ClienteFila[]}
      claves={(claves.data ?? []) as ClaveFila[]}
      usoMes={uso.data?.pedidos ?? 0}
      facturacion={
        factura?.data && (vigente !== "gratis" || esPlanPago(pedido))
          ? { doc: factura.data.factura_doc ?? "", nombre: factura.data.factura_nombre ?? "", condicion: factura.data.factura_condicion ?? "", domicilio: factura.data.factura_domicilio ?? "" }
          : null
      }
      planillas={CATALOGO.filter((p) => p.entrega === "xlsx").map((p) => ({ slug: p.slug, titulo: p.tituloCorto, convenio: p.convenio }))}
    />
  );
}
