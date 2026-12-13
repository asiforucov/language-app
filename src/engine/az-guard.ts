export type AzRule =
  'placeholder-suffix' | 'turkish-form' | 'dash' | 'script' | 'ordinal-on-number';

export interface AzIssue {
  rule: AzRule;
  match: string;
}

const TURKISH_FORMS = new Set([
  'çok',
  'için',
  'değil',
  'evet',
  'hayır',
  'lütfen',
  'teşekkür',
  'teşekkürler',
  'olarak',
  'şimdi',
  'bugün',
  'güzel',
  'döngü',
  'örnek',
  'sayfa',
  'ayar',
  'ayarlar',
  'hesap',
  'kullanıcı',
  'ilişki',
  'uyarı',
  'bildirim',
  'ücretsiz',
  'abonelik',
  'iptal',
  'ödeme',
  'kaydet',
  'şifre',
  'cevap',
  'soru',
  'kısa',
  'küçük',
  'büyük',
  'birlikte',
  'yardım',
  'arkadaş',
  'uygulama',
  'bağlantı',
  'kapat',
  'devam',
  'sonraki',
  'önceki',
  'anlamak',
  'yapmak',
  'başlangıç',
  'fiyat',
  'indirim',
  'çünkü',
  'nasıl',
  'neden',
  'nerede',
  'biraz',
  'gibi',
  'kadar',
  'hiç',
  've',
]);

const EM_DASH = String.fromCharCode(0x2014);
const EN_DASH = String.fromCharCode(0x2013);
const KNOWN_PHRASES = /təcili yardım/g;
const PLACEHOLDER_SUFFIX = /\{[a-zA-Z0-9_.]+\}(?:-|[a-zA-ZəƏıİöÖüÜçÇşŞğĞ])/g;
const CYRILLIC = /\p{Script=Cyrillic}+/gu;
const EDGE_APOSTROPHES = /^['\u2019]+|['\u2019]+$/g;

export function checkAz(text: string, allow: readonly string[] = []): AzIssue[] {
  const issues: AzIssue[] = [];
  const allowed = new Set(allow.map((word) => word.toLocaleLowerCase('az')));

  for (const match of text.matchAll(PLACEHOLDER_SUFFIX)) {
    issues.push({ rule: 'placeholder-suffix', match: match[0] });
  }
  for (const match of text.matchAll(CYRILLIC)) {
    issues.push({ rule: 'script', match: match[0] });
  }
  if (text.includes(EM_DASH)) issues.push({ rule: 'dash', match: EM_DASH });
  if (text.includes(EN_DASH)) issues.push({ rule: 'dash', match: EN_DASH });

  const scanned = text.toLocaleLowerCase('az').replace(KNOWN_PHRASES, ' ');
  for (const piece of scanned.split(/[^\p{L}'\u2019-]+/u)) {
    const token = piece.replace(EDGE_APOSTROPHES, '');
    if (token === '' || /['\u2019]/.test(token)) continue;
    if (TURKISH_FORMS.has(token) && !allowed.has(token)) {
      issues.push({ rule: 'turkish-form', match: token });
    }
  }
  return issues;
}
