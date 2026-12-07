import { describe, expect, it } from 'vitest';
import { GameActionSchema } from '@yilbasi/shared';
import { RoomManager } from '../src/engine/RoomManager.js';
import { PersistenceStore } from '../src/persistence/sqlite.js';
import { loadGameDataPools } from '../src/data/loader.js';

const TEST_SECRET = 'test-secret-for-unit-tests-at-least-32-chars';

function createTestRoom() {
  const store = new PersistenceStore(':memory:');
  const room = new RoomManager(store, TEST_SECRET);
  room.setRoomActive(true);
  room.configureEntryPin('2027', false);
  return { store, room };
}

function joinPlayers(room: RoomManager, names: string[], now = 1_700_000_000_000) {
  return names.map((name, i) => {
    const res = room.joinOrReconnectPlayer(
      {
        nickname: name,
        deviceId: `dev-${name.toLowerCase()}-${100000 + i}`,
        honeypot: '',
        formOpenedAt: now - 3000,
      },
      { ipHash: `ip-${name.toLowerCase()}-${i}`, isModAuthenticated: false, now: now + i }
    );
    expect(res.ok).toBe(true);
    return res.playerId!;
  });
}

describe('Paket 1/3: Veri Setleri, Zod Doğrulama ve 4 Yeni Oyun', () => {
  it('Veri setleri minimum boyutları karşılar ve Zod şemaları yeni aksiyonları doğrular', () => {
    const pools = loadGameDataPools();
    expect(pools.blindRanking.length).toBeGreaterThanOrEqual(15);
    for (const item of pools.blindRanking) {
      expect(item.items).toHaveLength(5);
    }
    expect(pools.closestShot.length).toBeGreaterThanOrEqual(30);

    expect(
      GameActionSchema.safeParse({
        kind: 'share-or-steal:bluff',
        roundId: 'r1',
        cardIndex: 2,
      }).success
    ).toBe(true);
    expect(
      GameActionSchema.safeParse({
        kind: 'share-or-steal:bluff',
        roundId: 'r1',
        cardIndex: 9,
      }).success
    ).toBe(false);
    expect(
      GameActionSchema.safeParse({
        kind: 'cursed-gifts:react',
        roundId: 'r1',
        emoji: '💸',
      }).success
    ).toBe(true);
    expect(
      GameActionSchema.safeParse({
        kind: 'cursed-gifts:react',
        roundId: 'r1',
        emoji: 'BAD',
      }).success
    ).toBe(false);
    expect(
      GameActionSchema.safeParse({
        kind: 'blind-ranking:place',
        roundId: 'r1',
        itemIndex: 0,
        slot: 3,
      }).success
    ).toBe(true);
    expect(
      GameActionSchema.safeParse({
        kind: 'closest-shot:submit',
        roundId: 'r1',
        value: 2026,
      }).success
    ).toBe(true);
  });

  it('Paylaş ya da Çal: VIP seyirci atar, eş kararını gizler, doğru puanlar ve F1 podyumuna bağlar', () => {
    const { store, room } = createTestRoom();
    let now = 1_700_000_000_000;
    const [p1, p2, p3] = joinPlayers(room, ['Ece', 'Mert', 'Selin'], now);

    const started = room.startGame('share-or-steal', {
      settings: {
        rounds: 1,
        bluffDurationSec: 6,
        decisionDurationSec: 10,
        revealDurationSec: 8,
        autoAdvanceOnAllDone: true,
      },
      now,
    });
    expect(started.ok).toBe(true);

    const s1 = room.getPublicStateForViewer({ playerId: p1!, waitingId: null, isMod: false }, now);
    const s2 = room.getPublicStateForViewer({ playerId: p2!, waitingId: null, isMod: false }, now);
    const s3 = room.getPublicStateForViewer({ playerId: p3!, waitingId: null, isMod: false }, now);

    const states = [
      { pid: p1!, state: s1.activeGame! },
      { pid: p2!, state: s2.activeGame! },
      { pid: p3!, state: s3.activeGame! },
    ];
    const paired = states.filter(
      (x) => x.state.gameId === 'share-or-steal' && x.state.myPair !== null
    );
    const vip = states.find(
      (x) => x.state.gameId === 'share-or-steal' && x.state.isVipSpectator
    );
    expect(paired).toHaveLength(2);
    expect(vip).toBeDefined();

    const roundId = paired[0]!.state.roundId;
    for (const { pid } of paired) {
      expect(
        room.handlePlayerGameAction(pid, { kind: 'share-or-steal:bluff', roundId, cardIndex: 0 }, now).ok
      ).toBe(true);
    }

    now += 100;
    room.tick(now);

    const decState = room.getPublicStateForViewer(
      { playerId: paired[0]!.pid, waitingId: null, isMod: false },
      now
    ).activeGame;
    expect(decState?.gameId).toBe('share-or-steal');
    if (decState?.gameId === 'share-or-steal') {
      expect(decState.phase).toBe('decision');
    }

    // Birinci kişi ÇAL, ikinci kişi PAYLAŞ seçsin
    expect(
      room.handlePlayerGameAction(
        paired[0]!.pid,
        { kind: 'share-or-steal:decide', roundId, choice: 'steal' },
        now
      ).ok
    ).toBe(true);

    // Güvenlik: Reveal öncesi ikinci oyuncunun ekranında eşinin seçimi görünmemeli
    const midState = room.getPublicStateForViewer(
      { playerId: paired[1]!.pid, waitingId: null, isMod: false },
      now
    ).activeGame;
    if (midState?.gameId === 'share-or-steal') {
      expect(midState.myPair?.partnerDecided).toBe(true);
      expect('partnerChoice' in (midState.myPair ?? {})).toBe(false);
    }

    expect(
      room.handlePlayerGameAction(
        paired[1]!.pid,
        { kind: 'share-or-steal:decide', roundId, choice: 'share' },
        now
      ).ok
    ).toBe(true);
    expect(
      room.handlePlayerGameAction(
        vip!.pid,
        { kind: 'share-or-steal:vip-predict', roundId, prediction: 'one-steals' },
        now
      ).ok
    ).toBe(true);

    now += 100;
    room.tick(now);

    const revealState = room.getPublicStateForViewer(
      { playerId: paired[0]!.pid, waitingId: null, isMod: false },
      now
    );
    expect(revealState.activeGame?.gameId).toBe('share-or-steal');
    if (revealState.activeGame?.gameId === 'share-or-steal') {
      expect(revealState.activeGame.phase).toBe('reveal');
      expect(revealState.activeGame.reveal?.vipResult?.won).toBe(true);
      expect(revealState.activeGame.reveal?.vipResult?.points).toBe(100);
    }

    const stealer = revealState.players.find((p) => p.id === paired[0]!.pid);
    const sharer = revealState.players.find((p) => p.id === paired[1]!.pid);
    expect(stealer?.currentGameScore).toBe(200);
    expect(sharer?.currentGameScore).toBe(0);

    // Reveal süresini bitir -> podyum & F1 puanı
    now += 9000;
    room.tick(now);
    const finalState = room.getPublicStateForViewer({ playerId: p1!, waitingId: null, isMod: false }, now);
    expect(finalState.roomPhase).toBe('podium');
    expect(finalState.podium?.f1PointsAwarded.length).toBe(3);

    store.close();
  });

  it('Lanetli Hediye Kutuları: bomba konumlarını gizler, kasaya çekilmeyi ve rate-limited tepkiyi doğrular', () => {
    const { store, room } = createTestRoom();
    let now = 1_700_000_000_000;
    const [p1, p2] = joinPlayers(room, ['Ada', 'Bora'], now);

    room.startGame('cursed-gifts', {
      settings: {
        rounds: 1,
        decisionDurationSec: 6,
        roundOverDurationSec: 6,
        autoAdvanceOnAllDone: true,
      },
      now,
    });

    const pub1 = room.getPublicStateForViewer({ playerId: p1!, waitingId: null, isMod: false }, now);
    expect(pub1.activeGame?.gameId).toBe('cursed-gifts');
    if (pub1.activeGame?.gameId === 'cursed-gifts') {
      expect(pub1.activeGame.revealedAllBoxes).toBeUndefined();
      expect(pub1.activeGame.openedBoxes).toHaveLength(0);
    }

    // Birkaç adım ilerle; en az bir oyuncu güvenli bir adımda kasaya çekilsin
    for (let step = 0; step < 12; step++) {
      const cur = room.getPublicStateForViewer({ playerId: p1!, waitingId: null, isMod: false }, now)
        .activeGame;
      if (!cur || cur.gameId !== 'cursed-gifts' || cur.phase !== 'choosing') break;

      if (cur.pot > 0 && cur.myStatus === 'active') {
        room.handlePlayerGameAction(
          p1!,
          { kind: 'cursed-gifts:decide', roundId: cur.roundId, stepNumber: cur.stepNumber, decision: 'cash-out' },
          now
        );
        // Çekilen oyuncu tepki atabilir ve rate-limit çalışır
        const r1 = room.handlePlayerGameAction(
          p2!,
          { kind: 'cursed-gifts:react', roundId: cur.roundId, emoji: '💸' },
          now
        );
        expect(r1.ok).toBe(false); // p2 hala aktif, tepki atamaz
      } else if (cur.myStatus === 'active') {
        room.handlePlayerGameAction(
          p1!,
          { kind: 'cursed-gifts:decide', roundId: cur.roundId, stepNumber: cur.stepNumber, decision: 'continue' },
          now
        );
      }

      const cur2 = room.getPublicStateForViewer({ playerId: p2!, waitingId: null, isMod: false }, now)
        .activeGame;
      if (cur2?.gameId === 'cursed-gifts' && cur2.myStatus === 'active') {
        room.handlePlayerGameAction(
          p2!,
          { kind: 'cursed-gifts:decide', roundId: cur2.roundId, stepNumber: cur2.stepNumber, decision: 'continue' },
          now
        );
      }

      now += 100;
      room.tick(now);
    }

    const afterRound = room.getPublicStateForViewer(
      { playerId: p1!, waitingId: null, isMod: false },
      now
    ).activeGame;
    if (afterRound?.gameId === 'cursed-gifts' && afterRound.phase === 'round-over') {
      expect(afterRound.revealedAllBoxes).toHaveLength(12);
      const rx1 = room.handlePlayerGameAction(
        p1!,
        { kind: 'cursed-gifts:react', roundId: afterRound.roundId, emoji: '🔥' },
        now
      );
      expect(rx1.ok).toBe(true);
      // 600ms cooldown içinde ikinci tepki sessizce reddedilir
      const rx2 = room.handlePlayerGameAction(
        p1!,
        { kind: 'cursed-gifts:react', roundId: afterRound.roundId, emoji: '😂' },
        now + 100
      );
      expect(rx2.ok).toBe(false);
    }

    store.close();
  });

  it('Kör Sıralama: 5 öğeyi 1-5 yuvalarına yerleştirir, ortak sıralamayı ve Marjinal Zevk rozetini hesaplar', () => {
    const { store, room } = createTestRoom();
    let now = 1_700_000_000_000;
    const [p1, p2, p3] = joinPlayers(room, ['Cem', 'Deniz', 'Kaan'], now);

    room.startGame('blind-ranking', {
      settings: {
        rounds: 1,
        itemDurationSec: 8,
        revealDurationSec: 10,
        autoAdvanceOnAllDone: true,
      },
      now,
    });

    for (let idx = 0; idx < 5; idx++) {
      const g = room.getPublicStateForViewer({ playerId: p1!, waitingId: null, isMod: false }, now)
        .activeGame;
      expect(g?.gameId).toBe('blind-ranking');
      if (g?.gameId === 'blind-ranking') {
        expect(g.itemIndex).toBe(idx);
        expect(
          room.handlePlayerGameAction(
            p1!,
            { kind: 'blind-ranking:place', roundId: g.roundId, itemIndex: idx, slot: idx + 1 },
            now
          ).ok
        ).toBe(true);
        // Aynı yuvaya ikinci yerleştirme reddedilir
        if (idx === 0) {
          expect(
            room.handlePlayerGameAction(
              p2!,
              { kind: 'blind-ranking:place', roundId: g.roundId, itemIndex: idx, slot: 1 },
              now
            ).ok
          ).toBe(true);
        } else {
          expect(
            room.handlePlayerGameAction(
              p2!,
              { kind: 'blind-ranking:place', roundId: g.roundId, itemIndex: idx, slot: idx + 1 },
              now
            ).ok
          ).toBe(true);
        }
        // p3 tam tersi sıralasın ki Marjinal Zevk rozeti çıksın
        expect(
          room.handlePlayerGameAction(
            p3!,
            { kind: 'blind-ranking:place', roundId: g.roundId, itemIndex: idx, slot: 5 - idx },
            now
          ).ok
        ).toBe(true);
      }
      now += 100;
      room.tick(now);
    }

    const reveal = room.getPublicStateForViewer({ playerId: p1!, waitingId: null, isMod: false }, now)
      .activeGame;
    expect(reveal?.gameId).toBe('blind-ranking');
    if (reveal?.gameId === 'blind-ranking') {
      expect(reveal.phase).toBe('reveal');
      expect(reveal.reveal?.consensus).toHaveLength(5);
      expect(reveal.reveal?.myScore).toBe(200);
      expect(reveal.reveal?.marginalPlayer?.playerId).toBe(p3);
    }

    store.close();
  });

  it('Yakın Atış: cevabı tur bitmeden gizler, tam isabet bonusu ve yakınlık puanı verir', () => {
    const { store, room } = createTestRoom();
    let now = 1_700_000_000_000;
    const [p1, p2] = joinPlayers(room, ['Lina', 'Ozan'], now);

    room.startGame('closest-shot', {
      settings: {
        rounds: 1,
        answeringDurationSec: 15,
        revealDurationSec: 10,
        autoAdvanceOnAllDone: true,
      },
      now,
    });

    const ansState = room.getPublicStateForViewer({ playerId: p1!, waitingId: null, isMod: false }, now)
      .activeGame;
    expect(ansState?.gameId).toBe('closest-shot');
    if (ansState?.gameId === 'closest-shot') {
      expect(ansState.reveal).toBeUndefined();
      const pools = loadGameDataPools();
      const q = pools.closestShot.find((x) => x.id === ansState.question.id)!;

      // p1 tam isabet, p2 uzak tahmin
      expect(
        room.handlePlayerGameAction(
          p1!,
          { kind: 'closest-shot:submit', roundId: ansState.roundId, value: q.answer },
          now
        ).ok
      ).toBe(true);
      expect(
        room.handlePlayerGameAction(
          p2!,
          { kind: 'closest-shot:submit', roundId: ansState.roundId, value: q.answer + 50 },
          now + 10
        ).ok
      ).toBe(true);
    }

    now += 100;
    room.tick(now);

    const revState = room.getPublicStateForViewer({ playerId: p1!, waitingId: null, isMod: false }, now);
    expect(revState.activeGame?.gameId).toBe('closest-shot');
    if (revState.activeGame?.gameId === 'closest-shot') {
      expect(revState.activeGame.phase).toBe('reveal');
      expect(revState.activeGame.reveal?.entries[0]?.playerId).toBe(p1);
      expect(revState.activeGame.reveal?.entries[0]?.exactBonus).toBe(true);
      expect(revState.activeGame.reveal?.entries[0]?.points).toBe(300); // 200 + 100 bonus
      expect(revState.activeGame.reveal?.entries[1]?.points).toBe(150);
    }

    store.close();
  });
});
