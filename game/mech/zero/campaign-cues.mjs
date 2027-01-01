// True milestones survive pauses and checkpoint reloads. A final battle cue
// starts at contact, after the approach to the marked location.
const footChapters = ['zFall', 'zCord', 'zNorth', 'zRoad', 'zHangar'];

export function footCue(sequel, chapter, done, scenic) {
  if (sequel) {
    if (chapter === 1 && done.has('N4')) return 'lAlarm';
    if (chapter === 2 && done.has('K2')) return 'lFreeze';
    if (chapter === 3 && done.has('F2')) return 'lBoot';
    if (scenic) return 'lHill';
    if (chapter === 1) return 'lNight';
    return chapter === 2 ? 'lCold' : 'lDocks';
  }
  if (chapter === 3 && done.has('KEY')) return 'zKey';
  if (chapter === 5 && done.has('G3')) return 'zIgnite';
  if (scenic) return 'zHill';
  return footChapters[chapter - 1];
}

export function mechCue(sequel, config, wave, engaged, choice) {
  if (!sequel) {
    if (config.hunt) return !engaged ? 'zPursuit' : wave === config.waves.length - 1 ? 'zDuel' : 'zHound';
    if (engaged && config.waves[wave]?.boss) return config.waves[wave].boss.flee ? 'zHound' : 'zDuel';
    return wave >= 4 ? 'zPursuit' : 'zSortie';
  }
  if (config.breakout) return 'lBreak';
  switch (config.chapter) {
    case 4: return config.dash ? engaged && wave === config.waves.length - 1 ? 'lWhale' : wave === 3 && engaged ? 'lBreak' : 'lRush' : choice === 'rescue' ? 'lRescue' : choice === 'artillery' ? 'lBatteryRun' : 'lConvoy';
    case 5: if (config.dash) return wave === config.waves.length - 1 && engaged ? 'lWhale' : (wave === 2 || wave === 4) && engaged ? 'lBreak' : 'lBarrage'; return engaged && wave === config.waves.length - 1 ? 'lAir' : 'lRadio';
    case 6: return !config.dash ? 'lBattery' : wave === 5 && engaged ? 'lCaptain' : wave >= 3 && engaged ? 'lWhale' : 'lLeap';
    case 7: return (wave === 2 || wave === 3) && engaged ? 'lWhale' : 'lBeast';
  }
}
