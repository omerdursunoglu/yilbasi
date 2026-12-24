import {
  matches,
  ten,
  type GameActionInput,
  type GamePublicState,
  type ArcadePublicState,
} from '@yilbasi/shared';

// İsim, şehir, hayvan, bitki ve eşya. Bu liste oyuncular için bir geçerlilik şartı değildir.
const rows = [
  'Ayşe/Ali/Arda Ankara/Adana/Antalya At/Arı/Ayı Armut/Arpa/Akasya Ayna/Anahtar/Askı',
  'Bora/Burcu/Berk Bursa/Bolu/Berlin Balık/Baykuş/Bizon Biber/Badem/Buğday Bardak/Bıçak/Bavul',
  'Can/Cem/Ceyda Cenevre/Cakarta/Cezayir Ceylan/Cırrık_kuşu/Civciv Ceviz/Can_eriği/Civanperçemi Cetvel/Cüzdan/Ceket',
  'Çınar/Çağla/Çiğdem Çorum/Çanakkale/Çankırı Çakal/Çita/Çekirge Çam/Çilek/Çavdar Çanta/Çatal/Çekiç',
  'Deniz/Derya/Doğa Denizli/Düzce/Diyarbakır Deve/Dana/Doğan Dut/Dereotu/Defne Defter/Dolap/Düdük',
  'Ece/Eren/Eda Edirne/Erzurum/Eskişehir Eşek/Engerek/Emu Elma/Erik/Enginar Eldiven/Elbise/Elek',
  'Fatma/Ferit/Fırat Fethiye/Floransa/Frankfurt Fil/Fok/Flamingo Fasulye/Fındık/Fesleğen Fırça/Fener/Fincan',
  'Gül/Gamze/Gökhan Gaziantep/Giresun/Gümüşhane Geyik/Güvercin/Goril Gül/Gelincik/Gürgen Gözlük/Gitar/Gömlek',
  'Hasan/Hande/Hakan Hakkâri/Hamburg/Hanoi Hindi/Hamsi/Horoz Havuç/Hurma/Haşhaş Halı/Havlu/Hırka',
  'İpek/İrem/İsmail İzmir/İstanbul/İzmit İnek/İguana/İstiridye İncir/İğde/İris İğne/İp/İbrik',
  'Kerem/Kaan/Kübra Konya/Kars/Kayseri Kedi/Köpek/Kartal Kavun/Kiraz/Kaktüs Kalem/Koltuk/Kaşık',
  'Leyla/Lara/Levent Londra/Lizbon/Lyon Leylek/Lama/Levrek Lale/Limon/Lavanta Lamba/Leğen/Lastik',
  'Mert/Merve/Murat Muş/Mersin/Manisa Maymun/Martı/Manda Muz/Menekşe/Marul Masa/Makas/Mendil',
  'Naz/Nur/Nihat Niğde/Nevşehir/Napoli Narval/Nandu/Nil_timsahı Nane/Nar/Nohut Nevresim/Not_defteri/Nalbant_çekici',
  'Osman/Ozan/Onur Ordu/Oslo/Ottawa Orangutan/Orkinos/Oklu_kirpi Orkide/Ot/Oğul_otu Ocak/Ok/Olta',
  'Pelin/Pınar/Polat Paris/Prag/Pekin Panda/Puma/Papağan Pırasa/Patates/Papatya Perde/Pense/Peçete',
  'Rana/Rıza/Rüya Roma/Rize/Rotterdam Rakun/Ringa/Ren_geyiği Roka/Reyhan/Ravent Radyo/Raf/Rende',
  'Selin/Seda/Serkan Samsun/Sivas/Sinop Sincap/Serçe/Sazan Soğan/Salatalık/Söğüt Sandalye/Saat/Silgi',
  'Tolga/Tuğçe/Tuna Tokat/Trabzon/Tunceli Tavşan/Timsah/Tavuk Turp/Tere/Tütün Tabak/Tarak/Telefon',
  'Umut/Uğur/Ulaş Uşak/Utrecht/Ufa Uğur_böceği/Uskumru/Ulu_doğan Unutma_beni/Uçkun/Udi_hindi Ustura/Uçurtma/Uzatma_kablosu',
  'Yasemin/Yusuf/Yiğit Yozgat/Yalova/York Yılan/Yunus/Yengeç Yonca/Yulaf/Yasemin Yastık/Yorgan/Yüzük',
  'Zeynep/Zafer/Zehra Zonguldak/Zürih/Zagreb Zebra/Zürafa/Zargana Zeytin/Zambak/Zencefil Zil/Zarf/Zincir',
];
export const wordBank = new Map(
  rows.map((line) => [line[0]!, line.split(' ').map((cell) => cell.replaceAll('_', ' ').split('/'))]),
);
function pick<T>(list: T[]) {
  return list[Math.floor(Math.random() * list.length)]!;
}
function normalized(word: string) {
  return word.trim().toLocaleUpperCase('tr');
}
function opinion(s: ArcadePublicState, text: string, category: number) {
  const row = wordBank.get(s.letter)!;
  const known = row.map((cell) => cell.some((w) => normalized(w) === normalized(text)));
  if (known[category]) return 'known';
  if (known.includes(true) || !/[AEIİOÖUÜ]/.test(normalized(text)) || /(.)\1{3}|\d/.test(text))
    return 'unlikely';
  return 'unknown';
}
export class BotRunner {
  private delays = new Map<string, number>();
  private phase = '';
  reset() {
    this.phase = '';
    this.delays.clear();
  }
  buildAction(id: string, s: GamePublicState, now: number): GameActionInput | null {
    if (s.phase !== 'question' || s.gameId === 'tombala') return null;
    const roundId = s.roundId;
    if (this.phase !== roundId) {
      this.reset();
      this.phase = roundId;
    }
    const quiz = s.gameId === 'manifest-quiz';
    if ((quiz || s.stage === 'yaz') && s.submittedPlayerIds.includes(id)) return null;
    if (!quiz && s.stage === 'hamle' && s.turn !== id) return null;
    const delay =
      this.delays.get(id) ??
      (quiz
        ? 1400 + Math.random() * 2500
        : s.stage === 'yaz'
          ? 2500 + Math.random() * 5500
          : s.stage === 'hamle'
            ? 850 + Math.random() * 650
            : s.stage === 'oyla'
              ? 800 + Math.random() * 1200
              : 1800 + Math.random() * 2300);
    this.delays.set(id, delay);
    if (now - s.startedAt < delay && (s.endsAt === null || s.endsAt - now > 1100)) return null;
    if (quiz)
      return { kind: 'manifest-quiz:answer', roundId, optionIndex: Math.floor(Math.random() * 4) };
    const base = { kind: 'party:play', roundId } as const;
    if (s.stage === 'yaz') {
      const row = wordBank.get(s.letter);
      if (!row) return null;
      const words = row.map(pick);
      return { ...base, move: 'write', words };
    }
    if (s.stage === 'incele') {
      // En fazla bir bot itirazı. İnsanların başlattığı oylamalar ayrıca devam eder.
      if (s.entries.some((e) => e.challenger?.startsWith('bot-'))) return null;
      const others = s.entries.filter((e) => e.owner !== id && !e.challenger);
      const entry =
        others.find((e) => opinion(s, e.text, e.category) === 'unlikely') ??
        others.find((e) => opinion(s, e.text, e.category) === 'unknown') ??
        others.find((e) => e.category === 2 && e.text.includes(' ')) ??
        others.find((e) => e.category === 2 && e.owner.startsWith('bot-'));
      if (entry) return { ...base, move: 'challenge', target: entry.key };
    }
    if (s.stage === 'oyla') {
      const entry = s.entries.find((e) => e.challenger && e.owner !== id && !e.vote);
      if (entry) {
        const rating = opinion(s, entry.text, entry.category);
        const accept = rating === 'known' || (rating === 'unknown' && Math.random() < 0.65);
        return { ...base, move: 'vote', target: entry.key, vote: accept ? 'yes' : 'no' };
      }
    }
    if (s.stage === 'hamle') {
      const moves = s.hand.flatMap((card) =>
        s.piles.flatMap((x, pile) => (matches(x, card) ? [{ card, pile, extra: ten(x, card) }] : [])),
      );
      const best = moves.find((m) => m.extra) ?? pick(moves);
      return best
        ? { ...base, move: 'play', card: best.card, pile: best.pile }
        : { ...base, move: 'draw' };
    }
    if (s.targets.length && !s.choice) {
      const candidates = s.players.filter((p) => s.targets.includes(p.id));
      const known = candidates.find((p) => s.clue === p.name + ' bir vampir.');
      const suspects = candidates.filter(
        (p) =>
          p.role !== 'Vampir' &&
          s.clue !== p.name + ' vampir değil.' &&
          s.clue !== p.name + ' bir vampir.',
      );
      const target = (
        s.stage === 'gündüz' && known ? known : pick(suspects.length ? suspects : candidates)
      ).id;
      return { ...base, move: 'target', target };
    }
    return null;
  }
}
