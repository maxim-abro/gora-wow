import { copyFile, mkdir, readFile, readdir, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(process.env.GORA_WOW_DIR || '/Applications/World of Warcraft/_forever_')
const addons = join(root, 'Interface', 'AddOns')
if (!(await stat(addons)).isDirectory()) throw Error('Укажите GORA_WOW_DIR для клиента Forever')
const name = 'GoraChronicle'
const target = join(addons, name)
const source = fileURLToPath(new URL('../apps/addon/' + name, import.meta.url))
const files = (await readdir(source)).filter(f => /\.(toc|lua)$/.test(f))
try {
  await mkdir(target)
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  const toc = await readFile(join(target, name + '.toc'), 'utf8')
  if (!toc.includes('## SavedVariables: GoraChronicleDB')) throw Error('Папка уже занята другим аддоном')
}
for (const file of files) await copyFile(join(source, file), join(target, file))
console.log('GORA Chronicle установлен в', target)
