import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const serverDir = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const repoDir = resolve(serverDir, '..')
const envPath = resolve(serverDir, '.env')
const examplePath = resolve(serverDir, '.env.example')
const exampleJwtSecret = 'any-long-random-text-like-k8s92jf02jf9s0dk2'
const localMongoUri = 'mongodb://127.0.0.1:27018/savebite?replicaSet=rs0'

function envValue(contents, key) {
  const line = contents.split(/\r?\n/).find((entry) => entry.trim().startsWith(`${key}=`))
  return line?.slice(line.indexOf('=') + 1).trim()
}

function setEnvValue(contents, key, value) {
  const pattern = new RegExp(`^${key}=.*$`, 'm')
  if (pattern.test(contents)) return contents.replace(pattern, `${key}=${value}`)
  return `${contents.trimEnd()}\n${key}=${value}\n`
}

function startWindowsMongoService() {
  if (process.platform !== 'win32') return false

  const serviceCheck = spawnSync('powershell.exe', [
    '-NoProfile',
    '-Command',
    'if (Get-Service -Name MongoDB -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }',
  ], { stdio: 'ignore' })
  if (serviceCheck.error || serviceCheck.status !== 0) return false

  const localServiceUri = 'mongodb://127.0.0.1:27017/savebite'
  envContents = setEnvValue(envContents, 'MONGODB_URI', localServiceUri)
  writeFileSync(envPath, envContents, { mode: 0o600 })
  console.log('Docker is unavailable; configuring the installed MongoDB service instead.')

  const setupScript = resolve(serverDir, 'scripts', 'enable-local-replica-set.ps1')
  const serviceSetup = spawnSync('powershell.exe', [
    '-NoProfile',
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    setupScript,
  ], { cwd: serverDir, stdio: 'inherit' })
  if (serviceSetup.error || serviceSetup.status !== 0) {
    console.error('The Windows MongoDB service setup did not finish. Approve its UAC prompt and review the displayed error.')
    process.exit(1)
  }
  console.log('Local MongoDB replica set is ready. Start the backend with npm run dev.')
  return true
}

if (Number(process.versions.node.split('.')[0]) < 20) {
  console.error(`SaveBite requires Node.js 20 or newer. Found ${process.versions.node}.`)
  process.exit(1)
}

if (!existsSync(envPath)) {
  if (!existsSync(examplePath)) {
    console.error('server/.env.example is missing; restore it from the repository before setup.')
    process.exit(1)
  }
  writeFileSync(envPath, readFileSync(examplePath, 'utf8'), { mode: 0o600 })
  console.log('Created server/.env from the example.')
}

let envContents = readFileSync(envPath, 'utf8')
const jwtSecret = envValue(envContents, 'JWT_SECRET')
if (!jwtSecret || jwtSecret === exampleJwtSecret) {
  envContents = setEnvValue(envContents, 'JWT_SECRET', randomBytes(48).toString('base64url'))
  console.log('Generated a private JWT_SECRET in server/.env.')
}
const configuredMongoUri = envValue(envContents, 'MONGODB_URI')
const usesStandaloneLocalMongo = configuredMongoUri &&
  /^mongodb:\/\/(?:127\.0\.0\.1|localhost):27017\//.test(configuredMongoUri) &&
  !/[?&]replicaSet=/.test(configuredMongoUri)
if (!configuredMongoUri || usesStandaloneLocalMongo) {
  envContents = setEnvValue(envContents, 'MONGODB_URI', localMongoUri)
  if (usesStandaloneLocalMongo) {
    console.log('Updated the standalone local MongoDB URI to the Docker replica set; the old database files were not changed.')
  }
}
writeFileSync(envPath, envContents, { mode: 0o600 })

if (configuredMongoUri && configuredMongoUri !== localMongoUri && !usesStandaloneLocalMongo) {
  console.log('Keeping the configured MongoDB URI; Docker Compose is not needed for this database.')
  console.log('Local environment is ready. Start the backend with npm run dev.')
  process.exit(0)
}

const composeVersion = spawnSync('docker', ['compose', 'version'], {
  cwd: repoDir,
  stdio: 'inherit',
})
if (composeVersion.error || composeVersion.status !== 0) {
  if (startWindowsMongoService()) process.exit(0)
  console.error('Docker Compose is unavailable. Install/start Docker Desktop (Windows/macOS) or Docker Engine + Compose (Linux), or install MongoDB Server on Windows, then rerun npm run setup.')
  process.exit(1)
}

const database = spawnSync('docker', ['compose', 'up', '-d'], {
  cwd: repoDir,
  stdio: 'inherit',
})
if (database.error || database.status !== 0) {
  if (startWindowsMongoService()) process.exit(0)
  console.error('Could not start the SaveBite MongoDB replica set. Check that Docker is running, then rerun npm run setup.')
  process.exit(1)
}

console.log('Local setup is ready. Start the backend with npm run dev.')
