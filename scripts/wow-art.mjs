// Public WoW Forever artwork from https://worldofwarcraft.blizzard.com/en-us/forever/
// Keep third-party artwork out of Git. The local journal can run offline after setup.
import { access, mkdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const target = fileURLToPath(new URL('../apps/web/public/wow/', import.meta.url))
const artwork = {
  "camp.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/blt4d412035d16da095/6af672ee2d5d9e18597285e6/masthead-art.jpg",
  "mobile.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/blt27ce9eca34bd523d/6af6726b852eba08908435f7/masthead-art-md.jpg",
  "logo.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/blt527dd61848a757c7/6aa3316cad92093ee45628fd/camelot-logo-gamepage.png",
  "paper.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/blt3be5fbbd8ab0160d/6a9bc736f8f1240c84bcb8fd/paper-bg.jpg",
  "leather.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/bltc84f261fbf1df38b/66a95ecef86a4a0858e0ff5b/Pane-dirtLight.jpg",
  "favicon.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/blt942a6ffaf9fb2807/6aa03a613f72c328e127f534/favicon_48x48.png"
}
const icons = [
  'classicon_druid',
  'classicon_warrior',
  'classicon_priest',
  'classicon_mage',
  'classicon_rogue',
  'classicon_shaman',
  'classicon_warlock',
  'classicon_hunter',
  'classicon_paladin',
  'inv_misc_book_07',
  'inv_scroll_03',
  'inv_misc_map_01',
  'inv_misc_pocketwatch_01',
  'inv_misc_spyglass_03',
  'inv_misc_rune_01',
  'inv_misc_bone_skull_01',
  'achievement_dungeon_uldaman',
  'ability_dualwield',
  'ability_creature_cursed_02',
  'spell_magic_featherfall',
  'achievement_guildperk_fasttrack',
  'achievement_quests_completed_08',
]
for (const name of icons) {
  artwork[name + '.jpg'] = 'https://render.worldofwarcraft.com/us/icons/56/' + name + '.jpg'
}

await mkdir(target, { recursive: true })
async function cache([name, url]) {
  const file = join(target, name)
  try {
    await access(file)
    return
  } catch { /* First install */ }

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) })
    if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) {
      throw new Error('HTTP ' + response.status)
    }
    const bytes = Buffer.from(await response.arrayBuffer())
    if (bytes.length < 128) throw new Error('empty image')
    await writeFile(file + '.tmp', bytes)
    await rename(file + '.tmp', file)
  } catch (error) {
    console.warn('WoW • ' + name + ' · ' + error.message)
  }
}

const items = Object.entries(artwork)
for (let i = 0; i < items.length; i += 6) {
  await Promise.all(items.slice(i, i + 6).map(cache))
}
