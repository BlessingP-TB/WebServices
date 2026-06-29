import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const cwd = process.cwd()
const backendRoot = fs.existsSync(path.join(cwd, 'prisma', 'schema.prisma'))
  ? cwd
  : path.resolve(cwd, '..')
const workspaceRoot = path.resolve(backendRoot, '..')
const clientDir = path.join(workspaceRoot, 'node_modules', '.prisma', 'client')
const engineFile = path.join(clientDir, 'query_engine-windows.dll.node')
const schemaCandidates = [
  path.join(cwd, 'prisma', 'schema.prisma'),
  path.join(cwd, '..', 'prisma', 'schema.prisma'),
  path.join(backendRoot, 'prisma', 'schema.prisma'),
].map((candidate) => path.resolve(candidate))
const schemaPath = schemaCandidates.find((candidate) => fs.existsSync(candidate))

if (!schemaPath) {
  console.error('[prisma-generate-safe] Could not find prisma/schema.prisma in the current or parent backend directory.')
  process.exit(1)
}

function runPrismaGenerate() {
  const command = process.platform === 'win32' ? 'npx.cmd' : 'npx'
  return spawnSync(command, ['prisma', 'generate', '--schema', schemaPath, '--no-engine'], {
    cwd: backendRoot,
    stdio: 'inherit',
    shell: false,
    env: process.env,
  })
}

function hasGeneratedClient() {
  return fs.existsSync(engineFile)
}

function cleanTemporaryPrismaFiles() {
  if (!fs.existsSync(clientDir)) return

  for (const entry of fs.readdirSync(clientDir)) {
    if (entry.includes('.tmp')) {
      try {
        fs.rmSync(path.join(clientDir, entry), { force: true })
      } catch {}
    }
  }
}

const firstAttempt = runPrismaGenerate()

if (firstAttempt.status === 0) {
  process.exit(0)
}

const stderr = String(firstAttempt.stderr || '')
const stdout = String(firstAttempt.stdout || '')
const output = `${stdout}\n${stderr}`
const isEpermRename = output.includes('EPERM') && output.includes('rename')

if (isEpermRename) {
  cleanTemporaryPrismaFiles()

  if (hasGeneratedClient()) {
    console.warn('[prisma-generate-safe] Prisma generate hit a Windows file-lock, but an existing client is already present. Continuing.')
    process.exit(0)
  }

  const secondAttempt = runPrismaGenerate()
  if (secondAttempt.status === 0) {
    process.exit(0)
  }
}

process.exit(firstAttempt.status ?? 1)
