export interface GlossaryTerm {
  id: string;
  en: string;
  az: string;
}

export const glossary: readonly GlossaryTerm[] = [
  { id: 'start', en: 'Start', az: 'Başla' },
  { id: 'continue', en: 'Continue', az: 'Davam et' },
  { id: 'check', en: 'Check', az: 'Yoxla' },
  { id: 'next', en: 'Next', az: 'Növbəti' },
  { id: 'skip', en: 'Skip', az: 'Keç' },
  { id: 'repeat', en: 'Repeat', az: 'Təkrarla' },
  { id: 'listen', en: 'Listen', az: 'Dinlə' },
  { id: 'listenSlow', en: 'Listen slowly', az: 'Yavaş dinlə' },
  { id: 'translate', en: 'Translate', az: 'Tərcümə' },
  { id: 'hint', en: 'Hint', az: 'İpucu' },
  { id: 'finish', en: 'Finish', az: 'Bitir' },
  { id: 'save', en: 'Save', az: 'Yadda saxla' },
  { id: 'addToCards', en: 'Add to cards', az: 'Kartlara əlavə et' },
  { id: 'exportBackup', en: 'Download backup', az: 'Ehtiyat nüsxəni yüklə' },
  { id: 'undo', en: 'Undo', az: 'Geri al' },
  { id: 'close', en: 'Close', az: 'Bağla' },
  { id: 'cancel', en: 'Cancel', az: 'İmtina et' },
  { id: 'retry', en: 'Try again', az: 'Yenidən cəhd et' },
  { id: 'correct', en: 'Correct', az: 'Düzdür' },
  { id: 'notYet', en: 'Not yet', az: 'Hələ yox' },
  { id: 'almost', en: 'Almost', az: 'Az qala' },
  { id: 'today', en: 'Today', az: 'Bu gün' },
  { id: 'review', en: 'Review', az: 'Təkrar' },
  { id: 'words', en: 'Words', az: 'Sözlər' },
  { id: 'grammar', en: 'Grammar', az: 'Qrammatika' },
  { id: 'settings', en: 'Settings', az: 'Parametrlər' },
  { id: 'passport', en: 'Passport', az: 'Pasport' },
  { id: 'unit', en: 'Unit', az: 'Bölmə' },
  { id: 'lesson', en: 'Lesson', az: 'Dərs' },
];
