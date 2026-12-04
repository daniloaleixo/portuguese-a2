import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT_FILES = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'icon.svg']

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name)
    return e.isDirectory() ? walk(full) : [full]
  })
}

// Pure list-and-hash logic: '/', every file under _next/static, manifest and icons. Never audio.
// The build id hashes each URL's name and file content ('/' is index.html).
export function buildPrecache(outDir: string): { urls: string[]; buildId: string } {
  const urls = ['/']
  const staticDir = path.join(outDir, '_next', 'static')
  if (fs.existsSync(staticDir)) {
    for (const f of walk(staticDir)) urls.push('/' + path.relative(outDir, f).split(path.sep).join('/'))
  }
  for (const f of ROOT_FILES) if (fs.existsSync(path.join(outDir, f))) urls.push('/' + f)
  urls.sort()
  // Hash names and contents, so a file rebuilt under the same name still changes the build id.
  const hash = crypto.createHash('sha1')
  for (const url of urls) {
    hash.update(url + '\n')
    const file = path.join(outDir, url === '/' ? 'index.html' : url.slice(1))
    if (fs.existsSync(file)) hash.update(fs.readFileSync(file))
    hash.update('\n')
  }
  const buildId = hash.digest('hex').slice(0, 10)
  return { urls, buildId }
}

// Writes outDir/sw.js from the template with the two placeholders replaced.
export function writeServiceWorker(outDir: string, templatePath: string): { urls: string[]; buildId: string } {
  const result = buildPrecache(outDir)
  const source = fs
    .readFileSync(templatePath, 'utf8')
    .replace('self.__PRECACHE', () => JSON.stringify(result.urls))
    .replace('self.__BUILD_ID', () => JSON.stringify(result.buildId))
  fs.writeFileSync(path.join(outDir, 'sw.js'), source)
  return result
}

if (process.argv[1]?.endsWith('sw-manifest.ts')) {
  const root = path.resolve(__dirname, '..')
  const { urls, buildId } = writeServiceWorker(path.join(root, 'out'), path.join(root, 'public', 'sw.js'))
  console.log(`sw.js: build ${buildId}, ${urls.length} precache URLs`)
}
