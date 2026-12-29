const footRewards = [
  'alarm', 'permit', 'engineer', 'evidence', 'medics', 'medicine', 'manifest', 'power',
  'relay', 'frequency', 'auth', 'crane', 'cooling', 'boot', 'crew', 'decoy', 'roster', 'plasma', 'winch',
];
const vehicleRewards = [
  'oxygen-reserve', 'safe-cargo', 'channel-warning', 'quiet-channel', 'ground-crew', 'shuttle-tools',
];

export function escortSupport(ledger, savedProfile) {
  const source = savedProfile === undefined ? ledger : savedProfile, support = {};
  for (const id of footRewards) if (source?.[id] === true) support[id] = true;
  if (Array.isArray(source?.vehicleSupport)) {
    const earned = vehicleRewards.filter(id => source.vehicleSupport.includes(id));
    if (earned.length) support.vehicleSupport = earned;
  }
  const receipt = source?.broadcast;
  if (typeof receipt?.evidence === 'boolean' && typeof receipt.manifest === 'boolean') {
    support.broadcast = { evidence: receipt.evidence, manifest: receipt.manifest };
  }
  return support;
}
