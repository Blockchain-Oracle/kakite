// What a box in a form is for, by the words beside it: "Postcode *", "Vorname", "Mobile number (optional)". The names of saved texts are read the same way: "my address".
// Only a whole label counts. "Emergency contact name" and "Name on card" aren't somebody's own name, and one box too few is better than a wrong one.

export const KINDS = [
  'name',
  'given',
  'family',
  'email',
  'phone',
  'address',
  'street',
  'house',
  'line2',
  'postcode',
  'city',
  'region',
  'country',
  'birthday',
  'company',
] as const
export type Kind = (typeof KINDS)[number]

/** English first, and then how forms say it in German, French, Spanish, Italian, Portuguese and Dutch. Without accents. */
const SAID: Record<Kind, string> = {
  name: '(?:full|legal|complete|first and last|first last) name|names?|name and surname|first name and (?:surname|last name)|vor und nachname|vollstandiger name|nom complet|nom et prenom|prenom et nom|nombre completo|nombre y apellidos?|nome completo|nome e cognome|naam|volledige naam',
  given: '(?:first|given|fore|christian) ?names?|vorname|prenom|nombre|nome|voornaam',
  family:
    '(?:last|family|sur) ?names?|nachname|familienname|nom(?: de famille)?|apellidos?|cognome|sobrenome|achternaam',
  email:
    'e ?mail(?: ?(?:address|id|adresse|adres))?|mail address|adresse (?:e ?mail|mail|electronique)|courriel|correo(?: electronico)?|direccion de correo(?: electronico)?|indirizzo e ?mail|endereco de e ?mail',
  phone:
    '(?:(?:mobile|cell|home|daytime|primary|contact) ?)?(?:tele)?phone(?: ?(?:number|no|nr))?|(?:mobile|cell|contact)(?: (?:number|no))?|tel(?: ?(?:number|no|nr))?|telefon(?:nummer)?|handy(?:nummer)?|mobil(?:nummer|telefon)?|(?:numero de )?(?:telephone|portable)(?: portable)?|(?:numero di |numero de |n )?(?:telefono|telefone)(?: movil)?|movil|celular|cellulare|telemovel|telefoon(?:nummer)?',
  address:
    '(?:(?:home|postal|mailing|residential|current|street|full|private|shipping|delivery|billing) )?address|anschrift|adresse(?: postale)?|direccion|domicilio|indirizzo|morada|endereco|adres',
  street:
    'street(?: name)?|street address(?: line)? ?1|address(?: line)? ?(?:1|one)|street (?:and|name and) (?:house )?(?:number|no)|(?:house )?(?:number|no) and street(?: name)?|strasse|strasse (?:und )?(?:haus)?(?:nr|nummer)|rue|numero et (?:nom de )?rue|calle(?: y numero)?|via(?: e numero civico)?|rua|straat(?:naam)?|straat en huisnummer',
  house: '(?:house|building|street) ?(?:number|no|nr)|hausnummer|haus ?nr|numero de rue|numero civico|huisnummer',
  line2:
    '(?:street )?address(?: line)? ?(?:2|two)|(?:apt|apartment|suite|unit|flat|floor|building)(?:(?: | or )(?:apt|apartment|suite|unit|flat|floor|building|number|no|etc))*|adresszusatz|complement d ?adresse|complemento|toevoeging',
  postcode:
    '(?:post|postal|zip) ?codes?|zip|plz|postleitzahl|(?:code|codigo) postal|cap|cep|eircode|postnummer|zip 5(?: digits)?|5 digit zip(?: code)?',
  city: 'city|town|town or city|city or town|village|ort|stadt|wohnort|ville|ciudad|localidad|poblacion|citta|comune|cidade|(?:woon)?plaats',
  region: 'state|province|state (?:or )?province|county|region|bundesland|departement|provincia|estado|provincie',
  country: 'country(?: name)?|country(?: or)? region|land|pays|pais|paese|country of residence',
  birthday:
    'date of birth|birth ?da(?:te|y)|d ?o ?b|geburtsdatum|geburtstag|date de naissance|fecha de nacimiento|data di nascita|data de nascimento|geboortedatum',
  company:
    'company(?: name)?|organi[sz]ation(?: name)?|business(?: name)?|employer|firma|entreprise|societe|empresa|azienda|bedrijf(?:snaam)?',
}
const WHOLE = KINDS.map((kind) => [kind, new RegExp(`^(?:${SAID[kind]})$`)] as const)

const IS_NEEDED = /\*|\b(?:required|mandatory|pflichtfeld|obligatoire|obligatori[oa]|verplicht)\b/i,
  /** "Phone, if you like" */
  IS_OPTIONAL =
    /\b(?:optional|not required|if you like|if you want|if any|if applicable|if different|freiwillig|facultati[fv][oa]?|opcional|optioneel|facoltativo)\b/i,
  /** Said once more, to be sure: "Confirm your email". */
  ONCE_MORE =
    /^(?:(?:please )?(?:confirm|repeat|re ?enter|retype|verify)) | (?:again|confirmation|bestatigen|wiederholen)$/,
  /** "DD/MM/YYYY" */ HOW_WRITTEN = /\b[dmy]{1,4}(?:[/.-][dmy]{1,4}){1,2}\b/g,
  /** What only asks for it, and says nothing about what it is. */
  ASKS =
    /^(?:(?:please|enter|type|add|provide|what is|whats|what s|insert|bitte|geben sie|ihre?|deine?|votre|tu|su|your|my|the|uw|a|an)\s+)+/

/** Small letters and single spaces, without accents, stars, or anything in brackets. */
const bare = (label: string) =>
  label
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll('ß', 'ss')
    .replaceAll(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replaceAll(HOW_WRITTEN, ' ')
    .replaceAll(new RegExp(IS_NEEDED, 'gi'), ' ')
    .replaceAll(new RegExp(IS_OPTIONAL, 'gi'), ' ')
    // "Name as it stands in your passport", "Phone, e.g. 07700 900142"
    .replace(
      /[,:;–—-]?\s*\b(?:e\.?g\b|for example|such as|as (?:it |shown|written|in|on|stated)|format|z\.? ?b\.?).*$/,
      ' ',
    )
    .replaceAll(/[^\p{L}\p{N}/&,+|]+/gu, ' ')
    .trim()

const whole = (words: string) => WHOLE.find(([, is]) => is.test(words))?.[0]
/** What it's for, or nothing when that isn't certain. */
export function kindOf(label: string): Kind | undefined {
  const its = bare(label).replace(ONCE_MORE, '').replace(ASKS, '').trim(),
    plain = its
      .replaceAll(/[/&,+|]+/g, ' ')
      .replaceAll(/\s+/g, ' ')
      .trim(),
    one = whole(plain)
  if (one || !plain) return one
  // "ZIP/Postal code", "City, town or village": different words for the same thing.
  const [first, ...rest] = its
    .split(/\s*[/,|]\s*|\s+or\s+/)
    .filter(Boolean)
    .map((part) => whole(part.trim()))
  return first && rest.every((other) => other === first) ? first : undefined
}
export const isNeeded = (label: string) => IS_NEEDED.test(label) && !/\bnot required\b/i.test(label)
/** They say so themselves, or it's something most people don't have. */
export const isOptional = (label: string, kind = kindOf(label)) =>
  IS_OPTIONAL.test(label) ||
  (!isNeeded(label) &&
    (kind === 'line2' || kind === 'company' || /\b(?:middle (?:name|initial)|nickname|fax|title)\b/i.test(label)))

/** What a label and the name of a saved text have to share when it's none of the kinds above: "Library number" and "my library number". */
export const nameOf = (label: string) =>
  bare(label)
    .replace(ASKS, '')
    .replaceAll(/[/&,+|\s]+/g, ' ')
    .trim()
export const isOnceMore = (label: string) => ONCE_MORE.test(bare(label).trim())
