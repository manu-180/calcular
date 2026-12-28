import ts from "typescript";

const S = ts.SyntaxKind;
const EJECUTA = new Set([
  S.CallExpression, S.NewExpression, S.TaggedTemplateExpression, S.TemplateExpression, S.ElementAccessExpression, S.ArrowFunction, S.FunctionExpression,
  S.FunctionDeclaration, S.MethodDeclaration, S.GetAccessor, S.SetAccessor, S.ClassDeclaration, S.ClassExpression, S.ImportDeclaration,
  S.ImportEqualsDeclaration, S.ExportDeclaration, S.ExportAssignment, S.DeleteExpression, S.AwaitExpression, S.YieldExpression, S.PostfixUnaryExpression,
  S.WhileStatement, S.DoStatement, S.ForStatement, S.ForInStatement, S.ForOfStatement, S.WithStatement, S.Decorator,
]);
const LITERAL = new Set([S.StringLiteral, S.NumericLiteral, S.NoSubstitutionTemplateLiteral, S.TrueKeyword, S.FalseKeyword]);

// La forma de un pedazo de código sin sus datos: cambiar un número, un texto o las filas de una tabla no la cambia.
function forma(n, fijo = false) {
  if (LITERAL.has(n.kind)) return fijo ? n.getText() : "#";
  if (n.kind === S.ArrayLiteralExpression || n.kind === S.ObjectLiteralExpression) {
    const partes = [];
    n.forEachChild((h) => void partes.push(forma(h)));
    return partes.every((p) => /^[#:]*$/.test(p)) ? "#" : `[${[...new Set(partes)].join()}]`;
  }
  if (n.kind === S.PropertyAssignment) return `:${forma(n.initializer)}`;
  const clave = n.kind === S.ElementAccessExpression || n.kind === S.ImportDeclaration || n.kind === S.ExportDeclaration;
  const hijos = [];
  n.forEachChild((h) => void hijos.push(forma(h, clave)));
  return hijos.length ? `${n.kind}(${n.operator ?? ""}${hijos.join()})` : `${n.kind}:${n.getText()}`;
}

function ejecutables(texto) {
  const fuente = ts.createSourceFile("x.ts", texto, ts.ScriptTarget.Latest, true);
  if (fuente.parseDiagnostics.length) return null;
  const formas = new Map();
  const ver = (n) => {
    const asigna = n.kind === S.BinaryExpression && n.operatorToken.kind >= S.FirstAssignment && n.operatorToken.kind <= S.LastAssignment;
    if (EJECUTA.has(n.kind) || asigna) formas.set(forma(n), n.getText().slice(0, 120));
    ts.forEachChild(n, ver);
  };
  ver(fuente);
  return formas;
}

/** Lo que `despues` ejecuta y `antes` no. Los controles corren después de que un modelo los editó: sólo puede sumar datos. */
export function codigoNuevo(antes, despues) {
  const a = ejecutables(antes);
  const d = ejecutables(despues);
  if (!a || !d) return ["el archivo no se puede leer como TypeScript"];
  return [...d].filter(([f]) => !a.has(f)).map(([, texto]) => texto);
}
