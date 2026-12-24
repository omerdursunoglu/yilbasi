import { useState, type CSSProperties } from 'react';
import { Check, LockKeyhole, Undo2, UsersRound } from 'lucide-react';
import {
  GAME_CATALOG,
  adjacent,
  lit,
  type ArcadePublicState,
  type GameActionInput,
  type ActionAck,
} from '@yilbasi/shared';
import { GameIcon } from '../ui/GameIcon.js';
import './arcade.css';

export function ArcadeView({
  state: s,
  serverNow,
  disabled,
  onAction,
}: {
  state: ArcadePublicState;
  serverNow: number;
  disabled: boolean;
  onAction: (a: GameActionInput) => Promise<ActionAck>;
}) {
  const [draft, set] = useState<number[]>([]);
  const [percent, slide] = useState(50);
  const [pending, wait] = useState(false);
  const id = s.gameId;
  const meta = GAME_CATALOG[id];
  const { tiles, columns, result: r, mine } = s;
  const chosen = mine ?? draft;
  const remain = s.endsAt === null ? null : Math.max(0, s.endsAt - serverNow);
  const frozen = disabled || pending || !!mine || s.phase !== 'question' || remain === 0;
  const flash = s.preview?.[Math.floor((serverNow - s.startedAt - 750) / 750)];
  const path = id === 'maze',
    lights = id === 'lights',
    poll = id === 'poll';
  const cursor = chosen.at(-1) ?? 0;
  const ready = path
    ? cursor === 24 && chosen.includes(tiles.indexOf('★'))
    : lights
      ? chosen.length > 0 && tiles.every((_, i) => !lit(tiles, chosen, i))
      : poll
        ? chosen.length === 1
        : chosen.length === s.count;
  function tap(i: number) {
    if (path) set([...chosen, i]);
    else if (poll || id === 'bid') set([i]);
    else if (chosen.includes(i)) set(chosen.filter((x) => x !== i));
    else if (lights || chosen.length < s.count) set([...chosen, i]);
  }
  async function lock() {
    if (frozen || !ready) return;
    wait(true);
    try {
      await onAction({
        kind: 'arcade:lock',
        roundId: s.roundId,
        picks: poll ? [...chosen, percent] : chosen,
      });
    } finally {
      wait(false);
    }
  }
  const hint =
    id === 'sum'
      ? 'Toplam  ' + chosen.reduce((res, i) => res + Number(tiles[i]), 0) + ' / ' + s.target
      : id === 'word'
        ? tiles.map((_, k) => tiles[chosen[k] ?? -1] ?? '＿').join(' ')
        : path
          ? chosen.includes(tiles.indexOf('★'))
            ? 'Yıldız sende! Bayrağa ilerle.'
            : 'Noktadan başla. Yan karelere dokun.'
          : lights
            ? ready
              ? 'Karanlık tamam!'
              : tiles.filter((_, i) => lit(tiles, chosen, i)).length + ' ışık açık'
            : s.preview
              ? 'Sırayı izle'
              : poll
                ? 'Tarafını seç, sonra tahmin et'
                : chosen.length + ' / ' + s.count;
  const total = s.submittedPlayerIds.length;
  const other =
    poll && r && mine && total > 1
      ? Math.round((100 * (r.counts[0]! - Number(mine[0] === 0))) / (total - 1))
      : null;
  return (
    <div
      className={'arcade ' + id}
      style={{ '--neon': meta.accentHex, '--cols': columns } as CSSProperties}
    >
      <header>
        <span className="arc-logo">
          <GameIcon gameId={id} />
        </span>
        <div>
          <small>
            TUR {s.roundNumber} / {s.totalRounds}
          </small>
          <strong>{meta.title}</strong>
        </div>
        <span className="arc-count" title="Kilitlenen yanıtlar">
          <UsersRound size={15} /> {total}
        </span>
        <b className={remain !== null && remain < 4000 ? 'urgent' : ''}>
          {remain === null ? '∞' : Math.ceil(remain / 1000) + ' sn'}
        </b>
      </header>
      <div className="fuse">
        <div
          style={{
            width: (remain === null ? 100 : (100 * remain) / Math.max(1, s.endsAt! - s.startedAt)) + '%',
          }}
        />
      </div>
      <h2>{s.prompt}</h2>
      <p>
        {id === 'sort'
          ? 'Sonuçlara göre sırayla dokun.'
          : id === 'pulse' && s.preview
            ? 'Birazdan sıra sende.'
            : meta.description}
      </p>
      {r ? (
        <div className="arc-result" role="status">
          <strong>{mine ? '+' + r.points + ' puan' : 'Tur sonucu'}</strong> {r.answer}
          {other !== null && (
            <div>
              “{tiles[0]}” diyenler %{other}. Tahminin %{mine?.[1]}.
            </div>
          )}
        </div>
      ) : (
        <div className="arc-hint">{hint}</div>
      )}
      <div className="arc-grid">
        {tiles.map((tile, i) => {
          const order = (r?.solution ?? chosen).indexOf(i);
          const blocked =
            path &&
            (tile === '#' ||
              i === 0 ||
              chosen.includes(i) ||
              !adjacent(cursor, i, 5) ||
              (i === 24 && !chosen.includes(tiles.indexOf('★'))));
          const bright = r
            ? order >= 0
            : s.preview
              ? flash === i
              : lights
                ? lit(tiles, chosen, i)
                : order >= 0;
          const numbered = (path || id === 'pulse' || id === 'sort' || id === 'word') && order >= 0;
          return (
            <button
              key={i}
              type="button"
              aria-label={String(i + 1) + ' ' + tile}
              disabled={frozen || blocked}
              onClick={() => tap(i)}
              className={[
                'cell',
                bright ? 'bright' : '',
                path && tile === '#' ? 'wall' : '',
                r && (poll ? mine?.[0] === i : mine?.includes(i)) ? 'my-pick' : '',
                path && !blocked && !r ? 'open' : '',
              ].join(' ')}
            >
              {id === 'pulse'
                ? flash === i
                  ? '✦'
                  : order < 0
                    ? '·'
                    : order + 1
                : lights
                  ? bright
                    ? '✦'
                    : '○'
                  : path
                    ? i === cursor && !r
                      ? '●'
                      : tile === '#'
                        ? ''
                        : tile
                    : tile}
              {numbered && id !== 'pulse' && <sup>{order + 1}</sup>}
              {r?.counts[i] !== undefined && <small>{r.counts[i]} oy</small>}
            </button>
          );
        })}
      </div>
      {poll && !r && (
        <label className="arc-poll">
          Diğerlerinin yüzde kaçı “{tiles[0]}” der? <b>%{mine?.[1] ?? percent}</b>
          <input
            type="range"
            min={0}
            max={100}
            value={mine?.[1] ?? percent}
            disabled={frozen}
            onChange={(e) => slide(Number(e.target.value))}
          />
        </label>
      )}
      <footer>
        {r ? (
          <span>
            {r.stars.length
              ? '★ Tam isabet · ' +
                r.stars.slice(0, 4).join(', ') +
                (r.stars.length > 4 ? ' +' + (r.stars.length - 4) : '')
              : 'Bu tur tam isabet yok'}
          </span>
        ) : mine ? (
          <span>
            <Check size={18} /> Kilitlendi · {total} yanıt
          </span>
        ) : s.preview ? (
          <span>Ön izleme</span>
        ) : (
          <>
            <button
              aria-label="Geri al"
              disabled={frozen || !chosen.length}
              onClick={() => set(chosen.slice(0, -1))}
            >
              <Undo2 size={19} />
            </button>
            <button disabled={frozen || !ready} onClick={lock}>
              <LockKeyhole size={17} />
              {ready ? 'Cevabı kilitle' : 'Seçimini tamamla'}
            </button>
          </>
        )}
      </footer>
    </div>
  );
}
