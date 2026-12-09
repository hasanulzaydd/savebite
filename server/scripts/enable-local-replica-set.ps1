$ErrorActionPreference = 'Stop'

# Elevate only when needed so the script can be started from a normal PowerShell window.
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = [Security.Principal.WindowsPrincipal]::new($identity)
$isAdministrator = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdministrator) {
  $quotedScriptPath = '"' + $PSCommandPath + '"'
  try {
    $elevatedProcess = Start-Process -FilePath 'powershell.exe' `
      -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File $quotedScriptPath" `
      -Verb RunAs -Wait -PassThru
  } catch {
    throw 'Administrator approval was cancelled or unavailable. No MongoDB settings were changed.'
  }
  if ($elevatedProcess.ExitCode -ne 0) {
    throw "The elevated setup failed with exit code $($elevatedProcess.ExitCode). Review its PowerShell window."
  }
  exit 0
}

$serviceName = 'MongoDB'
$serverDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$envPath = Join-Path $serverDir '.env'
$replicaSetName = 'rs0'

$serviceInfo = Get-CimInstance Win32_Service -Filter "Name='$serviceName'"
if (-not $serviceInfo) {
  throw "The $serviceName Windows service was not found. Install Docker Compose or MongoDB Server first."
}

$configPathMatch = [regex]::Match(
  $serviceInfo.PathName,
  '(?:--config|-f)\s+(?:"(?<quoted>[^"]+)"|(?<plain>\S+))'
)
if (-not $configPathMatch.Success) {
  throw "The $serviceName service command does not specify a mongod config file. No changes were made."
}
$configPath = if ($configPathMatch.Groups['quoted'].Success) {
  $configPathMatch.Groups['quoted'].Value
} else {
  $configPathMatch.Groups['plain'].Value
}

if (-not (Test-Path $configPath)) {
  throw "MongoDB config was not found at $configPath"
}
if (-not (Test-Path $envPath)) {
  throw "Create $envPath and set its local MONGODB_URI before running this script."
}

$envLines = [System.IO.File]::ReadAllLines($envPath)
$uriLineIndexes = @(
  for ($index = 0; $index -lt $envLines.Length; $index++) {
    if ($envLines[$index] -match '^\s*MONGODB_URI=(.*)$') {
      $index
    }
  }
)
if ($uriLineIndexes.Count -ne 1) {
  throw 'server\.env must contain exactly one MONGODB_URI line. No changes were made.'
}

$uriLineIndex = $uriLineIndexes[0]
$null = $envLines[$uriLineIndex] -match '^\s*MONGODB_URI=(.*)$'
$currentUri = $Matches[1].Trim().Trim('"').Trim("'")
try {
  $parsedUri = [uri]$currentUri
} catch {
  throw 'MONGODB_URI is not a valid URI. No changes were made.'
}

$databaseName = $parsedUri.AbsolutePath.Trim('/')
if ($parsedUri.Scheme -ne 'mongodb' -or
    $parsedUri.Host -notin @('127.0.0.1', 'localhost') -or
    $parsedUri.Port -ne 27017 -or
    $databaseName -ne 'savebite') {
  throw 'This script only configures the local savebite database at 127.0.0.1:27017. No changes were made.'
}

$configText = [System.IO.File]::ReadAllText($configPath)
$replicationHeaders = [regex]::Matches($configText, '(?m)^replication:\s*$')
$replicaSetEntries = [regex]::Matches($configText, '(?m)^\s+replSetName:\s*(?<name>[^\s#]+)\s*(?:#.*)?$')
$configChanged = $false

if ($replicaSetEntries.Count -gt 0) {
  if ($replicaSetEntries.Count -ne 1 -or $replicaSetEntries[0].Groups['name'].Value -ne $replicaSetName) {
    throw 'MongoDB already has a conflicting replica-set setting. No changes were made.'
  }
  if ($replicationHeaders.Count -ne 1) {
    throw 'The existing replica-set setting is not under one replication section. No changes were made.'
  }
} elseif ($replicationHeaders.Count -gt 1) {
  throw 'MongoDB config has multiple replication sections. No changes were made.'
} elseif ($replicationHeaders.Count -eq 1) {
  $configText = [regex]::Replace(
    $configText,
    '(?m)^replication:\s*$',
    "replication:`r`n  replSetName: $replicaSetName",
    1
  )
  $configChanged = $true
} else {
  $configText = $configText.TrimEnd() + "`r`n`r`nreplication:`r`n  replSetName: $replicaSetName`r`n"
  $configChanged = $true
}

$encoding = New-Object System.Text.UTF8Encoding -ArgumentList $false
if ($configChanged) {
  $backupPath = "$configPath.bak.$(Get-Date -Format 'yyyyMMdd-HHmmss')"
  Copy-Item -LiteralPath $configPath -Destination $backupPath
  [System.IO.File]::WriteAllText($configPath, $configText, $encoding)
  Write-Output "Backed up MongoDB config to $backupPath"
}

if ($configChanged -or $serviceInfo.State -ne 'Running') {
  Restart-Service -Name $serviceName -Force
  (Get-Service -Name $serviceName).WaitForStatus(
    [System.ServiceProcess.ServiceControllerStatus]::Running,
    [TimeSpan]::FromSeconds(60)
  )
}

$nodeScript = @'
import { MongoClient } from 'mongodb'

const directClient = new MongoClient('mongodb://127.0.0.1:27017/admin?directConnection=true', {
  serverSelectionTimeoutMS: 30000,
})
try {
  await directClient.connect()
  const admin = directClient.db('admin')
  let initialized = true
  try {
    await admin.command({ replSetGetStatus: 1 })
  } catch (error) {
    if (error.code !== 94 && error.codeName !== 'NotYetInitialized') throw error
    initialized = false
  }
  if (!initialized) {
    await admin.command({
      replSetInitiate: {
        _id: 'rs0',
        members: [{ _id: 0, host: '127.0.0.1:27017' }],
      },
    })
    console.log('Initiated the local rs0 replica set.')
  } else {
    console.log('The local replica set is already initialized.')
  }
} finally {
  await directClient.close()
}

const appUri = 'mongodb://127.0.0.1:27017/savebite?replicaSet=rs0'
const client = new MongoClient(appUri, { serverSelectionTimeoutMS: 30000 })
await client.connect()
try {
  const admin = client.db('admin')
  const deadline = Date.now() + 60000
  let hello
  do {
    hello = await admin.command({ hello: 1 })
    if (hello.setName === 'rs0' && hello.isWritablePrimary) break
    await new Promise((resolve) => setTimeout(resolve, 1000))
  } while (Date.now() < deadline)
  if (hello.setName !== 'rs0' || !hello.isWritablePrimary) {
    throw new Error('The local replica set did not elect a primary within 60 seconds.')
  }

  const db = client.db('savebite')
  const collectionName = `__savebite_transaction_check_${Date.now()}`
  await db.createCollection(collectionName)
  try {
    const session = client.startSession()
    try {
      await session.withTransaction(async () => {
        await db.collection(collectionName).insertOne({ _id: 'probe' }, { session })
        await db.collection(collectionName).deleteOne({ _id: 'probe' }, { session })
      })
    } finally {
      await session.endSession()
    }
    console.log('Transaction check passed; no test document was retained.')
  } finally {
    await db.dropCollection(collectionName)
  }
} finally {
  await client.close()
}
'@

Push-Location $serverDir
try {
  $nodeScript | & node --input-type=module
  if ($LASTEXITCODE -ne 0) {
    throw 'Replica-set initialization or transaction verification failed. Review the error above and rerun this script.'
  }
} finally {
  Pop-Location
}

$uriParts = $currentUri -split '\?', 2
$options = @()
if ($uriParts.Count -gt 1) {
  $options = @($uriParts[1] -split '&' | Where-Object { $_ -and $_ -notmatch '^replicaSet=' })
}
$options += "replicaSet=$replicaSetName"
$updatedUri = "$($uriParts[0])?$($options -join '&')"
$envLines[$uriLineIndex] = "MONGODB_URI=$updatedUri"
[System.IO.File]::WriteAllLines($envPath, [string[]]$envLines, $encoding)

Write-Output 'Local MongoDB replica set rs0 is ready and transactions are verified.'
Write-Output 'Restart the SaveBite server so it reloads server\.env.'
