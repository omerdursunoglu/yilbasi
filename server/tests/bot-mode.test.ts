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
      now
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

  it('Tüm 10 oyun 4 bot ile hatasız başlatılıp otomatik tick ile ilerler', () => {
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

      expect(room.getPublicStateForViewer({playerId:null,waitingId:null,isMod:true,now}).roomPhase).toBe('podium');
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
      now
    );
    expect(switchRes.ok).toBe(true);

    // 3 koltukla en az 3 kişi isteyen oyun başlatılabilir
    const startRes = room.startGame('poll', { modSessionId: 'mod-1', now });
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
