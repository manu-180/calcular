import ts from "typescript";

const S = ts.SyntaxKind;
const LITERAL = new Set([S.StringLiteral, S.NumericLiteral, S.NoSubstitutionTemplateLiteral, S.TrueKeyword, S.FalseKeyword]);
const REFERENCIA = /^[A-Z][A-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9]*)*$/;

const esDato = (n) => {
  if (LITERAL.has(n.kind)) return true;
  if (n.kind === S.PrefixUnaryExpression) return n.operator === S.MinusToken && n.operand.kind === S.NumericLiteral;
  if (n.kind === S.Identifier || n.kind === S.PropertyAccessExpression) return REFERENCIA.test(n.getText()) && !/\.(constructor|prototype)\b/.test(n.getText());
  if (n.kind === S.ArrayLiteralExpression) return n.elements.every(esDato);
  if (n.kind === S.ObjectLiteralExpression)
    return n.properties.every((p) => p.kind === S.PropertyAssignment && p.name.kind !== S.ComputedPropertyName && !p.name.getText().includes("__proto__") && esDato(p.initializer));
  return false;
};

// La forma del código sin sus datos: sólo una lista o un objeto hecho entero de datos, un número o un texto pueden cambiar.
// Quedan fijos donde deciden qué se ejecuta: imports, exports, accesos entre corchetes y números sueltos.
function forma(n) {
  if (n.kind === S.ImportDeclaration || n.kind === S.ExportDeclaration || n.kind === S.ElementAccessExpression) return n.getText();
  if (n.kind === S.NumericLiteral) return n.getText();
  if (LITERAL.has(n.kind)) return "#";
  if ((n.kind === S.ArrayLiteralExpression || n.kind === S.ObjectLiteralExpression) && esDato(n)) return "#";
  const hijos = n.getChildren().filter((h) => h.kind < S.FirstJSDocNode || h.kind > S.LastJSDocNode);
  return hijos.length ? `${n.kind}(${hijos.map(forma).join()})` : `${n.kind}:${n.getText()}`;
}

function sentencias(texto) {
  const fuente = ts.createSourceFile("x.ts", texto, ts.ScriptTarget.Latest, true);
  return fuente.parseDiagnostics.length ? null : fuente.statements.map((s) => ({ forma: forma(s), texto: s.getText().slice(0, 120) }));
}

/** Lo que cambió y no es un dato. Los controles corren después de que un modelo los editó: todo lo demás tiene que quedar igual. */
export function codigoNuevo(antes, despues) {
  const a = sentencias(antes);
  const d = sentencias(despues);
  if (!a || !d) return ["el archivo no se puede leer como TypeScript"];
  const cambios = d.filter((s, i) => s.forma !== a[i]?.forma).map((s) => s.texto);
  return a.length > d.length ? [...cambios, "se borró código"] : cambios;
}
