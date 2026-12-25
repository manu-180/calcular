import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'despachar.ps1')
const conPowershell = process.platform === 'win32'

function verificar(dir) {
  return execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, '-Verificar', dir], { encoding: 'utf8' }).trim()
}

function armar(archivos) {
  const dir = mkdtempSync(join(tmpdir(), 'despachar-'))
  for (const f of archivos) {
    mkdirSync(dirname(join(dir, f)), { recursive: true })
    writeFileSync(join(dir, f), '{}')
  }
  return dir
}

const SANO = ['package-lock.json', 'node_modules/.package-lock.json', 'node_modules/@supabase/supabase-js/package.json', 'node_modules/tsx/package.json', 'node_modules/.bin/tsx.cmd']

test('node_modules vacio cuenta como roto aunque la carpeta exista', { skip: !conPowershell }, () => {
  const dir = armar(['package-lock.json'])
  mkdirSync(join(dir, 'node_modules'))
  try { assert.match(verificar(dir), /^roto/) } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('sin supabase-js cuenta como roto', { skip: !conPowershell }, () => {
  const dir = armar(SANO.filter((f) => !f.includes('supabase')))
  try { assert.match(verificar(dir), /^roto/) } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('sin el acceso directo de tsx cuenta como roto', { skip: !conPowershell }, () => {
  const dir = armar(SANO.filter((f) => !f.includes('.bin')))
  try { assert.match(verificar(dir), /^roto/) } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('instalacion completa cuenta como sana', { skip: !conPowershell }, () => {
  const dir = armar(SANO)
  try { assert.equal(verificar(dir), 'ok') } finally { rmSync(dir, { recursive: true, force: true }) }
})
