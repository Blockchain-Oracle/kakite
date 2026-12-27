import type { FilmName } from './films'

export const SPOKEN_FILM: FilmName = 'dinner'

type Spoken = { id: string; name: string; text: string; dir?: 'rtl' }

/** One signed sentence in the languages Sign-Speak writes. Its own translations, as they came back on 2026-12-26. */
export const SPOKEN = [
  { id: 'es', name: 'Español', text: 'Voy a cenar con mi madre el sábado.' },
  { id: 'ja', name: '日本語', text: '私は土曜日に母と夕食を食べます。' },
  { id: 'fr', name: 'Français', text: 'Je vais dîner avec ma mère samedi.' },
  { id: 'ar', name: 'العربية', text: 'سأتناول العشاء مع والدتي يوم السبت.', dir: 'rtl' },
  { id: 'pt', name: 'Português', text: 'Vou jantar com minha mãe no sábado.' },
  { id: 'ko', name: '한국어', text: '토요일에 엄마랑 저녁을 먹어요.' },
  { id: 'sw', name: 'Kiswahili', text: 'Ninakula chakula cha jioni na mama yangu Jumamosi.' },
  { id: 'hi', name: 'हिन्दी', text: 'मैं शनिवार को अपनी मां के साथ डिनर कर रहा हूं।' },
  { id: 'de', name: 'Deutsch', text: 'Ich esse am Samstag mit meiner Mutter zu Abend.' },
  { id: 'zh', name: '中文', text: '星期六我要和妈妈共进晚餐。' },
  { id: 'ha', name: 'Hausa', text: 'Ina cin abincin dare tare da mahaifiyata ranar Asabar.' },
  { id: 'vi', name: 'Tiếng Việt', text: 'Tôi sẽ ăn tối với mẹ vào thứ bảy.' },
  { id: 'it', name: 'Italiano', text: 'Sabato vado a cena con mia madre.' },
  { id: 'ru', name: 'Русский', text: 'В субботу я ужинаю с матерью.' },
  { id: 'tl', name: 'Tagalog', text: 'Naghahapunan ako kasama ang aking ina sa Sabado.' },
] as const satisfies Spoken[]