import { useState } from 'react';
import {
  categories,
  GAME_CATALOG,
  matches,
  rank,
  ten,
  type ArcadePublicState as State,
  type GameActionInput,
  type ActionAck,
} from '@yilbasi/shared';
import { Portrait } from './Portrait.js';
import './arcade.css';
type Move = Omit<Extract<GameActionInput, { kind: 'party:play' }>, 'kind' | 'roundId'>;
type Props = { s: State; send: (a: Move) => void };
const name = (s: State, id: string) => s.players.find((x) => x.id === id)?.name;
const labels = {
  yaz: 'Yazma',
  incele: 'İtiraz zamanı',
  oyla: 'Oylama',
  gece: 'Gece',
  gündüz: 'Gündüz',
  çekiliş: 'Çekiliş',
  hamle: 'Hamle',
  sonuç: 'Sonuç',
};
export function ArcadeView({
  state: s,
  serverNow,
  disabled,
  onAction,
}: {
  state: State;
  serverNow: number;
  disabled: boolean;
  onAction: (a: GameActionInput) => Promise<ActionAck>;
}) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState('');
  const left = s.endsAt === null ? null : Math.max(0, Math.ceil((s.endsAt - serverNow) / 1000));
  async function send(a: Move) {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const r = await onAction({ ...a, kind: 'party:play', roundId: s.roundId });
      if (!r.ok) setError(r.message || 'Tekrar dene.');
    } finally {
      setPending(false);
    }
  }
  const Game = { onu: Onu, isim: Words, vampir: Village, tombala: Bingo }[s.gameId];
  return (
    <section className={'masa ' + s.gameId}>
      <header>
        <div>
          <small>
            {s.roundNumber} / {s.totalRounds} · {labels[s.stage]}
          </small>
          <h2>{GAME_CATALOG[s.gameId].title}</h2>
        </div>
        <strong>{left === null ? '∞' : left + ' sn'}</strong>
      </header>
      {!s.me && <p>İzleyici modundasın.</p>}
      {s.phase === 'reveal' && (
        <div className="summary">
          <h3>{s.log[0]}</h3>
          {s.players.map((p) => (
            <span key={p.id}>
              {p.name} {p.role} <b>+{p.points}</b>
            </span>
          ))}
        </div>
      )}
      <fieldset disabled={disabled || pending || !s.me || left === 0 || s.phase === 'reveal'}>
        <Game s={s} send={send} />
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
function Words({ s, send }: Props) {
  const [words, set] = useState(categories.map(() => ''));
  const ok =
    words.some((w) => w.trim()) &&
    words.every(
      (w) =>
        !w.trim() || (w.trim().length > 1 && w.trim().toLocaleUpperCase('tr').startsWith(s.letter)),
    );
  const vote = s.stage === 'oyla';
  return (
    <>
      <div className="letter">
        <strong>{s.letter}</strong>
        <p>
          {s.stage === 'yaz'
            ? s.answers
              ? 'Cevapların kilitlendi.'
              : 'Bu harfle başlayan kelimeler yaz. Boş bırakabilirsin.'
            : vote
              ? 'Cevap sahibi oy kullanamaz. Eşitlikte cevap kabul edilir.'
              : s.stage === 'incele'
                ? 'Şüpheli cevaba itiraz et. Süre bitince oylama başlayacak.'
                : 'Özgün cevap 20, ortak cevap 10 puan.'}
        </p>
      </div>
      {s.stage === 'yaz' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (ok && !s.answers) send({ move: 'write', words });
          }}
        >
          {categories.map((cat, i) => (
            <label key={cat}>
              {cat}
              <input
                value={(s.answers ?? words)[i]}
                placeholder={s.letter + '…'}
                maxLength={36}
                autoComplete="off"
                disabled={!!s.answers}
                onChange={(e) => set(words.map((w, j) => (j === i ? e.target.value : w)))}
              />
            </label>
          ))}
          {!s.answers && (
            <button className="primary" disabled={!ok}>
              Cevapları kilitle
            </button>
          )}
          <p>
            {s.submittedPlayerIds.length} / {s.players.length} hazır · Özgün 20, ortak 10 puan
          </p>
        </form>
      ) : (
        categories.map((cat, i) => {
          const entries = s.entries.filter((e) => e.category === i && (!vote || e.challenger));
          return entries.length ? (
            <div key={i}>
              <h3>{cat}</h3>
              {entries.map((e) => (
                <div className="entry" key={e.key}>
                  <div>
                    <small>
                      {name(s, e.owner)} {e.owner === s.me ? '· Sen' : ''}
                    </small>
                    <b>{e.text}</b>
                  </div>
                  {s.stage === 'incele' && !e.challenger && e.owner !== s.me && (
                    <button onClick={() => send({ move: 'challenge', target: e.key })}>
                      İtiraz et
                    </button>
                  )}
                  {e.challenger && (
                    <div className="ballot">
                      <small>İtiraz eden · {name(s, e.challenger)}</small>
                      {s.stage !== 'incele' && (
                        <div>
                          {(['yes', 'no'] as const).map((v) => (
                            <button
                              key={v}
                              aria-pressed={e.vote === v}
                              disabled={!!e.vote || s.me === e.owner || !vote}
                              onClick={() => send({ move: 'vote', target: e.key, vote: v })}
                            >
                              {v === 'yes' ? 'Kabul' : 'Ret'} · {e[v]}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {e.points !== undefined && (
                    <strong>{e.points ? '+' + e.points : 'Reddedildi'}</strong>
                  )}
                </div>
              ))}
            </div>
          ) : null;
        })
      )}
    </>
  );
}
function Card({ n }: { n: number }) {
  const suit = Math.floor(n / 10);
  return (
    <span className={'tile suit' + suit}>
      <b>{rank(n)}</b>
      <svg viewBox="0 0 40 40" aria-hidden>
        <path
          fill="currentColor"
          fillRule="evenodd"
          d={
            [
              'M5 5L15 14L20 2L25 14L35 5Q35 26 22 27V37H18V27Q5 26 5 5',
              'M20 1L26 7H33V14L39 20L33 26V33H26L20 39L14 33H7V26L1 20L7 14V7H14ZM20 10L10 20L20 30L30 20Z',
              'M1 20Q20 -7 39 20Q20 47 1 20M10 20A10 10 0 1 0 30 20A10 10 0 1 0 10 20M15 20A5 5 0 1 0 25 20A5 5 0 1 0 15 20',
              'M21 2A18 18 0 1 0 36 30A15 15 0 1 1 21 2M28 8L31 15L38 18L31 21L28 28L25 21L18 18L25 15Z',
            ][suit]
          }
        />
      </svg>
      <small>{['Lale', 'Çini', 'Nazar', 'Hilal'][suit]}</small>
    </span>
  );
}
function Onu({ s, send }: Props) {
  const [pick, set] = useState<number>();
  const mine = s.turn === s.me;
  return (
    <>
      <div className="seats">
        {s.players.map((p) => (
          <span key={p.id} aria-current={p.id === s.turn}>
            {p.id === s.me ? 'Sen' : p.name} · {p.count}
          </span>
        ))}
      </div>
      <p>{s.log[0] || 'Aynı renk, aynı sayı veya toplam 10. On yaparsan bir kez daha oyna.'}</p>
      <div className="piles">
        {s.piles.map((x, i) => (
          <button
            key={i}
            disabled={!mine || pick === undefined || !matches(pick, x)}
            onClick={() => send({ move: 'play', pile: i, card: pick })}
          >
            <Card n={x} />
            {pick !== undefined && ten(pick, x) ? 'Ek hamle' : i ? 'Sağ' : 'Sol'}
          </button>
        ))}
      </div>
      {s.phase === 'question' && (
        <h3>
          {mine
            ? pick === undefined
              ? 'Sıra sende · Bir kart seç'
              : 'Hangi desteye?'
            : 'Sıra · ' + name(s, s.turn)}
        </h3>
      )}
      <div className="hand">
        {s.hand.map((x, i) => (
          <button
            key={i}
            aria-pressed={pick === x}
            disabled={!mine || !s.piles.some((y) => matches(x, y))}
            onClick={() => set(pick === x ? undefined : x)}
          >
            <Card n={x} />
          </button>
        ))}
      </div>
      {mine && s.phase === 'question' && (
        <button className="primary" onClick={() => send({ move: 'draw' })}>
          Kart çek ve geç
        </button>
      )}
      <details>
        <summary>Nasıl oynanır?</summary>Aynı rengi veya sayıyı eşleştir. Toplam 10 her renkle oynanır
        ve ek hamle verir. İlk bitiren ya da kişi başı ortalama 30 hamle sonunda en az kartı kalan
        kazanır.
      </details>
    </>
  );
}
function Bingo({ s }: Props) {
  return (
    <>
      <div className="balls">
        {s.drawn.length ? s.drawn.slice(0, 5).map((x) => <b key={x}>{x}</b>) : <b>?</b>}
      </div>
      <p>
        {s.drawn.length} / 90 taş · {s.hand.filter((x) => x && !s.drawn.includes(x)).length} sayı kaldı
      </p>
      <div className="ticket">
        {s.hand.map((x, i) => (
          <b key={i} className={!x ? 'blank' : s.drawn.includes(x) ? 'hit' : ''}>
            {x || ''}
          </b>
        ))}
      </div>
      <p>Taşlar otomatik kapanır. İlk iki çinko 20’şer puan, tombala toplam 100 puan.</p>
      {s.log.map((x) => (
        <h3 key={x}>{x}</h3>
      ))}
      <details>
        <summary>Çıkan tüm taşlar</summary>
        {s.drawn.join(' · ')}
      </details>
    </>
  );
}
function Village({ s, send }: Props) {
  const [open, set] = useState(false);
  const night = s.stage === 'gece';
  const alive = s.players.find((p) => p.id === s.me)?.alive;
  return (
    <>
      {s.role && s.phase === 'question' && (
        <button className="identity" onClick={() => set(!open)}>
          {open ? (
            <>
              <Portrait role={s.role} />
              <div>
                <small>Gizlemek için dokun</small>
                <h3>{s.role}</h3>
                {
                  {
                    Vampir: 'Köyden birini avla. Sayılar eşitlenince kazanırsın.',
                    Şifacı: 'Her gece bir kişiyi koru. Kendini de seçebilirsin.',
                    Kâhin: 'Birini araştır. Sabah rol kartını açıp sonucu öğren.',
                    Köylü: 'Gece dinlen. Gündüz vampirleri bul ve oy ver.',
                  }[s.role]
                }
                <b>{s.clue}</b>
                {s.role === 'Vampir' && (
                  <b>
                    Vampirler ·{' '}
                    {s.players
                      .filter((p) => p.role === 'Vampir')
                      .map((p) => p.name)
                      .join(', ')}
                  </b>
                )}
              </div>
            </>
          ) : (
            'Gizli rolünü gör'
          )}
        </button>
      )}
      <h3>
        {s.day}. {labels[s.stage]} · {s.players.filter((p) => p.alive).length} kişi kaldı
      </h3>
      {s.log.slice(0, 2).map((x) => (
        <p key={x}>{x}</p>
      ))}
      {s.phase === 'question' && (
        <p>
          {!alive
            ? 'Köyü izliyorsun.'
            : s.choice
              ? 'Seçimin kaydedildi.'
              : night
                ? s.targets.length
                  ? 'Rolüne göre birini seç.'
                  : 'Köy uyuyor. Sabahı bekle.'
                : 'Tartışın ve köyden gidecek kişiyi seçin. En çok oyu alan elenir. Eşitlikte kimse elenmez.'}
        </p>
      )}
      <div className="voters">
        {s.players.map((p) => (
          <button
            key={p.id}
            disabled={!!s.choice || !s.targets.includes(p.id)}
            aria-pressed={p.id === s.choice}
            onClick={() => send({ move: 'target', target: p.id })}
          >
            {p.name}
            <small>{!p.alive ? 'Elendi · ' + p.role : p.id === s.me ? 'Sen' : ''}</small>
          </button>
        ))}
      </div>
      <details>
        <summary>Köyün kuralları</summary>Vampirler geceleri ortak hedef seçer. Şifacı hedefi korursa
        veya oylar eşitse kimse ölmez. Köy tüm vampirleri bulmalı. Vampirler en az köy kadar kalırsa
        kazanır. 10 gün sonunda beraberlik.
      </details>
    </>
  );
}
