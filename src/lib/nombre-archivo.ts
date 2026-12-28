/** El nombre con el que el comprador ve y baja su planilla. En `private/` el archivo conserva el año de la
 *  edición, pero una «planilla-uocra-2026.xlsx» bajada en enero parece la del año pasado aunque traiga
 *  la escala nueva. */
export function nombreDescarga(archivo: string): string {
  return archivo.replace(/-20\d\d(?=\.\w+$)/, "");
}
