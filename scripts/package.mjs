// `npm run package [-- --smoke-test]`: builds the portable Windows app.
//   release/ZE Browser/                     portable folder (Start.bat, Update.bat, app/, README.txt)
//   release/ZE-Browser-<version>-portable-win-x64.zip
// Personal data is never part of the package: the app creates "data/" next to "app/" at first start.
import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const NAME = 'ZE Browser'
const version = JSON.parse(readFileSync('package.json', 'utf8')).version
const run = (command) => execSync(command, { stdio: 'inherit' })

for (const folder of ['dist', 'release']) rmSync(folder, { recursive: true, force: true })
run('npx electron-vite build')
run('npx electron-builder --win dir --x64 --publish never')

const unpacked = join('dist', 'win-unpacked')
if (!existsSync(join(unpacked, `${NAME}.exe`))) throw new Error(`${NAME}.exe was not built`)
const portable = join('release', NAME)
mkdirSync(portable, { recursive: true })
cpSync(unpacked, join(portable, 'app'), { recursive: true })
cpSync(join('resources', 'portable'), portable, { recursive: true })
writeFileSync(join(portable, 'VERSION.txt'), `${version}\n`)

const zip = join('release', `ZE-Browser-${version}-portable-win-x64.zip`)
run(`tar.exe -a -c -f "${zip}" -C release "${NAME}"`)
const megabytes = (statSync(zip).size / 1024 / 1024).toFixed(1)

if (process.argv.includes('--smoke-test')) run(`node scripts/smoke-portable.mjs "${zip}"`)

console.log(`\nPortable app:  ${resolve(portable)}`)
console.log(`ZIP (${megabytes} MB): ${resolve(zip)}`)
console.log('Start it with Start.bat in the portable folder.')
