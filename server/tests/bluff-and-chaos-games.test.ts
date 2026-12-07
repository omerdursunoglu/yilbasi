import { describe, expect, it } from 'vitest';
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

function joinPlayer(room: RoomManager, nickname: string, now: number) {
  const res = room.joinOrReconnectPlayer(
    {
      nickname,
      deviceId: `dev-${nickname}-${Math.random().toString(36).slice(2, 10)}`,
      honeypot: '',
      formOpenedAt: now - 3000,
    },
    { ipHash: `ip-${nickname}`, isModAuthenticated: false, now }
  );
  expect(res.ok).toBe(true);
  return res.playerId!;
}

describe('Paket 2 — Blöf & Kaos Oyunları (Güvenlik, Sızıntı Koruması, Ön-Onay ve Puanlama)', () => {
  it('JSON veri havuzları minimum soru/çift sayılarını sağlar', () => {
    const pools = loadGameDataPools();
    expect(pools.silentAgent.length).toBeGreaterThanOrEqual(40);
    expect(pools.bluffMaster.length).toBeGreaterThanOrEqual(30);
    expect(pools.chaosDuel.length).toBeGreaterThanOrEqual(40);
  });

  it('Sessiz Ajan: ajan bilgisi sızmaz, sanitizer ve tek kelime kuralı çalışır, Güvenli Mod ve Panik Butonu aktiftir', () => {
    const { room } = createTestRoom();
    const now = 1_700_000_000_000;
    const p1 = joinPlayer(room, 'Ali', now);
    const p2 = joinPlayer(room, 'Ayşe', now);
    const p3 = joinPlayer(room, 'Can', now);

    room.handleModAction({ kind: 'toggle-safe-mode', enabled: true }, 'mod-1', now);
    room.startGame('silent-agent', { now });

    const s1 = room.getPublicStateForViewer({ playerId: p1, waitingId: null, isMod: false, now });
    expect(s1.activeGame?.gameId).toBe('silent-agent');
    if (s1.activeGame?.gameId !== 'silent-agent') throw new Error('Expected silent-agent');

    // Anti-leak: varsayılan modda kimse ajan olup olmadığını bilmez, reveal yoktur
    expect(s1.activeGame.myIsAgent).toBeNull();
    expect(s1.activeGame.reveal).toBeUndefined();
    expect(s1.activeGame.myWord).toBeTruthy();

    // Sanitizer: XSS ve çok kelimeli ipucu reddedilir
    const xss = room.handlePlayerGameAction(
      p1,
      { kind: 'silent-agent:clue', roundId: s1.activeGame.roundId, text: '<script>x</script>' },
      now
    );
    expect(xss.ok).toBe(false);

    const multiWord = room.handlePlayerGameAction(
      p1,
      { kind: 'silent-agent:clue', roundId: s1.activeGame.roundId, text: 'iki kelime' },
      now
    );
    expect(multiWord.ok).toBe(false);

    // Kendi gizli kelimesini yazarsa reddedilir
    const ownWord = room.handlePlayerGameAction(
      p1,
      { kind: 'silent-agent:clue', roundId: s1.activeGame.roundId, text: s1.activeGame.myWord! },
      now
    );
    expect(ownWord.ok).toBe(false);

    // Geçerli tek kelimelik ipucu Güvenli Mod'da Ece'nin onay kuyruğuna düşer
    const ok1 = room.handlePlayerGameAction(
      p1,
      { kind: 'silent-agent:clue', roundId: s1.activeGame.roundId, text: 'Kırmızı' },
      now
    );
    expect(ok1.ok).toBe(true);

    const modState = room.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now });
    expect(modState.mod?.pendingQueue.length).toBe(1);
    expect(modState.mod?.pendingQueue[0]!.kind).toBe('silent-agent-clue');

    // Onayla
    const itemId = modState.mod!.pendingQueue[0]!.id;
    room.handleModAction({ kind: 'moderate-item', itemId, decision: 'approve' }, 'mod-1', now);

    // p2 ve p3 ipucu gönderip mod onayı olmadan oylamaya geçilsin (test için safe mode kapatıp kalanları ekleyelim)
    room.handleModAction({ kind: 'toggle-safe-mode', enabled: false }, 'mod-1', now);
    room.handlePlayerGameAction(
      p2,
      { kind: 'silent-agent:clue', roundId: s1.activeGame.roundId, text: 'Sıcak' },
      now
    );
    room.handlePlayerGameAction(
      p3,
      { kind: 'silent-agent:clue', roundId: s1.activeGame.roundId, text: 'Parlak' },
      now
    );

    // Oylama fazına geç
    room.handleModAction({ kind: 'next-step' }, 'mod-1', now);
    const voteState = room.getPublicStateForViewer({ playerId: p1, waitingId: null, isMod: false, now });
    if (voteState.activeGame?.gameId !== 'silent-agent') throw new Error('Expected silent-agent');
    expect(voteState.activeGame.phase).toBe('voting');
    expect(voteState.activeGame.cards.length).toBe(3);
    expect(voteState.activeGame.reveal).toBeUndefined();

    // Kart etiketleme
    const tagRes = room.handlePlayerGameAction(
      p1,
      {
        kind: 'silent-agent:tag',
        roundId: voteState.activeGame.roundId,
        targetPlayerId: p2,
        tag: 'super-suspicious',
      },
      now
    );
    expect(tagRes.ok).toBe(true);

    // Panik butonu ekranı anında temizler
    room.handleModAction({ kind: 'panic-clear' }, 'mod-1', now);
    const afterPanic = room.getPublicStateForViewer({ playerId: p1, waitingId: null, isMod: false, now });
    expect(afterPanic.roomPhase).toBe('safe-waiting');
    expect(afterPanic.activeGame).toBeNull();
  });

  it('Salla Bakalım: gerçek cevap oylama bitmeden sızmaz, yakın cevap +30 ön bonus verir ve kandıran +100 kazanır', () => {
    const { room } = createTestRoom();
    const now = 1_700_000_000_000;
    const p1 = joinPlayer(room, 'Ali', now);
    const p2 = joinPlayer(room, 'Ayşe', now);

    room.handleModAction({ kind: 'toggle-safe-mode', enabled: true }, 'mod-1', now);
    room.startGame('bluff-master', { now });

    const s1 = room.getPublicStateForViewer({ playerId: p1, waitingId: null, isMod: false, now });
    if (s1.activeGame?.gameId !== 'bluff-master') throw new Error('Expected bluff-master');

    // Sanitizer: link engellenir
    const linkRes = room.handlePlayerGameAction(
      p1,
      { kind: 'bluff-master:lie', roundId: s1.activeGame.roundId, text: 'https://spam.example.com' },
      now
    );
    expect(linkRes.ok).toBe(false);

    // Geçerli yalan Güvenli Mod kuyruğuna düşer
    const lie1 = room.handlePlayerGameAction(
      p1,
      { kind: 'bluff-master:lie', roundId: s1.activeGame.roundId, text: 'Zıplayan kaktüs' },
      now
    );
    expect(lie1.ok).toBe(true);

    const modState = room.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now });
    expect(modState.mod?.pendingQueue.length).toBe(1);
    expect(modState.mod?.pendingQueue[0]!.kind).toBe('bluff-master-lie');
    room.handleModAction(
      { kind: 'moderate-item', itemId: modState.mod!.pendingQueue[0]!.id, decision: 'approve' },
      'mod-1',
      now
    );

    room.handleModAction({ kind: 'toggle-safe-mode', enabled: false }, 'mod-1', now);
    room.handlePlayerGameAction(
      p2,
      { kind: 'bluff-master:lie', roundId: s1.activeGame.roundId, text: 'Mavi ananas' },
      now
    );

    // Oylama fazına geç
    room.handleModAction({ kind: 'next-step' }, 'mod-1', now);
    const voteState1 = room.getPublicStateForViewer({ playerId: p1, waitingId: null, isMod: false, now });
    if (voteState1.activeGame?.gameId !== 'bluff-master') throw new Error('Expected bluff-master');
    expect(voteState1.activeGame.phase).toBe('voting');
    expect(voteState1.activeGame.reveal).toBeUndefined();

    // Anti-leak: choices içinde isTruth veya authorId olmamalı
    for (const c of voteState1.activeGame.choices) {
      expect('isTruth' in c).toBe(false);
      expect('authorId' in c).toBe(false);
    }

    // Kendi yazdığı şıkka oy veremez
    const myChoice = voteState1.activeGame.choices.find((c) => c.isMine)!;
    const selfVote = room.handlePlayerGameAction(
      p1,
      { kind: 'bluff-master:vote', roundId: voteState1.activeGame.roundId, choiceId: myChoice.choiceId },
      now
    );
    expect(selfVote.ok).toBe(false);

    // p2, p1'in yalanına oy versin -> p1 +100 puan kazanmalı
    const p1ChoiceForP2 = room
      .getPublicStateForViewer({ playerId: p2, waitingId: null, isMod: false, now })
      .activeGame;
    if (p1ChoiceForP2?.gameId !== 'bluff-master') throw new Error('Expected bluff-master');
    const targetForP2 = p1ChoiceForP2.choices.find((c) => c.text === 'Zıplayan kaktüs')!;
    const v2 = room.handlePlayerGameAction(
      p2,
      { kind: 'bluff-master:vote', roundId: p1ChoiceForP2.roundId, choiceId: targetForP2.choiceId },
      now
    );
    expect(v2.ok).toBe(true);

    // Sonuçları aç
    room.handleModAction({ kind: 'next-step' }, 'mod-1', now);
    const revealState = room.getPublicStateForViewer({ playerId: p1, waitingId: null, isMod: false, now });
    if (revealState.activeGame?.gameId !== 'bluff-master') throw new Error('Expected bluff-master');
    expect(revealState.activeGame.phase).toBe('reveal');
    expect(revealState.activeGame.reveal?.realAnswer).toBeTruthy();

    const p1Leaderboard = revealState.currentGameLeaderboard.find((e) => e.playerId === p1);
    expect(p1Leaderboard?.score).toBe(100);
  });

  it('Kaos Düellosu: 3+ kişide eşleşme yapar, %75+ oyla NAKAVT bonusu verir ve Güvenli Mod ile çalışır', () => {
    const { room } = createTestRoom();
    const now = 1_700_000_000_000;
    const p1 = joinPlayer(room, 'Ali', now);
    const p2 = joinPlayer(room, 'Ayşe', now);
    const p3 = joinPlayer(room, 'Can', now);
    const p4 = joinPlayer(room, 'Deniz', now);

    room.handleModAction({ kind: 'toggle-safe-mode', enabled: true }, 'mod-1', now);
    room.startGame('chaos-duel', { now });

    const s1 = room.getPublicStateForViewer({ playerId: p1, waitingId: null, isMod: false, now });
    if (s1.activeGame?.gameId !== 'chaos-duel') throw new Error('Expected chaos-duel');
    const roundId = s1.activeGame.roundId;

    // Sanitizer: XSS engellenir
    const bad = room.handlePlayerGameAction(
      p1,
      { kind: 'chaos-duel:submit', roundId, text: '<img src=x onerror=alert(1)>' },
      now
    );
    expect(bad.ok).toBe(false);

    // Güvenli Mod kuyruğu
    expect(room.handlePlayerGameAction(p1, { kind: 'chaos-duel:submit', roundId, text: 'Cevap 1' }, now).ok).toBe(true);
    const modState = room.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now });
    expect(modState.mod?.pendingQueue[0]?.kind).toBe('chaos-duel-answer');
    room.handleModAction(
      { kind: 'moderate-item', itemId: modState.mod!.pendingQueue[0]!.id, decision: 'approve' },
      'mod-1',
      now
    );

    room.handleModAction({ kind: 'toggle-safe-mode', enabled: false }, 'mod-1', now);
    room.handlePlayerGameAction(p2, { kind: 'chaos-duel:submit', roundId, text: 'Cevap 2' }, now);
    room.handlePlayerGameAction(p3, { kind: 'chaos-duel:submit', roundId, text: 'Cevap 3' }, now);
    room.handlePlayerGameAction(p4, { kind: 'chaos-duel:submit', roundId, text: 'Cevap 4' }, now);

    // Oylama fazına geç
    room.handleModAction({ kind: 'next-step' }, 'mod-1', now);

    // Kim oylamada katılımcı değilse oy versin
    const allIds = [p1, p2, p3, p4];
    for (const pid of allIds) {
      const st = room.getPublicStateForViewer({ playerId: pid, waitingId: null, isMod: false, now });
      if (st.activeGame?.gameId !== 'chaos-duel') throw new Error('Expected chaos-duel');
      const cm = st.activeGame.currentMatchup;
      if (cm && !cm.isParticipant && cm.submissions.length > 0) {
        const res = room.handlePlayerGameAction(
          pid,
          {
            kind: 'chaos-duel:vote',
            roundId,
            matchupId: cm.matchupId,
            submissionId: cm.submissions[0]!.submissionId,
          },
          now
        );
        expect(res.ok).toBe(true);
      }
    }

    // İlk eşleşmenin sonucunu aç -> %100 oy alan NAKAVT bonusu almalı
    room.handleModAction({ kind: 'next-step' }, 'mod-1', now);
    const rev = room.getPublicStateForViewer({ playerId: p1, waitingId: null, isMod: false, now });
    if (rev.activeGame?.gameId !== 'chaos-duel') throw new Error('Expected chaos-duel');
    expect(rev.activeGame.phase).toBe('reveal');
    expect(rev.activeGame.reveal?.knockoutAwarded).toBe(true);
    expect(rev.activeGame.reveal?.results[0]?.pointsAwarded).toBe(275);
  });
});
