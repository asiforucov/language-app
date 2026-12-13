import type { Pos } from '@/engine/taxonomy';

export const POS_AZ: Record<Pos, string> = {
  noun: 'ad',
  verb: 'feil',
  adj: 'sifət',
  adv: 'zərf',
  pron: 'əvəzlik',
  prep: 'ön söz',
  conj: 'bağlayıcı',
  det: 'təyinedici',
  num: 'say',
  interj: 'nida',
  'phrasal-verb': 'feil birləşməsi',
  modal: 'modal feil',
  aux: 'köməkçi feil',
};
