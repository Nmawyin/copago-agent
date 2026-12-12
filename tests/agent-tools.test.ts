import { test } from "node:test"
import assert from "node:assert/strict"
import { executeTool } from "../src/lib/agent-tools"

type Copago = { deducibleAplicado: number; coaseguroPaciente: number; copagoTotal: number; cubreSeguro: number }
type Comparacion = { opciones: { hospital: string; red: string; copagoTotal: number }[]; recomendado: string | null }

test("with the deductible untouched the patient pays the whole fee", () => {
  const r = executeTool("calcular_copago", { planId: "basico", hospitalId: "alcivar", especialidad: "cardiologia", deducibleConsumido: 0 }) as Copago
  assert.equal(r.deducibleAplicado, 80)
  assert.equal(r.copagoTotal, 80)
  assert.equal(r.cubreSeguro, 0)
})

test("once the deductible is spent the patient pays only the coinsurance", () => {
  const r = executeTool("calcular_copago", { planId: "basico", hospitalId: "alcivar", especialidad: "cardiologia", deducibleConsumido: 600 }) as Copago
  assert.equal(r.deducibleAplicado, 0)
  assert.equal(r.coaseguroPaciente, 24)
  assert.equal(r.copagoTotal, 24)
  assert.equal(r.cubreSeguro, 56)
})

test("a partly used deductible splits the fee between deductible and coinsurance", () => {
  const r = executeTool("calcular_copago", { planId: "plus", hospitalId: "alcivar", especialidad: "cardiologia", deducibleConsumido: 290 }) as Copago
  assert.equal(r.deducibleAplicado, 10)
  assert.equal(r.coaseguroPaciente, 14)
  assert.equal(r.copagoTotal, 24)
})

test("accents in the specialty do not break the lookup", () => {
  const r = executeTool("calcular_copago", { planId: "plus", hospitalId: "alcivar", especialidad: "Cardiología", deducibleConsumido: 0 }) as Copago
  assert.equal(r.copagoTotal, 80)
})

test("a preferred-network plan is refused at a full-network hospital", () => {
  const r = executeTool("calcular_copago", { planId: "basico", hospitalId: "kennedy", especialidad: "cardiologia" }) as { error: string }
  assert.match(r.error, /no está en la red/)
})

test("comparison only lists hospitals the plan covers and sorts by price", () => {
  const basico = executeTool("comparar_hospitales", { planId: "basico", especialidad: "cardiologia" }) as Comparacion
  assert.ok(basico.opciones.length > 0)
  assert.ok(basico.opciones.every(o => o.red === "preferente"))

  const premium = executeTool("comparar_hospitales", { planId: "premium", especialidad: "cardiologia" }) as Comparacion
  const totals = premium.opciones.map(o => o.copagoTotal)
  assert.deepEqual(totals, [...totals].sort((a, b) => a - b))
  assert.equal(premium.recomendado, premium.opciones[0].hospital)
})

test("an unknown symptom falls back to general medicine", () => {
  const r = executeTool("sugerir_especialidad", { sintoma: "zzz" }) as { especialidad: string }
  assert.equal(r.especialidad, "medicina-general")
})

test("an unknown tool is an error, not a crash", () => {
  assert.deepEqual(executeTool("inventar_precio", {}), { error: "tool desconocida: inventar_precio" })
})
