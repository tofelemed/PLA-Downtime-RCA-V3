import { tzdataProblems } from './tzdata-check';

describe('tzdataProblems (LA-13, Task 1.6)', () => {
  it('reports an unknown zone in use and tzdata older than 2022b', () => {
    expect(tzdataProblems(['Asia/Tehran', 'Mars/Olympus'], '2024a')).toEqual([
      expect.stringContaining('Mars/Olympus'),
    ]);
    expect(tzdataProblems(['Asia/Tehran'], '2021e')).toEqual([
      expect.stringContaining('2022b'),
    ]);
  });

  it('is quiet for valid zones on current data, and for no zones at all', () => {
    expect(tzdataProblems(['Asia/Tehran', 'Europe/Berlin'], '2022b')).toEqual(
      [],
    );
    expect(tzdataProblems([], '2025b')).toEqual([]);
  });

  it('the running runtime knows Iran abolished DST in 2022', () => {
    expect(tzdataProblems(['Asia/Tehran'])).toEqual([]);
  });
});
