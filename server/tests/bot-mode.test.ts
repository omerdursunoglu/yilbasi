import { wordBank } from '../src/engine/botRunner.js';
import { validateUserContent } from '../src/security/sanitizer.js';

import { describe, expect, it } from 'vitest';
import { GAME_IDS } from '@yilbasi/shared';
import { RoomManager } from '../src/engine/RoomManager.js';
import { PersistenceStore } from '../src/persistence/sqlite.js';

const TEST_SECRET = 'test-secret-for-unit-tests-at-least-32-chars';

function createTestRoom() {
  const store = new PersistenceStore(':memory:');
  const room = new RoomManager(store, TEST_SECRET);
  room.setRoomActive(true);
  room.configureEntryPin('2027', false);
  return { store, room };
}

describe('Test Bot Modu', () => {
  it('Mod bot ekleyebilir, otomatik cevaplamayı açıp kapatabilir ve botları temizleyebilir', () => {
    const { store, room } = createTestRoom();
    const now = 1_700_000_000_000;

    const addRes = room.handleModAction({ kind: 'add-bots', count: 4 }, 'mod-1', now);
    expect(addRes.ok).toBe(true);

    const modState = room.getPublicStateForViewer({
      playerId: null,
      waitingId: null,
      isMod: true,
      now,
    });
    expect(modState.players).toHaveLength(4);
    expect(modState.players.every((p) => p.isBot)).toBe(true);
    expect(modState.mod?.botCount).toBe(4);
    expect(modState.mod?.botsAutoAnswer).toBe(true);

    const toggleOff = room.handleModAction(
      { kind: 'toggle-bot-auto-answer', enabled: false },
      'mod-1',
      now,
    );
    expect(toggleOff.ok).toBe(true);

    const clearRes = room.handleModAction({ kind: 'clear-bots' }, 'mod-1', now);
    expect(clearRes.ok).toBe(true);

    const afterClear = room.getPublicStateForViewer({
      playerId: null,
      waitingId: null,
      isMod: true,
      now,
    });
    expect(afterClear.players).toHaveLength(0);
    expect(afterClear.mod?.botCount).toBe(0);

    store.close();
  });

  it('Tüm 5 oyun 4 bot ile hatasız başlatılıp otomatik tick ile ilerler', () => {
    const { store, room } = createTestRoom();
    let now = 1_700_000_000_000;

    room.handleModAction({ kind: 'add-bots', count: 4 }, 'mod-1', now);

    for (const gameId of GAME_IDS) {
      const startRes = room.startGame(gameId, { modSessionId: 'mod-1', now });
      expect(startRes.ok).toBe(true);

      for (let step = 0; step < 100; step += 1) {
        now += 5000;
        room.tick(now);
        const state = room.getPublicStateForViewer({
          playerId: null,
          waitingId: null,
          isMod: true,
          now,
        });
        if (state.roomPhase !== 'in-game') {
          break;
        }
      }

      expect(
        room.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now }).roomPhase,
      ).toBe('podium');
      room.handleModAction({ kind: 'back-to-lobby' }, 'mod-1', now);
    }

    store.close();
  });

  it('Botsuz test koltukları eklenebilir, geçiş yapılabilir, oyun başlatılabilir ve temizlenebilir', () => {
    const { store, room } = createTestRoom();
    const now = 1_700_000_000_000;

    const addRes = room.handleModAction({ kind: 'add-test-seats', count: 3 }, 'mod-1', now);
    expect(addRes.ok).toBe(true);

    const modState = room.getPublicStateForViewer({
      playerId: null,
      waitingId: null,
      isMod: true,
      now,
    });
    expect(modState.players).toHaveLength(3);
    expect(modState.players.every((p) => p.isTestSeat && !p.isBot)).toBe(true);
    expect(modState.mod?.testSeatCount).toBe(3);
    expect(modState.mod?.botCount).toBe(0);

    const firstSeatId = room.getFirstTestSeatId();
    expect(firstSeatId).toBeTruthy();
    expect(room.canSwitchToTestSeat(firstSeatId!)).toBe(true);

    const switchRes = room.handleModAction(
      { kind: 'switch-test-seat', playerId: firstSeatId! },
      'mod-1',
      now,
    );
    expect(switchRes.ok).toBe(true);

    // 3 koltukla İsim Şehir başlatılabilir
    const startRes = room.startGame('isim', { modSessionId: 'mod-1', now });
    expect(startRes.ok).toBe(true);

    room.handleModAction({ kind: 'back-to-lobby' }, 'mod-1', now);
    const clearRes = room.handleModAction({ kind: 'clear-test-seats' }, 'mod-1', now);
    expect(clearRes.ok).toBe(true);

    const afterClear = room.getPublicStateForViewer({
      playerId: null,
      waitingId: null,
      isMod: true,
      now,
    });
    expect(afterClear.players).toHaveLength(0);
    expect(afterClear.mod?.testSeatCount).toBe(0);

    store.close();
  });
});

it('Botların her harf için beş kategoride kullanılabilir sözcükleri var', () => {
  for (const letter of 'ABCÇDEFGHİKLMNOPRSTUYZ') {
    const row = wordBank.get(letter)!;
    expect(row).toHaveLength(5);
    for (const choices of row)
      for (const word of choices) {
        expect(word.toLocaleUpperCase('tr').startsWith(letter), word).toBe(true);
        expect(validateUserContent(word, { minLength: 2, maxLength: 36 }).ok, word).toBe(true);
      }
  }
});

it('Tek kişi dört botla oynar, botlar itiraz ve oylama yapar, sonuç lige yazılmaz', () => {
  const { room, store } = createTestRoom();
  const now = Date.now();
  const { playerId } = room.ensureModeratorPlayer({ ipHash: 'user', now });
  const state = () => room.getPublicStateForViewer({ playerId, isMod: true, waitingId: null });
  expect(room.startGame('vampir', { now, playerId, practiceBots: 2 }).ok).toBe(false);
  expect(state().players).toHaveLength(1);
  expect(room.startGame('isim', { now, playerId, practiceBots: 4, settings: { rounds: 1 } }).ok).toBe(
    true,
  );
  expect(state().players).toHaveLength(5);
  expect(room.startGame('onu', { now, playerId, practiceBots: 4 }).ok).toBe(false);
  room.tick(now + 9000);
  expect(state().activeGame?.submittedPlayerIds).toHaveLength(4);
  room.handleModAction({ kind: 'next-step' }, 'mod', now + 10000);
  room.tick(now + 15000);
  const review = state().activeGame!;
  if (review.gameId !== 'isim') throw Error();
  expect(review.entries).toHaveLength(20);
  expect(review.entries.filter((e) => e.challenger)).toHaveLength(1);
  const entry = review.entries.find((e) => !e.challenger)!;
  expect(
    room.handlePlayerGameAction(
      playerId,
      { kind: 'party:play', move: 'challenge', target: entry.key, roundId: review.roundId },
      now + 15500,
    ).ok,
  ).toBe(true);
  room.handleModAction({ kind: 'next-step' }, 'mod', now + 16000);
  room.tick(now + 19000);
  room.tick(now + 19500);
  const votes = state().activeGame!;
  if (votes.gameId !== 'isim') throw Error();
  expect(votes.entries.find((e) => e.key === entry.key)?.yes).toBe(3);
  room.handleModAction({ kind: 'next-step' }, 'mod', now + 20000);
  room.handleModAction({ kind: 'next-step' }, 'mod', now + 21000);
  expect(state().podium?.practice).toBe(true);
  expect(state().podium?.rankings).toHaveLength(5);
  expect(state().players).toHaveLength(1);
  expect(state().overallLeaderboard).toHaveLength(0);
  expect(state().gameRecords).toEqual({});
  room.handleModAction({ kind: 'back-to-lobby' }, 'mod', now + 22000);
  expect(room.startGame('vampir', { playerId, practiceBots: 3 }).ok).toBe(true);
  room.handleModAction({ kind: 'back-to-lobby' }, 'mod');
  expect(state().players).toHaveLength(1);
  store.close();
});
