import { describe, expect, it } from 'vitest';
import {
  computeGamePlacements,
  computeOverallScoreForPlayer,
  type CompletedGameRecord,
} from '@yilbasi/shared';
import { RoomManager } from '../src/engine/RoomManager.js';
import { PersistenceStore } from '../src/persistence/sqlite.js';
import { loadGameDataPools, selectManifestQuizQuestions } from '../src/data/loader.js';
import { getStreakMultiplier } from '../src/games/manifestQuiz.js';

const TEST_SECRET = 'test-secret-for-unit-tests-at-least-32-chars';

function createTestRoom(sqlitePath = ':memory:') {
  const store = new PersistenceStore(sqlitePath);
  const room = new RoomManager(store, TEST_SECRET);
  room.setRoomActive(true);
  room.configureEntryPin('2027', false);
  return { store, room };
}

describe('Sunucu Otoriter Oyun Motoru, Race-Condition ve En İyi 5 Oyun Testleri', () => {
  it('reconnectToken ve SQLite snapshot kurtarma çalışır', () => {
    const store = new PersistenceStore(':memory:');
    const room1 = new RoomManager(store, TEST_SECRET);
    room1.setRoomActive(true);
    room1.configureEntryPin('2027', false);
    const now = 1_700_000_100_000;

    const p1 = room1.joinOrReconnectPlayer(
      { nickname: 'Zeynep', deviceId: 'dev-zeynep-01', honeypot: '', formOpenedAt: now - 1500 },
      { ipHash: 'ip-z', isModAuthenticated: false, now }
    );
    const p2 = room1.joinOrReconnectPlayer(
      { nickname: 'Mert', deviceId: 'dev-mert-01', honeypot: '', formOpenedAt: now - 1500 },
      { ipHash: 'ip-m', isModAuthenticated: false, now }
    );
    expect(p1.ok && p2.ok).toBe(true);

    // Güvenli Mod varsayılan AÇIK olmalı
    const initialModView = room1.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now });
    expect(initialModView.safeModeEnabled).toBe(true);
    // Snapshot al ve ikinci bir RoomManager örneğiyle aynı SQLite üzerinden kurtar
    room1.saveSnapshot('crash-sim', now + 700);
    const room2 = new RoomManager(store, TEST_SECRET);
    const recon = room2.reconnectByToken(p1.reconnectToken!, 'dev-zeynep-01', 'ip-z', false);
    expect(recon.ok).toBe(true);
    expect(recon.playerId).toBe(p1.playerId);

    room1.destroy();
    room2.destroy();
    store.close();
  });

  it('Kick & kalıcı ban sonrası aynı IP/cihaz farklı rumuzla tekrar giremez', () => {
    const { store, room } = createTestRoom();
    const now = 1_700_000_200_000;

    const troll = room.joinOrReconnectPlayer(
      { nickname: 'Trol1', deviceId: 'dev-troll-111', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-troll', isModAuthenticated: false, now }
    );
    expect(troll.ok).toBe(true);

    const banAck = room.handleModAction(
      { kind: 'kick-ban-player', playerId: troll.playerId! },
      'mod-ece',
      now + 100
    );
    expect(banAck.ok).toBe(true);

    // Aynı IP farklı cihaz + farklı rumuzla giremez
    const retrySameIp = room.joinOrReconnectPlayer(
      { nickname: 'YeniRumuz', deviceId: 'dev-other-222', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-troll', isModAuthenticated: false, now: now + 200 }
    );
    expect(retrySameIp.ok).toBe(false);
    expect(retrySameIp.code).toBe('BANNED');

    // Farklı IP aynı deviceId ile de giremez
    const retrySameDevice = room.joinOrReconnectPlayer(
      { nickname: 'YeniRumuz2', deviceId: 'dev-troll-111', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-vpn', isModAuthenticated: false, now: now + 300 }
    );
    expect(retrySameDevice.ok).toBe(false);
    expect(retrySameDevice.code).toBe('BANNED');

    room.destroy();
    store.close();
  });

  it('Manifest Quiz: 25 soru havuzu, Kolay->Orta->Zor sıralama, anti-cheat ve seri çarpanı çalışır', () => {
    const pools = loadGameDataPools();
    expect(pools.manifestQuiz).toHaveLength(25);
    expect(new Set(pools.manifestQuiz.map((q) => q.id)).size).toBe(25);

    for (const count of [10, 15, 25] as const) {
      const selected = selectManifestQuizQuestions(pools.manifestQuiz, count, 'progressive');
      expect(selected).toHaveLength(count);
      expect(new Set(selected.map((q) => q.id)).size).toBe(count);

      const rank = { easy: 0, medium: 1, hard: 2 };
      for (let i = 1; i < selected.length; i++) {
        expect(rank[selected[i]!.difficulty]).toBeGreaterThanOrEqual(
          rank[selected[i - 1]!.difficulty]
        );
      }
    }

    expect(getStreakMultiplier(0)).toBe(1);
    expect(getStreakMultiplier(2)).toBe(1);
    expect(getStreakMultiplier(3)).toBe(1.25);
    expect(getStreakMultiplier(4)).toBe(1.25);
    expect(getStreakMultiplier(5)).toBe(1.5);

    const { store, room } = createTestRoom();
    let now = 1_700_000_500_000;

    const p1 = room.joinOrReconnectPlayer(
      { nickname: 'Manifam1', deviceId: 'dev-mq-1111', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-mq1', isModAuthenticated: false, now }
    );
    const p2 = room.joinOrReconnectPlayer(
      { nickname: 'Manifam2', deviceId: 'dev-mq-2222', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-mq2', isModAuthenticated: false, now }
    );
    expect(p1.ok && p2.ok).toBe(true);

    const startAck = room.startGame('manifest-quiz', {
      settings: { questionCount: 10, orderMode: 'progressive', questionDurationSec: 15, revealDurationSec: 6 },
      now,
    });
    expect(startAck.ok).toBe(true);

    const answerLookup = new Map(pools.manifestQuiz.map((q) => [q.id, q.correctIndex]));

    for (let round = 1; round <= 5; round++) {
      const state = room.getPublicStateForViewer({
        playerId: p1.playerId!,
        waitingId: null,
        isMod: false,
        now,
      });
      if (state.activeGame?.gameId !== 'manifest-quiz') throw new Error('Expected manifest-quiz');
      expect(state.activeGame.phase).toBe('question');
      expect(state.activeGame.totalRounds).toBe(10);

      expect(state.activeGame.reveal).toBeUndefined();
      const rawJson = JSON.stringify(state.activeGame);
      expect(rawJson).not.toContain('correctIndex');
      expect(rawJson).not.toContain('funFact');

      const correctIdx = answerLookup.get(state.activeGame.question.id)!;
      const wrongIdx = (correctIdx + 1) % 4;

      const a1 = room.handlePlayerGameAction(
        p1.playerId!,
        { kind: 'manifest-quiz:answer', roundId: state.activeGame.roundId, optionIndex: correctIdx },
        now + 1000
      );
      expect(a1.ok).toBe(true);

      const a1Dup = room.handlePlayerGameAction(
        p1.playerId!,
        { kind: 'manifest-quiz:answer', roundId: state.activeGame.roundId, optionIndex: wrongIdx },
        now + 1200
      );
      expect(a1Dup.ok).toBe(false);

      const a2 = room.handlePlayerGameAction(
        p2.playerId!,
        { kind: 'manifest-quiz:answer', roundId: state.activeGame.roundId, optionIndex: wrongIdx },
        now + 1500
      );
      expect(a2.ok).toBe(true);
      room.tick(now + 1500);

      const revealState = room.getPublicStateForViewer({
        playerId: p1.playerId!,
        waitingId: null,
        isMod: false,
        now: now + 1500,
      });
      if (revealState.activeGame?.gameId !== 'manifest-quiz') throw new Error('Expected reveal');
      expect(revealState.activeGame.phase).toBe('reveal');
      expect(revealState.activeGame.reveal?.correctIndex).toBe(correctIdx);
      expect(revealState.activeGame.reveal?.funFact.length).toBeGreaterThan(10);
      expect(revealState.activeGame.myStreak).toBe(round);

      if (round === 3) {
        expect(revealState.activeGame.mySubmission?.multiplier).toBe(1.25);
      }
      if (round === 5) {
        expect(revealState.activeGame.mySubmission?.multiplier).toBe(1.5);
      }

      now += 2000;
      room.handleModAction({ kind: 'next-step' }, 'mod-ece', now);
    }

    for (let round = 6; round <= 10; round++) {
      now += 16_000;
      room.tick(now);
      now += 7_000;
      room.tick(now);
    }

    const finalState = room.getPublicStateForViewer({
      playerId: p1.playerId!,
      waitingId: null,
      isMod: false,
      now,
    });
    expect(finalState.roomPhase).toBe('podium');
    expect(finalState.podium?.gameId).toBe('manifest-quiz');
    expect(finalState.overallLeaderboard[0]?.playerId).toBe(p1.playerId);
    expect(finalState.overallLeaderboard[0]?.score).toBeGreaterThan(0);

    room.destroy();
    store.close();
  });
});
