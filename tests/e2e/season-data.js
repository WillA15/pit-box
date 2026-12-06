// Shared expectations derived from the bundled snapshot, so tests keep working as rounds are added.
import { readFileSync } from 'node:fs';

const season = JSON.parse(readFileSync(new URL('../../public/data/season.json', import.meta.url), 'utf8'));
const completed = season.races.filter((r) => r.status === 'completed');

export { season };
export const latest = completed[completed.length - 1];
export const completedCount = completed.length;
export const raceCount = season.races.length;
export const driverCount = season.driverStandings.length;
export const constructorCount = season.constructorStandings.length;
// Round 1 label shown on the round picker.
export const winnerId = latest.results[0].driverId;
