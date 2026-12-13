export interface WriteTemplate {
  id: string;
  titleAz: string;
  whenAz: string;
  frame: string;
  model: string;
  chunks: readonly string[];
  checklistAz: readonly string[];
  minWords: number;
  maxWords: number;
}

export const WRITE_TEMPLATES: readonly WriteTemplate[] = [
  {
    id: 'intro-email',
    titleAz: 'Özünü təqdim edən e-poçt',
    whenAz: 'Yeni tanış olduğun adama ilk mesaj yazanda.',
    frame:
      'Hello,\n\nMy name is ___. I am from ___. I am a ___. I like ___.\nNice to meet you.\n\nBest wishes,\n___',
    model:
      'Hello,\n\nMy name is Kamran. I am from Baku. I am a developer. I like music.\nNice to meet you.\n\nBest wishes,\nKamran',
    chunks: ['My name is ...', 'I am from ...', 'Nice to meet you.'],
    checklistAz: [
      'Salamla başladın',
      'Adını yazdın',
      'Haradan olduğunu yazdın',
      'Peşəni yazdın',
      'Sağollaşdın',
    ],
    minWords: 15,
    maxWords: 60,
  },
  {
    id: 'request-email',
    titleAz: 'Xahiş e-poçtu',
    whenAz: 'Kimdənsə nəsə göndərməyi və ya etməyi xahiş edəndə.',
    frame:
      'Hello ___,\n\nCan you send me the ___, please? I need it by ___.\nThank you!\n\nBest wishes,\n___',
    model:
      'Hello Leyla,\n\nCan you send me the file, please? I need it by Friday.\nThank you!\n\nBest wishes,\nKamran',
    chunks: ['Can you ..., please?', 'I need it by ...', 'Thank you!'],
    checklistAz: [
      'Adı ilə müraciət etdin',
      'Nə istədiyini yazdın',
      'Vaxtı yazdın',
      'Təşəkkür etdin',
    ],
    minWords: 15,
    maxWords: 60,
  },
  {
    id: 'thanks-message',
    titleAz: 'Təşəkkür mesajı',
    whenAz: 'Dəvət, hədiyyə və ya kömək üçün təşəkkür edəndə.',
    frame: 'Hi ___,\n\nThank you for ___. It is very ___.\nSee you ___!\n\nBest,\n___',
    model:
      'Hi Hannah,\n\nThank you for the coffee. It is very nice.\nSee you on Monday!\n\nBest,\nKamran',
    chunks: ['Thank you for ...', 'See you ...'],
    checklistAz: ['Nə üçün təşəkkür etdiyini yazdın', 'Fikrini bildirdin', 'Görüşməyi yazdın'],
    minWords: 12,
    maxWords: 50,
  },
  {
    id: 'apology-email',
    titleAz: 'Üzr e-poçtu',
    whenAz: 'Görüşə gələ bilməyəndə və ya gecikəndə.',
    frame:
      "Hello ___,\n\nI am sorry. I can't come to the ___ today. I am ___.\nI can come on ___.\n\nBest wishes,\n___",
    model:
      "Hello Hannah,\n\nI am sorry. I can't come to the meeting today. I am at home.\nI can come on Tuesday.\n\nBest wishes,\nKamran",
    chunks: ['I am sorry.', "I can't come ...", 'I can come on ...'],
    checklistAz: ['Üzr istədin', 'Gələ bilmədiyini yazdın', 'Başqa gün təklif etdin'],
    minWords: 15,
    maxWords: 60,
  },
  {
    id: 'meeting-notes',
    titleAz: 'İclas qeydləri',
    whenAz: 'İclasdan sonra qısa qeyd yazanda.',
    frame: 'Meeting: ___\nDate: ___\nPeople: ___\nNotes:\n- ___\n- ___\nNext: ___',
    model:
      'Meeting: Team call\nDate: Monday\nPeople: Kamran, Leyla, Hannah\nNotes:\n- The code is ready.\n- The test is on Friday.\nNext: Leyla sends the file.',
    chunks: ['Next: ...'],
    checklistAz: [
      'İclasın adını yazdın',
      'İştirakçıları yazdın',
      'İki qeyd yazdın',
      'Növbəti addımı yazdın',
    ],
    minWords: 15,
    maxWords: 60,
  },
  {
    id: 'about-me',
    titleAz: 'Özün haqqında',
    whenAz: 'Profilində qısa tanışlıq yazanda.',
    frame: 'I am ___. I am from ___. I work in ___. I like ___ and ___. My day starts at ___.',
    model:
      'I am Kamran. I am from Baku. I work in IT. I like music and football. My day starts at seven.',
    chunks: ['I am from ...', 'I work in ...', 'I like ... and ...'],
    checklistAz: [
      'Adını yazdın',
      'Harada işlədiyini yazdın',
      'Maraqlarını yazdın',
      'Gününün başlanğıcını yazdın',
    ],
    minWords: 15,
    maxWords: 60,
  },
];
