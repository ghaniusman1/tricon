const BRAND_ICON_MAP = [
  [/facebook|fb\.com/i, 'fa-brands fa-facebook-f'],
  [/instagram|instagr\.am/i, 'fa-brands fa-instagram'],
  [/twitter|x\.com|^x$/i, 'fa-brands fa-x-twitter'],
  [/youtube|youtu\.be/i, 'fa-brands fa-youtube'],
  [/tiktok/i, 'fa-brands fa-tiktok'],
  [/linkedin/i, 'fa-brands fa-linkedin-in'],
  [/pinterest/i, 'fa-brands fa-pinterest-p'],
  [/whatsapp|wa\.me/i, 'fa-brands fa-whatsapp'],
  [/telegram|t\.me/i, 'fa-brands fa-telegram'],
  [/snapchat/i, 'fa-brands fa-snapchat'],
  [/discord/i, 'fa-brands fa-discord'],
  [/threads/i, 'fa-brands fa-threads'],
  [/reddit/i, 'fa-brands fa-reddit-alien'],
  [/github/i, 'fa-brands fa-github'],
  [/twitch/i, 'fa-brands fa-twitch'],
]

export function resolveSocialIconClass(item) {
  const rawIcon = (item?.icon || '').trim()
  if (rawIcon.startsWith('fa-')) return rawIcon
  const hay = `${item?.name || ''} ${item?.url || ''} ${rawIcon}`
  for (const [re, cls] of BRAND_ICON_MAP) {
    if (re.test(hay)) return cls
  }
  return 'fa-solid fa-globe'
}
