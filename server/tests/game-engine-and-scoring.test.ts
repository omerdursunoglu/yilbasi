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

describe('Sunucu Otoriter Oyun Motoru, Race-Condition ve En İyi 3 Oyun Testleri', () => {
  it('Aynı tura çift cevap (race condition) gönderimini engeller ve puanı iki kez yazmaz', () => {
    const { store, room } = createTestRoom();
    const now = 1_700_000_000_000;

    const p1 = room.joinOrReconnectPlayer(
      {
        nickname: 'Ali',
        deviceId: 'dev-ali-123456',
        honeypot: '',
        formOpenedAt: now - 3000,
      },
      { ipHash: 'ip-ali', isModAuthenticated: false, now }
    );
    const p2 = room.joinOrReconnectPlayer(
      {
        nickname: 'Ayşe',
        deviceId: 'dev-ayse-123456',
        honeypot: '',
        formOpenedAt: now - 3000,
      },
      { ipHash: 'ip-ayse', isModAuthenticated: false, now }
    );

    expect(p1.ok && p2.ok).toBe(true);

    room.startGame('manifest-arena', { category: 'mixed', now });
    const stateBefore = room.getPublicStateForViewer({
      playerId: p1.playerId!,
      waitingId: null,
      isMod: false,
      now,
    });

    expect(stateBefore.activeGame?.gameId).toBe('manifest-arena');
    if (stateBefore.activeGame?.gameId !== 'manifest-arena') throw new Error('Expected manifest-arena');

    // KRİTİK ANTI-CHEAT: Doğru cevap tur bitmeden istemci JSON'ında yer almamalı!
    expect(stateBefore.activeGame.reveal).toBeUndefined();
    expect(JSON.stringify(stateBefore.activeGame)).not.toContain('correctIndex');

    const roundId = stateBefore.activeGame.roundId;

    // Aynı anda / ardışık çift istek simülasyonu
    const first = room.handlePlayerGameAction(
      p1.playerId!,
      { kind: 'manifest-arena:answer', roundId, optionIndex: 1 },
      now + 1000
    );
    const second = room.handlePlayerGameAction(
      p1.playerId!,
      { kind: 'manifest-arena:answer', roundId, optionIndex: 2 },
      now + 1001
    );

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    expect(second.code).toBe('DUPLICATE_OR_STALE');

    // İkinci oyuncu da cevaplayınca tur reveal'a geçer ve doğru cevap açıklanır
    const p2Ans = room.handlePlayerGameAction(
      p2.playerId!,
      { kind: 'manifest-arena:answer', roundId, optionIndex: 0 },
      now + 1500
    );
    expect(p2Ans.ok).toBe(true);
    room.tick(now + 1600);

    const stateReveal = room.getPublicStateForViewer({
      playerId: p1.playerId!,
      waitingId: null,
      isMod: false,
      now: now + 1600,
    });
    expect(stateReveal.activeGame?.gameId).toBe('manifest-arena');
    if (stateReveal.activeGame?.gameId === 'manifest-arena') {
      expect(stateReveal.activeGame.phase).toBe('reveal');
      expect(stateReveal.activeGame.reveal?.correctIndex).toBeTypeOf('number');
    }

    room.destroy();
    store.close();
  });

  it('En İyi 3 Oyun F1 Genel Sıralama hesaplaması geç katılan oyuncular için adil çalışır', () => {
    const completedGames: CompletedGameRecord[] = [
      {
        id: 'g1',
        gameId: 'manifest-arena',
        finishedAt: 1000,
        results: computeGamePlacements([
          { playerId: 'early', score: 200, joinedAt: 1 }, // 1. -> 25
          { playerId: 'other1', score: 150, joinedAt: 2 }, // 2. -> 18
          { playerId: 'other2', score: 100, joinedAt: 3 }, // 3. -> 15
          { playerId: 'other3', score: 50, joinedAt: 4 }, // 4. -> 12
        ]),
      },
      {
        id: 'g2',
        gameId: 'common-mind',
        finishedAt: 2000,
        results: computeGamePlacements([
          { playerId: 'other1', score: 300, joinedAt: 2 }, // 25
          { playerId: 'other2', score: 200, joinedAt: 3 }, // 18
          { playerId: 'other3', score: 150, joinedAt: 4 }, // 15
          { playerId: 'early', score: 50, joinedAt: 1 }, // 4. -> 12
        ]),
      },
      {
        id: 'g3',
        gameId: 'who-among-us',
        finishedAt: 3000,
        results: computeGamePlacements([
          { playerId: 'late', score: 500, joinedAt: 10 }, // 1. -> 25
          { playerId: 'other1', score: 250, joinedAt: 2 }, // 2. -> 18
          { playerId: 'early', score: 100, joinedAt: 1 }, // 3. -> 15
        ]),
      },
      {
        id: 'g4',
        gameId: 'emoji-cipher',
        finishedAt: 4000,
        results: computeGamePlacements([
          { playerId: 'late', score: 450, joinedAt: 10 }, // 1. -> 25
          { playerId: 'early', score: 100, joinedAt: 1 }, // 2. -> 18
        ]),
      },
      {
        id: 'g5',
        gameId: 'midnight-panic',
        finishedAt: 5000,
        results: computeGamePlacements([
          { playerId: 'late', score: 300, joinedAt: 10 }, // 1. -> 25
          { playerId: 'other1', score: 200, joinedAt: 2 }, // 2. -> 18
          { playerId: 'early', score: 120, joinedAt: 1 }, // 3. -> 15
        ]),
      },
    ];

    // Geç katılan oyuncu sadece son 3 oyunda oynayıp 3 birincilik aldı: 25+25+25 = 75
    const lateSummary = computeOverallScoreForPlayer('late', completedGames, 3);
    expect(lateSummary.gamesPlayedCount).toBe(3);
    expect(lateSummary.bestGamePoints).toEqual([25, 25, 25]);
    expect(lateSummary.overallPoints).toBe(75);

    // Erken katılan oyuncu 5 oyunda oynadı (25, 12, 15, 18, 15) -> En iyi 3'ü: 25 + 18 + 15 = 58
    const earlySummary = computeOverallScoreForPlayer('early', completedGames, 3);
    expect(earlySummary.gamesPlayedCount).toBe(5);
    expect(earlySummary.bestGamePoints).toEqual([25, 18, 15]);
    expect(earlySummary.overallPoints).toBe(58);

    // Geç katılan kişi erken katılanı geçebildi!
    expect(lateSummary.overallPoints).toBeGreaterThan(earlySummary.overallPoints);

    // Moderatör "Tümü" seçerse 5 oyun toplanır: 25+18+15+15+12 = 85
    const earlyAll = computeOverallScoreForPlayer('early', completedGames, 'all');
    expect(earlyAll.overallPoints).toBe(85);
  });

  it('Güvenli Mod ön-onay kuyruğu, reconnectToken ve SQLite snapshot kurtarma çalışır', () => {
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

    room1.startGame('who-manifested', { now });
    const gState = room1.getPublicStateForViewer({ playerId: p1.playerId!, waitingId: null, isMod: false, now });
    if (gState.activeGame?.gameId !== 'who-manifested') throw new Error('Expected who-manifested');

    // Zeynep manifest gönderir -> Güvenli Mod açık olduğu için moderatör kuyruğuna düşer
    room1.handlePlayerGameAction(
      p1.playerId!,
      {
        kind: 'who-manifested:submit',
        roundId: gState.activeGame.roundId,
        text: '2027de dünya turu!',
      },
      now + 500
    );

    const modView = room1.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now: now + 500 });
    expect(modView.mod?.pendingQueue.length).toBe(1);
    const pendingId = modView.mod!.pendingQueue[0]!.id;

    // Ece onaylar
    room1.handleModAction({ kind: 'moderate-item', itemId: pendingId, decision: 'approve' }, 'mod-1', now + 600);
    const playerViewAfterApprove = room1.getPublicStateForViewer({
      playerId: p1.playerId!,
      waitingId: null,
      isMod: false,
      now: now + 600,
    });
    if (playerViewAfterApprove.activeGame?.gameId === 'who-manifested') {
      expect(playerViewAfterApprove.activeGame.myManifestStatus).toBe('approved');
    }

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

  it('Emoji Şifresi gizli hedefi anlatıcı dışındaki oyunculara sızdırmaz', () => {
    const { store, room } = createTestRoom();
    const now = 1_700_000_300_000;

    const p1 = room.joinOrReconnectPlayer(
      { nickname: 'Oyuncu1', deviceId: 'dev-o1-1234', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-o1', isModAuthenticated: false, now }
    );
    const p2 = room.joinOrReconnectPlayer(
      { nickname: 'Oyuncu2', deviceId: 'dev-o2-1234', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-o2', isModAuthenticated: false, now }
    );
    expect(p1.ok && p2.ok).toBe(true);

    room.startGame('emoji-cipher', { now });
    const v1 = room.getPublicStateForViewer({ playerId: p1.playerId!, waitingId: null, isMod: false, now });
    const v2 = room.getPublicStateForViewer({ playerId: p2.playerId!, waitingId: null, isMod: false, now });

    if (v1.activeGame?.gameId !== 'emoji-cipher' || v2.activeGame?.gameId !== 'emoji-cipher') {
      throw new Error('Expected emoji-cipher');
    }

    const narratorIsP1 = v1.activeGame.narratorId === p1.playerId;
    const narratorView = narratorIsP1 ? v1.activeGame : v2.activeGame;
    const guesserView = narratorIsP1 ? v2.activeGame : v1.activeGame;

    expect(narratorView.secretTargetForNarrator).not.toBeNull();
    expect(guesserView.secretTargetForNarrator).toBeNull();

    room.destroy();
    store.close();
  });

  it('Ortak Zihin cevapları gruplar, moderatör birleştirir ve çoğunluğa puan verir', () => {
    const { store, room } = createTestRoom();
    const now = 1_700_000_400_000;

    // Güvenli modu kapatıp akışı doğrudan test et
    room.handleModAction({ kind: 'toggle-safe-mode', enabled: false }, 'mod-1', now);

    const p1 = room.joinOrReconnectPlayer(
      { nickname: 'Deniz', deviceId: 'dev-deniz-1', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-1', isModAuthenticated: false, now }
    );
    const p2 = room.joinOrReconnectPlayer(
      { nickname: 'Ege', deviceId: 'dev-ege-2', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-2', isModAuthenticated: false, now }
    );
    const p3 = room.joinOrReconnectPlayer(
      { nickname: 'Can', deviceId: 'dev-can-3', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-3', isModAuthenticated: false, now }
    );

    room.startGame('common-mind', { now });
    const s1 = room.getPublicStateForViewer({ playerId: p1.playerId!, waitingId: null, isMod: false, now });
    if (s1.activeGame?.gameId !== 'common-mind') throw new Error('Expected common-mind');
    const roundId = s1.activeGame.roundId;

    room.handlePlayerGameAction(p1.playerId!, { kind: 'common-mind:submit', roundId, text: 'Mandalina' }, now + 100);
    room.handlePlayerGameAction(p2.playerId!, { kind: 'common-mind:submit', roundId, text: 'mandalinalar' }, now + 200);
    room.handlePlayerGameAction(p3.playerId!, { kind: 'common-mind:submit', roundId, text: 'Tombala' }, now + 300);

    // Hepsi cevaplayınca tick review fazına geçer
    room.tick(now + 400);
    const reviewState = room.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now: now + 400 });
    if (reviewState.activeGame?.gameId !== 'common-mind') throw new Error('Expected common-mind');
    expect(reviewState.activeGame.phase).toBe('review');

    const grpA = reviewState.activeGame.groups.find((g) => g.displayText === 'Mandalina')!;
    const grpB = reviewState.activeGame.groups.find((g) => g.displayText === 'mandalinalar')!;
    expect(grpA && grpB).toBeTruthy();

    // Ece iki benzer grubu tek tıkla birleştirir ve sonuçları açar
    room.handleModAction(
      {
        kind: 'common-mind:merge-groups',
        roundId,
        sourceGroupId: grpB.groupId,
        targetGroupId: grpA.groupId,
      },
      'mod-1',
      now + 500
    );
    room.handleModAction({ kind: 'common-mind:finalize', roundId }, 'mod-1', now + 600);

    const revealState = room.getPublicStateForViewer({ playerId: p1.playerId!, waitingId: null, isMod: false, now: now + 600 });
    expect(revealState.currentGameLeaderboard[0]!.score).toBe(revealState.currentGameLeaderboard[1]!.score);
    expect(revealState.currentGameLeaderboard[0]!.score).toBeGreaterThan(
      revealState.currentGameLeaderboard[2]!.score
    );

    room.destroy();
    store.close();
  });

  it('Gece Yarısı Paniği kelime doğrulama, bomba devri, patlama ve AFK geri dönüşü çalışır', () => {
    const { store, room } = createTestRoom();
    const now = 1_700_000_500_000;

    const p1 = room.joinOrReconnectPlayer(
      { nickname: 'Buse', deviceId: 'dev-buse-1', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-b1', isModAuthenticated: false, now }
    );
    const p2 = room.joinOrReconnectPlayer(
      { nickname: 'Emre', deviceId: 'dev-emre-2', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-e2', isModAuthenticated: false, now }
    );
    expect(p1.ok && p2.ok).toBe(true);

    room.startGame('midnight-panic', { now });
    const s = room.getPublicStateForViewer({ playerId: p1.playerId!, waitingId: null, isMod: false, now });
    if (s.activeGame?.gameId !== 'midnight-panic') throw new Error('Expected midnight-panic');

    const holderId = s.activeGame.currentHolderId!;
    const otherId = holderId === p1.playerId ? p2.playerId! : p1.playerId!;
    const letter = s.activeGame.letter;

    // Yanlış harfle başlayan kelime reddedilir
    const wrongLetterChar = letter.toLowerCase() === 'z' ? 'A' : 'Z';
    const wrongWordRes = room.handlePlayerGameAction(
      holderId,
      {
        kind: 'midnight-panic:word',
        roundId: s.activeGame.roundId,
        word: `${wrongLetterChar}deneme`,
      },
      now + 1000
    );
    expect(wrongWordRes.ok).toBe(false);

    // Geçerli kelime ile bomba diğer oyuncuya geçer ve süre kısalır
    const validRes = room.handlePlayerGameAction(
      holderId,
      {
        kind: 'midnight-panic:word',
        roundId: s.activeGame.roundId,
        word: `${letter}elma`,
      },
      now + 1500
    );
    expect(validRes.ok).toBe(true);

    const afterPass = room.getPublicStateForViewer({ playerId: otherId, waitingId: null, isMod: false, now: now + 1500 });
    if (afterPass.activeGame?.gameId !== 'midnight-panic') throw new Error('Expected midnight-panic');
    expect(afterPass.activeGame.currentHolderId).toBe(otherId);
    expect(afterPass.activeGame.turnDurationMs).toBe(9500);

    // Süre dolduğunda tutan oyuncunun elinde bomba patlar ve tur biter
    room.tick(now + 1500 + 10_000);
    const afterBoom = room.getPublicStateForViewer({ playerId: holderId, waitingId: null, isMod: false, now: now + 11500 });
    if (afterBoom.activeGame?.gameId !== 'midnight-panic') throw new Error('Expected midnight-panic');
    expect(afterBoom.activeGame.phase).toBe('round-over');
    expect(afterBoom.activeGame.eliminatedPlayerIds).toContain(otherId);

    room.destroy();
    store.close();
  });

  it('Oyun ayarları özelleştirilebilir, reveal/review adımları moderatör geçene kadar sohbet modunda bekler ve canlı süre ayarlanır', () => {
    const store = new PersistenceStore(':memory:');
    const room = new RoomManager(store, TEST_SECRET);
    room.setRoomActive(true);
    room.configureEntryPin('2027', false);
    const now = 1_700_000_600_000;

    const p1 = room.joinOrReconnectPlayer(
      { nickname: 'Ece', deviceId: 'dev-ece-11', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-ece', isModAuthenticated: true, now }
    );
    const p2 = room.joinOrReconnectPlayer(
      { nickname: 'Kaan', deviceId: 'dev-kaan-22', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-kaan', isModAuthenticated: false, now }
    );
    expect(p1.ok && p2.ok).toBe(true);

    // Manifest Arenası özel ayarlar: 3 soru, 40 sn soru süresi, herkes bitirince otomatik geçme kapalı
    const updRes = room.handleModAction(
      {
        kind: 'update-game-settings',
        payload: {
          gameId: 'manifest-arena',
          settings: {
            rounds: 3,
            questionDurationSec: 40,
            revealDurationSec: 0,
            autoAdvanceOnAllDone: false,
          },
        },
      },
      'mod-ece',
      now
    );
    expect(updRes.ok).toBe(true);

    room.startGame('manifest-arena', { now });
    let state = room.getPublicStateForViewer({
      playerId: p1.playerId!,
      waitingId: null,
      isMod: true,
      now,
    });
    if (state.activeGame?.gameId !== 'manifest-arena') throw new Error('Expected manifest-arena');
    expect(state.activeGame.totalRounds).toBe(3);
    expect(state.activeGame.endsAt).toBe(now + 40_000);

    // Herkes cevaplasa bile autoAdvanceOnAllDone=false olduğu için hemen reveal'a geçmez
    const rId = state.activeGame.roundId;
    room.handlePlayerGameAction(p1.playerId!, { kind: 'manifest-arena:answer', roundId: rId, optionIndex: 0 }, now + 1000);
    room.handlePlayerGameAction(p2.playerId!, { kind: 'manifest-arena:answer', roundId: rId, optionIndex: 1 }, now + 1200);
    room.tick(now + 2000);
    state = room.getPublicStateForViewer({ playerId: p1.playerId!, waitingId: null, isMod: true, now: now + 2000 });
    if (state.activeGame?.gameId !== 'manifest-arena') throw new Error('Expected manifest-arena');
    expect(state.activeGame.phase).toBe('question');

    // Canlı +15 sn ekleme çalışır
    const addTime = room.handleModAction({ kind: 'adjust-timer', deltaSec: 15 }, 'mod-ece', now + 3000);
    expect(addTime.ok).toBe(true);
    state = room.getPublicStateForViewer({ playerId: p1.playerId!, waitingId: null, isMod: true, now: now + 3000 });
    if (state.activeGame?.gameId !== 'manifest-arena') throw new Error('Expected manifest-arena');
    expect(state.activeGame.endsAt).toBe(now + 55_000);

    // Süre dolunca reveal fazına geçer ve revealDurationSec=0 olduğu için sohbet modunda (endsAt=null) bekler
    room.tick(now + 56_000);
    state = room.getPublicStateForViewer({ playerId: p1.playerId!, waitingId: null, isMod: true, now: now + 56_000 });
    if (state.activeGame?.gameId !== 'manifest-arena') throw new Error('Expected manifest-arena');
    expect(state.activeGame.phase).toBe('reveal');
    expect(state.activeGame.endsAt).toBeNull();

    // Uzun süre geçse bile moderatör geçmeden sonraki soruya atlamaz
    room.tick(now + 600_000);
    state = room.getPublicStateForViewer({ playerId: p1.playerId!, waitingId: null, isMod: true, now: now + 600_000 });
    if (state.activeGame?.gameId !== 'manifest-arena') throw new Error('Expected manifest-arena');
    expect(state.activeGame.phase).toBe('reveal');
    expect(state.activeGame.roundNumber).toBe(1);

    // Moderatör next-step deyince 2. soruya geçer
    room.handleModAction({ kind: 'next-step' }, 'mod-ece', now + 601_000);
    state = room.getPublicStateForViewer({ playerId: p1.playerId!, waitingId: null, isMod: true, now: now + 601_000 });
    if (state.activeGame?.gameId !== 'manifest-arena') throw new Error('Expected manifest-arena');
    expect(state.activeGame.phase).toBe('question');
    expect(state.activeGame.roundNumber).toBe(2);

    // Canlı olarak Süresiz Yap (makeManual) aktif soruyu sohbet moduna alabilir
    const makeManual = room.handleModAction({ kind: 'adjust-timer', makeManual: true }, 'mod-ece', now + 602_000);
    expect(makeManual.ok).toBe(true);
    state = room.getPublicStateForViewer({ playerId: p1.playerId!, waitingId: null, isMod: true, now: now + 602_000 });
    if (state.activeGame?.gameId !== 'manifest-arena') throw new Error('Expected manifest-arena');
    expect(state.activeGame.endsAt).toBeNull();

    // Snapshot & varsayılana sıfırlama kontrolü
    const roomReloaded = new RoomManager(store, TEST_SECRET);
    const reloadedState = roomReloaded.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now: now + 603_000 });
    expect(reloadedState.gameSettings['manifest-arena'].rounds).toBe(3);
    expect(reloadedState.gameSettings['manifest-arena'].questionDurationSec).toBe(40);

    roomReloaded.handleModAction({ kind: 'reset-game-settings', gameId: 'manifest-arena' }, 'mod-ece', now + 604_000);
    const resetState = roomReloaded.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now: now + 604_000 });
    expect(resetState.gameSettings['manifest-arena'].rounds).toBe(5);
    expect(resetState.gameSettings['manifest-arena'].questionDurationSec).toBe(25);

    room.destroy();
    roomReloaded.destroy();
    store.close();
  });

  it('Gece Yarısı Paniği özel tur sayısı ve bomba süre ayarlarını uygular, tur sonunu moderatöre bırakır', () => {
    const { store, room } = createTestRoom();
    const now = 1_700_000_700_000;

    room.joinOrReconnectPlayer(
      { nickname: 'Defne', deviceId: 'dev-defne-1', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-d1', isModAuthenticated: true, now }
    );
    room.joinOrReconnectPlayer(
      { nickname: 'Arda', deviceId: 'dev-arda-2', honeypot: '', formOpenedAt: now - 2000 },
      { ipHash: 'ip-a2', isModAuthenticated: false, now }
    );

    room.handleModAction(
      {
        kind: 'update-game-settings',
        payload: {
          gameId: 'midnight-panic',
          settings: {
            rounds: 2,
            initialTurnSec: 15,
            minTurnSec: 8,
            stepDecreaseMs: 1000,
            roundOverDurationSec: 0,
          },
        },
      },
      'mod-ece',
      now
    );

    room.startGame('midnight-panic', { now });
    let s = room.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now });
    if (s.activeGame?.gameId !== 'midnight-panic') throw new Error('Expected midnight-panic');
    expect(s.activeGame.totalRounds).toBe(2);
    expect(s.activeGame.turnDurationMs).toBe(15_000);

    // Bomba patlayınca round-over fazında mod geçene kadar bekler
    room.tick(now + 16_000);
    s = room.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now: now + 16_000 });
    if (s.activeGame?.gameId !== 'midnight-panic') throw new Error('Expected midnight-panic');
    expect(s.activeGame.phase).toBe('round-over');
    expect(s.activeGame.roundOverEndsAt).toBeNull();

    room.tick(now + 120_000);
    s = room.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now: now + 120_000 });
    if (s.activeGame?.gameId !== 'midnight-panic') throw new Error('Expected midnight-panic');
    expect(s.activeGame.phase).toBe('round-over');

    room.handleModAction({ kind: 'next-step' }, 'mod-ece', now + 121_000);
    s = room.getPublicStateForViewer({ playerId: null, waitingId: null, isMod: true, now: now + 121_000 });
    if (s.activeGame?.gameId !== 'midnight-panic') throw new Error('Expected midnight-panic');
    expect(s.activeGame.phase).toBe('playing');
    expect(s.activeGame.roundNumber).toBe(2);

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
    expect(finalState.overallLeaderboard[0]?.score).toBe(25);

    room.destroy();
    store.close();
  });
});
