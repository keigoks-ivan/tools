// 第三章後半：駕駛蒼焰撞破鐵捲門，在船塢外打三場，打通往貨運道的路口。
export function drydockBreakoutConfig(base, checkpoint = {}) {
  return {
    chapter: 4, breakout: true, name: '撞牆', en: 'BREAK THE WALL', label: '撞牆',
    mission: base.mission, keys: base.keys, touch: base.touch, flee: base.flee, bossDown: base.bossDown,
    support: checkpoint.support, customsClue: checkpoint.customsClue ?? null,
    start: { x: 40, z: 89, yaw: Math.PI, lines: [] },
    restart: { x: 40, z: 89, yaw: Math.PI },
    goal: ['撞過去', '往前衝，撞破大門'],
    waves: [
      {
        title: '門外', sub: '全部打掉', obj: '撞破大門', ram: true,
        go: [40, 38, 13], cp: [40, 43, Math.PI], music: 4,
        list: [['grunt', 16, 2], ['grunt', 64, 2], ['grunt', 40, -14], ['heli', 22, -46, 34], ['heli', 62, -46, 38]],
        reinforce: [['grunt', -8, -30], ['grunt', 84, -24], ['grunt', 40, -60]], arrivals: [.05, .05, .05, .4, .8, 9, 10.5, 12], groundEntry: true,
        lines: [['零號', '門？什麼門。', true]],
      },
      {
        title: '海面上', sub: '起飛', obj: '打下直升機',
        go: [138, 38, 34], cp: [126, 38, Math.PI / 2], music: 5, repair: .16,
        list: [['heli', 144, 14, 48], ['heli', 162, -25, 46], ['heli', 118, -34, 54], ['grunt', 172, 2]], reinforce: [['heli', 190, 20, 50], ['grunt', 104, -20]],
        lines: [],
      },
      {
        title: '路口', sub: '重裝機', obj: '打穿路口',
        go: [163, -105, 32], cp: [153, -97, Math.PI], music: 5, repair: .2,
        list: [['heavy', 202, -88], ['grunt', 183, -100], ['grunt', 146, -142], ['heli', 200, -130, 44]], reinforce: [['heavy', 128, -120], ['grunt', 196, -146]],
        lines: [],
      },
    ],
    down: [['黑犬', '起來。還沒完。']],
    clear: ['路口打通', '車隊出發'],
    end: [['黑犬', '你欠我一台機甲。']],
    fin: ['路口打通', '第 4 章　全速'],
  };
}
