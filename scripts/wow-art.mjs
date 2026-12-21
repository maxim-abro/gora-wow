// Public WoW Forever artwork from https://worldofwarcraft.blizzard.com/en-us/forever/
// Keep third-party artwork out of Git. The local journal can run offline after setup.
import { access, mkdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { talentCatalog } from './talents.mjs'

const target = fileURLToPath(new URL('../apps/web/public/wow/', import.meta.url))
const artwork = {
  "scene-druid.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blt798ed5d6f4682ae1/5ee3e39c418a3c077bb23779/7XKZFYFEP0MK1457037549952.jpg",
  "portrait-druid.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/bltea68e0ee6cea6b57/5ee3e39b18f34d710497c59f/A63L7JLCCRX61457037549861.png",
  "scene-warrior.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blt54d5579252c664a5/5ee3e475e35f99710ac78ec3/79ERIMWIO8R71457037487361.jpg",
  "portrait-warrior.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blt0832522d9b547a53/5ee3e474d217327180733d15/WBKV55DJH5K41457037487603.png",
  "scene-mage.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blta6f57671066f6ebe/5ee3e44f14a7bc718bab5fa4/35VSGIBOT25W1457037534604.jpg",
  "portrait-mage.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blte2fbb62dd8f59369/6356ffc6f17951383bcfba62/mage-art.png",
  "scene-warlock.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blt5aa3a5a6600613cc/5ee3e8c318f34d710497c5cf/MXE8KIC3809W1457037494415.jpg",
  "portrait-warlock.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blt5966b0c7ee968577/5ee3e8c2a7c560086afc4009/PFZ6V66EDO9R1457037494021.png",
  "scene-priest.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blt0bcabea65cd8a994/5ee78c01d217327180733e41/0BRSTFC5K87G1457037515836.jpg",
  "portrait-priest.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blt099018964a6c16a5/5ee78c01e35f99710ac79039/JTJ38GJ85HYS1457037516092.png",
  "scene-paladin.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blta35617b25001abee/5ee790add217327180733e4d/BP2XEJGR4RCS1457037521611.jpg",
  "portrait-paladin.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/bltd4a13696f25f2dee/5ee790ac63a2d9709383091f/B4ZGRYVOJPMG1457037522384.png",
  "scene-shaman.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blt123e2fe65fcbbb10/5ee79284a9170407eeb4b911/MM7UZ87T6HV71457037502398.jpg",
  "portrait-shaman.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blt3449d556e0726126/5ee79283e8f74907ecce029d/AKCSYJTTPW3R1457037502556.png",
  "scene-hunter.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blt012dc30b425155b5/5ee3e414fc5bec085f1e653f/9FFOWMNEHL4Z1457037542356.jpg",
  "portrait-hunter.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blte9b3a54a09ad5261/5ee3e413a9170407eeb4b779/6A2J0J2L8BJZ1457037543035.png",
  "scene-rogue.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/bltb3e0691ee03e03a9/5ee3e4a5a7c560086afc4003/7XKB19HQLEW61457037509128.jpg",
  "portrait-rogue.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blta8928c12b08cb16e/5ee3e4a4a9170407eeb4b797/8ZSQAA28ZKK01457037509493.png",
  "camp.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/blt4d412035d16da095/6af672ee2d5d9e18597285e6/masthead-art.jpg",
  "mobile.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/blt27ce9eca34bd523d/6af6726b852eba08908435f7/masthead-art-md.jpg",
  "logo.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/blt527dd61848a757c7/6aa3316cad92093ee45628fd/camelot-logo-gamepage.png",
  "paper.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/blt3be5fbbd8ab0160d/6a9bc736f8f1240c84bcb8fd/paper-bg.jpg",
  "leather.jpg": "https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/bltc84f261fbf1df38b/66a95ecef86a4a0858e0ff5b/Pane-dirtLight.jpg",
  "favicon.png": "https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/blt942a6ffaf9fb2807/6aa03a613f72c328e127f534/favicon_48x48.png"
}
const icons = [
  'inv_misc_bag_10',
  'inv_helmet_15',
  'inv_jewelry_necklace_01',
  'inv_shoulder_06',
  'inv_shirt_01',
  'inv_chest_leather_03',
  'inv_belt_03',
  'inv_pants_03',
  'inv_boots_05',
  'inv_bracer_08',
  'inv_gauntlets_05',
  'inv_jewelry_ring_02',
  'inv_jewelry_ring_03',
  'inv_misc_gem_pearl_05',
  'inv_misc_gem_sapphire_02',
  'inv_misc_cape_06',
  'inv_staff_21',
  'inv_shield_04',
  'inv_weapon_bow_07',
  'inv_shirt_guildtabard_01',
  'inv_axe_04',
  'inv_chest_chain_05',
  'inv_boots_01',
  'inv_pants_04',
  'inv_gauntlets_04',
  'inv_misc_questionmark',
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
await mkdir(target, { recursive: true })
try {
  const catalog = await talentCatalog(target)
  for (const tree of Object.values(catalog).flat()) {
    artwork['talents-' + tree.id + '.jpg'] = 'https://wow.zamimg.com/images/wow/talents/backgrounds/classic/' + tree.id + '.jpg'
    for (const node of tree.nodes) icons.push(node.icon)
  }
} catch (error) {
  console.warn('WoW • Справочник талантов • ' + error.message)
}
for (const name of icons) {
  artwork[name + '.jpg'] = 'https://render.worldofwarcraft.com/us/icons/56/' + name + '.jpg'
}


// Zone coordinates use UI map IDs. Classic artwork is keyed by area ID.
// New Forever areas and world overviews come from the Forever atlas.
const areas = [14,215,17,null,null,36,45,3,4,85,130,28,139,267,47,1,51,46,12,41,10,38,44,33,8,40,11,141,148,331,400,406,405,357,15,440,16,361,490,493,1377,618,1519,1637,1537,1638,1657,1497]
areas.forEach((area, index) => {
  if (area) artwork['zone-' + (1411 + index) + '.jpg'] = 'https://wow.zamimg.com/images/wow/classic/maps/ruru/original/' + area + '.jpg'
})
for (const map of [947, 1414, 1415, 2482, 2521, 2548, 2652]) {
  artwork['zone-' + map + '.webp'] = 'https://x1x.tw/wow/static/map/' + map + '.webp'
}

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
