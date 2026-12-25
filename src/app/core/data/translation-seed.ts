import { addDays } from '../dates';
import type { HelpCentre, Language, Property, Translation, VenueEvent } from '../models';
import { sourceTexts } from './translations';

/**
 * Sample wording for the demo. Someone who speaks the language must check it before real guests
 * read it. The last part says whether it is approved, waits, or was written for older English.
 */
const SAMPLES: [string, Language, string, 'approved' | 'waiting' | 'old'][] = [
  [
    'property/marina/description',
    'hi',
    'मरीन ड्राइव पर पानी के किनारे 20 कमरों का होटल, जिसमें समुद्र दिखने वाले सुइट, एक पूल और दिन भर खुला रेस्तराँ है। फ़ोर्ट कोच्चि नाव से थोड़ी ही दूर है।',
    'approved',
  ],
  [
    'property/marina/description',
    'ml',
    'മറൈൻ ഡ്രൈവിൽ കായലോരത്തുള്ള, 20 മുറികളുള്ള ഹോട്ടൽ. കടൽ കാണാവുന്ന സ്യൂട്ടുകളും നീന്തൽക്കുളവും ദിവസം മുഴുവൻ തുറന്നിരിക്കുന്ന റെസ്റ്റോറന്റും ഇവിടെയുണ്ട്. ഫോർട്ട് കൊച്ചിയിലേക്ക് ബോട്ടിൽ അൽപ്പദൂരം മാത്രം.',
    'approved',
  ],
  ['property/marina/directions', 'hi', 'शनमुगम रोड से अंदर आएँ। पार्किंग मुख्य इमारत के पीछे है।', 'approved'],
  [
    'property/marina/directions',
    'ml',
    'ഷൺമുഖം റോഡിൽ നിന്ന് പ്രവേശിക്കുക. പാർക്കിങ് പ്രധാന കെട്ടിടത്തിന്റെ പിന്നിലാണ്.',
    'waiting',
  ],
  [
    'property/courtyard/description',
    'hi',
    'कौडियार में पेड़-पौधों वाले आँगन के चारों ओर बना एक पारिवारिक घर।',
    'old',
  ],
  [
    'property/amber/description',
    'ml',
    'ഊഷ്മളമായ അന്തരീക്ഷത്തിൽ, കൈകൊണ്ടുണ്ടാക്കിയ പാസ്തയും സീസണിനൊത്ത ചെറുവിഭവങ്ങളും തിരഞ്ഞെടുത്ത വൈനുകളും അടങ്ങുന്ന ഇറ്റാലിയൻ മെനു.',
    'waiting',
  ],
  [
    'event/event-strings/description',
    'hi',
    'मलयालम इंडी और लोक संगीत की एक शाम, 12 कलाकारों के तार-वाद्य दल और नए एल्बम के गीतों के साथ।',
    'waiting',
  ],
  ['help/h-1/question', 'hi', 'मुझे कैसे पता चलेगा कि मेरी बुकिंग पक्की हो गई है?', 'approved'],
  ['help/h-1/question', 'ml', 'എന്റെ ബുക്കിങ് ഉറപ്പായെന്ന് എങ്ങനെ അറിയാം?', 'approved'],
  [
    'help/h-1/answer',
    'hi',
    'आपको बुकिंग कोड और QR कोड के साथ पुष्टि दिखती है। दोनों को आप कभी भी ‘मेरी बुकिंग’ में खोल सकते हैं।',
    'approved',
  ],
  [
    'help/h-1/answer',
    'ml',
    'ബുക്കിങ് കോഡും QR കോഡും സഹിതം ഒരു സ്ഥിരീകരണം കാണാം. ‘എന്റെ ബുക്കിങ്ങുകൾ’ എന്നതിൽ ഇവ എപ്പോൾ വേണമെങ്കിലും തുറക്കാം.',
    'approved',
  ],
];

export const buildTranslations = (
  day: string,
  properties: Property[],
  events: VenueEvent[],
  help: HelpCentre,
): Translation[] => {
  const english = new Map(sourceTexts(properties, events, help).map((t) => [t.key, t.text]));
  return SAMPLES.map(([key, language, text, state], i) => ({
    key,
    language,
    text,
    approved: state !== 'waiting',
    source: state === 'old' ? 'A family home around a planted courtyard.' : english.get(key)!,
    at: `${addDays(day, -3 - i)}T06:30:00.000Z`,
    by: 'Meera Thomas',
  }));
};
