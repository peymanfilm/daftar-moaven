import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/assignment-import-templates.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const templates = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

for (const type of ["council", "note", "memo", "verbal"]) {
  const columns = templates.ASSIGNMENT_IMPORT_TEMPLATES[type];
  const marker = templates.assignmentImportTemplateMarker(type);
  assert.deepEqual(templates.validateAssignmentImportTemplate(type, marker, columns), []);
  assert.ok(templates.validateAssignmentImportTemplate(type, templates.assignmentImportTemplateMarker(type === "note" ? "memo" : "note"), columns).length);
  assert.ok(templates.validateAssignmentImportTemplate(type, marker, columns.filter((column) => column !== "regDate")).length);
  assert.ok(templates.validateAssignmentImportTemplate(type, marker, [...columns, columns[0]]).length);
}
assert.ok(!templates.ASSIGNMENT_IMPORT_TEMPLATES.verbal.includes("letterNo"));
assert.ok(!templates.ASSIGNMENT_IMPORT_TEMPLATES.note.includes("steps"));
console.log("Assignment import template contracts: passed");
