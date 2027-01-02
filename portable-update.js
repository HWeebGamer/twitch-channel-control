const { createHash, randomUUID } = require("node:crypto");
const { promises: fs } = require("node:fs");
const { pipeline } = require("node:stream/promises");
const { spawn } = require("node:child_process");
const path = require("node:path");

function selectPortable(release, current) {
  const version = release.tag_name.replace(/^v/, "");
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error("Invalid release version.");
  const installed = current.split(".").map(Number);
  const difference = version.split(".").map((v, i) => Number(v) - installed[i]).find(n => n !== 0);
  if (!(difference > 0)) return null;
  const asset = release.assets.find(item => /^Twitch[.-]Channel[.-]Control[.-]Portable\.exe$/i.test(item.name));
  if (!asset || !/^sha256:[a-f0-9]{64}$/i.test(asset.digest) || !Number.isSafeInteger(asset.size) || asset.size <= 0)
    throw Error("Portable release or its checksum is missing. Try again later.");
  return { version, name: asset.name, size: asset.size, hash: asset.digest.slice(7).toLowerCase() };
}

async function downloadPortable(repository, target, asset, progress) {
  const url = `https://github.com/${repository}/releases/download/v${asset.version}/${asset.name}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(600000) });
  if (!response.ok || !response.url.startsWith("https://")) throw Error("Portable download failed: HTTP " + response.status);
  const source = path.join(path.dirname(target), ".tcc-" + randomUUID() + ".tmp");
  const hash = createHash("sha256");
  let bytes = 0, previous = -1;
  const file = await fs.open(source, "wx");
  try {
    await pipeline(response.body, async function* (chunks) {
      for await (const chunk of chunks) {
        bytes += chunk.length;
        if (bytes > asset.size) throw Error("Unexpected update size.");
        hash.update(chunk);
        const percent = Math.floor(bytes * 100 / asset.size);
        if (percent !== previous) progress(previous = percent);
        yield chunk;
      }
    }, file.createWriteStream());
    if (bytes !== asset.size || hash.digest("hex") !== asset.hash) throw Error("Update verification failed.");
    return source;
  } catch (error) {
    await file.close();
    await fs.rm(source, { force: true });
    throw error;
  }
}

// The portable launcher stays locked until its extracted Electron child exits.
// Wait outside the extraction directory, then replace on the same volume.
const helper = `
$ErrorActionPreference = 'Stop'
$env:PSModulePath = Join-Path $PSHOME 'Modules'
$file = $env:TCC_FILE
$next = $env:TCC_NEXT
$backup = $next + '.bak'
function Check-Download {
  if ((Get-FileHash -LiteralPath $next -Algorithm SHA256).Hash -ne $env:TCC_HASH) { throw 'Checksum mismatch' }
}
Check-Download
[IO.File]::WriteAllText($next + '.ready', 'ready')
for ($i = 0; $i -lt 300; $i++) {
  if (!(Get-Process -Id ([int]$env:TCC_PID) -ErrorAction SilentlyContinue)) { break }
  if ($i -eq 299) { exit 1 }
  [Threading.Thread]::Sleep(200)
}
try {
  Check-Download
  for ($i = 0; $i -lt 100; $i++) {
    try { [IO.File]::Replace($next, $file, $backup); break }
    catch { if ($i -eq 99) { throw }; Start-Sleep -Milliseconds 300 }
  }
  Start-Process -FilePath $file
  Remove-Item -LiteralPath $backup -ErrorAction SilentlyContinue
} catch {
  if (Test-Path -LiteralPath $backup) { [IO.File]::Copy($backup, $file, $true) }
  Add-Type -AssemblyName PresentationFramework
  [System.Windows.MessageBox]::Show('Update failed. Close all copies and retry. ' + $_.Exception.Message)
  Start-Process -FilePath $file
} finally { Remove-Item -LiteralPath $next -ErrorAction SilentlyContinue }
`;

function scheduleInstall(target, source, hash) {
  return new Promise((resolve, reject) => {
    const child = spawn(path.join(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe"),
      ["-NoProfile", "-NonInteractive", "-Command",
        "Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -WindowStyle Hidden -ArgumentList '-NoProfile -NonInteractive -Command & { " + helper.trim().replaceAll("'", "''") + " }' -Wait"], {
        cwd: path.dirname(target), windowsHide: true, stdio: "ignore",
        env: { ...process.env, TCC_PID: String(process.pid), TCC_FILE: target, TCC_NEXT: source, TCC_HASH: hash }
      });
    const marker = source + ".ready";
    const timeout = setTimeout(() => child.kill(), 30000);
    function cleanup() {
      clearTimeout(timeout);
      clearInterval(poll);
    }
    const poll = setInterval(async () => {
      try {
        if (await fs.readFile(marker, "utf8") !== "ready") return;
        await fs.unlink(marker);
        cleanup();
        child.unref();
        resolve();
      } catch { /* Wait for the helper to finish verification. */ }
    }, 150);
    child.once("error", reject);
    child.once("close", () => {
      cleanup();
      reject(Error("Windows could not prepare the portable update. Please retry."));
    });
  });
}

module.exports = { selectPortable, downloadPortable, scheduleInstall };
