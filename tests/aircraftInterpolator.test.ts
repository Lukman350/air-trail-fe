import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { Cat021Interpolator } from '@/features/traffic/model/interpolator';
import type { Cat021 } from '@/features/traffic/model/cat021';

let frame: () => void = () => {};
let frameTime = 0;
globalThis.requestAnimationFrame = (callback) => {
  frame = () => callback((frameTime += 1000));
  return 1;
};
globalThis.cancelAnimationFrame = () => {};

// 360 kt due east on the equator: about 185 m, or 0.00167 degrees, per second
const report = (longitude: number, positionTimeMs: number, heading = 90) =>
  ({ latitude: 0, longitude, heading, speed: 360, flightLevel: 300, positionTimeMs }) as Cat021;

function setup(config?: ConstructorParameters<typeof Cat021Interpolator>[0]) {
  const drawn: Partial<Cat021> = {};
  const gone: string[] = [];
  const interpolator = new Cat021Interpolator(config);
  interpolator.start((_, data) => Object.assign(drawn, data), (id) => gone.push(id));
  const at = (ms: number) => {
    setSystemTime(new Date(ms));
    frame();
    return drawn;
  };
  return { interpolator, at, gone };
}

const T = 1_000_000;
afterEach(() => {
  setSystemTime();
});

test('keeps moving when a poll repeats the same report', () => {
  const { interpolator, at } = setup();
  at(T);
  interpolator.updateAircraft('a', report(100, T));
  const before = at(T + 10_000).longitude!;
  interpolator.updateAircraft('a', report(100, T));
  expect(at(T + 10_000).longitude).toBeCloseTo(before, 6);
  expect(at(T + 11_000).longitude! - before).toBeCloseTo(0.00167, 4);
});

test('glides to a corrected position and turns the short way', () => {
  const { interpolator, at } = setup();
  at(T);
  interpolator.updateAircraft('a', report(100, T, 350));
  const before = at(T + 10_000).longitude!;
  interpolator.updateAircraft('a', { ...report(99.998, T + 10_000, 10), latitude: 0.0164, speed: 0 });
  expect(at(T + 10_000).longitude).toBeCloseTo(before, 6);
  // Halfway the 20 degrees, plus 1.5 s of a turn of 2 degrees a second
  expect(at(T + 11_500).heading).toBeCloseTo(3, 3);
  expect(at(T + 18_000).longitude).toBeLessThan(99.9979);
  expect(at(T + 25_000).longitude).toBeCloseTo(99.998, 6);
});

test('reports an aircraft as gone once its position is 2 minutes old', () => {
  const { interpolator, at, gone } = setup();
  at(T);
  interpolator.updateAircraft('a', { ...report(100, T - 115_000), flightLevel: 80 });
  at(T + 5_000);
  expect(gone).toEqual([]);
  at(T + 5_001);
  expect(gone).toEqual(['a']);
});

test('a high aircraft that no sensor sees flies on for 10 minutes, a circling one waits', () => {
  const { interpolator, at, gone } = setup();
  const repeat = (ms: number, circling?: boolean) => {
    setSystemTime(new Date(ms));
    interpolator.updateAircraft('a', { ...report(100, T), circling });
    return at(ms).longitude!;
  };
  at(T);
  expect(repeat(T + 300_000)).toBeCloseTo(100.4996, 2);
  expect(repeat(T + 600_000)).toBeCloseTo(100.999, 2);
  expect(gone).toEqual([]);
  repeat(T + 600_001);
  expect(gone).toEqual(['a']);

  interpolator.removeAircraft('a');
  at(T);
  expect(repeat(T + 30_000, true)).toBeCloseTo(100.05, 3);
  expect(repeat(T + 300_000, true)).toBeCloseTo(100.05, 3);
});

test('after 10 minutes a lost aircraft turns smoothly to its destination, and stops there', () => {
  const { interpolator, at, gone } = setup();
  // 0.999 degrees east after 10 minutes; the destination is north of there
  const lost = { ...report(100, T), destination: [101, 0.5] as [number, number] };
  let before: { latitude: number; longitude: number; heading: number } | undefined;

  for (let second = 590; second <= 720; second++) {
    setSystemTime(new Date(T + second * 1000));
    interpolator.updateAircraft('a', lost);
    const { latitude, longitude, heading } = { ...at(T + second * 1000) } as Required<Pick<Cat021, 'latitude' | 'longitude' | 'heading'>>;

    if (before) {
      // 185 m a second, and a degree of turn
      expect(Math.hypot(latitude - before.latitude, longitude - before.longitude)).toBeCloseTo(0.00167, 4);
      expect(Math.abs(((heading - before.heading + 540) % 360) - 180)).toBeLessThan(1.1);
    }
    before = { latitude, longitude, heading };
  }
  expect(Math.min(before!.heading, 360 - before!.heading)).toBeLessThan(15);

  setSystemTime(new Date(T + 1_700_000));
  interpolator.updateAircraft('a', lost);
  expect(at(T + 1_700_000).latitude).toBeCloseTo(0.5, 2);
  expect(at(T + 1_700_000).longitude).toBeCloseTo(101, 2);
  expect(gone).toEqual([]);

  setSystemTime(new Date(T + 1_800_001));
  interpolator.updateAircraft('a', lost);
  at(T + 1_800_001);
  expect(gone).toEqual(['a']);
});

test('removes a landed aircraft 20 seconds after its last position, even while the backend repeats it', () => {
  const { interpolator, at, gone } = setup();
  at(T);
  interpolator.updateAircraft('a', { ...report(100, T), flightLevel: 0.75 });
  at(T + 15_000);
  interpolator.updateAircraft('a', { ...report(100, T), flightLevel: 0.75 });
  at(T + 20_000);
  expect(gone).toEqual([]);
  at(T + 20_001);
  expect(gone).toEqual(['a']);
});

test('reports an aircraft without updates as gone', () => {
  const { interpolator, at, gone } = setup();
  at(T);
  interpolator.updateAircraft('a', report(100, T));
  at(T + 30_001);
  expect(gone).toEqual(['a']);
});

test('keeps a target of the ground radar for 2 minutes, but does not let it drift away', () => {
  const { interpolator, at, gone } = setup();
  at(T);
  interpolator.updateAircraft('a', groundReport(0, 100, T));
  const stopped = at(T + 12_000).longitude!;
  interpolator.updateAircraft('a', groundReport(0, 100, T));
  expect(at(T + 25_000).longitude).toBeCloseTo(stopped, 6);
  expect(gone).toEqual([]);
});

// 0.0001 degree is 11 m. The reported heading and speed are wrong on purpose.
const groundReport = (latitude: number, longitude: number, positionTimeMs: number) =>
  ({ latitude, longitude, positionTimeMs, heading: 200, speed: 10, flightLevel: 0, onGround: true, asterixType: 'Cat062' }) as Cat021;

test('a parked aircraft does not follow the jitter of the ground radar', () => {
  const { interpolator, at } = setup();
  at(T);
  for (let i = 0; i < 10; i++) {
    interpolator.updateAircraft('a', groundReport(i % 2 ? 0.0001 : 0, 100, T + i * 6000));
    expect(at(T + i * 6000 + 3000)).toMatchObject({ latitude: 0, longitude: 100, heading: 200 });
  }
});

test('a taxiing aircraft follows its real path around a corner, nose first', () => {
  const { interpolator, at } = setup();
  at(T);
  // 60 m every 6 s: east for a minute, then north
  for (let i = 0; i <= 20; i++) {
    interpolator.updateAircraft('a', groundReport(Math.max(0, i - 10) * 0.00054, 100 + Math.min(i, 10) * 0.00054, T + i * 6000));
    for (let second = 0; second < 6; second++) at(T + i * 6000 + second * 1000);
    if (i === 10) expect(at(T + 65_500).heading).toBeCloseTo(90, 0);
  }
  const { heading, longitude, latitude } = at(T + 126_000);
  expect(Math.min(heading!, 360 - heading!)).toBeLessThan(5);
  expect(longitude).toBeCloseTo(100.0054, 4);
  // 8 s late, and the length of the rope behind
  expect(latitude).toBeCloseTo((126 - 8 - 60) * 0.00009 - 0.000135, 4);
});

test('a departing aircraft is no longer drawn late once it is fast', () => {
  const { interpolator, at } = setup();
  at(T);
  interpolator.updateAircraft('a', groundReport(0, 100, T));
  expect(interpolator.getDelay('a')).toBe(8000);
  [40, 70, 100, 130, 150, 160].forEach((speed, i) => {
    at(T + (i + 1) * 6000);
    interpolator.updateAircraft('a', { ...groundReport(0, 100 + (i + 1) * 0.002, T + (i + 1) * 6000), speed, onGround: speed < 50 });
  });
  expect(interpolator.getDelay('a')).toBe(0);
});

test('without ground animation, ground traffic only moves when a report comes in', () => {
  const { interpolator, at } = setup({ animateGround: false });
  at(T);
  interpolator.updateAircraft('a', groundReport(0, 100, T));
  expect(at(T + 5_000).longitude).toBe(100);
  interpolator.updateAircraft('a', groundReport(0, 100.001, T + 6_000));
  // At once, apart from the 15 m rope
  const moved = at(T + 6_000);
  expect(moved.longitude).toBeCloseTo(100.001 - 0.000135, 5);
  expect(moved.heading).toBeCloseTo(90, 3);
  const { longitude } = moved;
  expect(at(T + 11_000).longitude).toBe(longitude!);
  expect(interpolator.getDelay('a')).toBe(0);
});

test('keeps turning between reports, and then flies straight', () => {
  const { interpolator, at } = setup();
  at(T);
  interpolator.updateAircraft('a', report(100, T, 90));
  at(T + 5_000);
  // 3 degrees a second to the left
  interpolator.updateAircraft('a', report(100.008, T + 5_000, 75));
  expect(at(T + 10_000).heading).toBeCloseTo(60, 3);
  expect(at(T + 30_000).heading).toBeCloseTo(39, 3);
  const { latitude, longitude } = at(T + 30_000);
  const next = { ...at(T + 31_000) };
  // Moves where it points
  expect((Math.atan2(next.longitude! - longitude!, next.latitude! - latitude!) * 180) / Math.PI).toBeCloseTo(39, 1);
});

test('an aircraft that only radar sees is drawn late, on the way it really flew', () => {
  const { interpolator, at } = setup();
  // 360 kt due east, and at 100.05 (30 s) at once due south
  const radar = (second: number) => {
    const east = Math.min(second, 30) / 600;
    return { ...report(100 + east, T + second * 1000, second > 30 ? 180 : 90), latitude: east - second / 600, asterixType: 'Cat048', sacSicName: 'TPG2' } as Cat021;
  };
  for (let second = 0; second <= 60; second++) {
    const { latitude, longitude, heading } = at(T + second * 1000);
    if (second > 20) {
      // Metres from the two lines it flew along
      const aside = Math.min(Math.abs(latitude!), Math.abs(longitude! - 100.05)) * 111_195;
      expect(aside).toBeLessThan(120);
      expect(heading!).toBeGreaterThan(89);
      expect(heading!).toBeLessThan(181);
    }
    if (second % 5 === 0) interpolator.updateAircraft('a', radar(second));
  }
  expect(interpolator.getDelay('a')).toBe(8000);
  // 22 seconds after the corner
  expect(at(T + 60_000).latitude).toBeCloseTo(-22 / 600, 4);
});

test('when radar takes over, an aircraft falls behind slowly and is not pulled aside', () => {
  const { interpolator, at } = setup();
  // The radar sees it 0.01 degrees, 1.1 km, further north
  const seen = (second: number) => ({ ...report(100 + second / 600, T + second * 1000), latitude: second > 20 ? 0.01 : 0, asterixType: second > 20 ? 'Cat048' : 'Cat021', sacSicName: 'TPG2' }) as Cat021;
  let last = { latitude: 0, longitude: 100 };
  at(T);
  interpolator.updateAircraft('a', seen(0));
  for (let second = 1; second <= 90; second++) {
    const { latitude, longitude } = at(T + second * 1000);
    expect((latitude! - last.latitude) * 111_195).toBeLessThan(81);
    // At least 60% of its speed
    expect((longitude! - last.longitude) * 600).toBeGreaterThan(0.6);
    last = { latitude: latitude!, longitude: longitude! };
    if (second % 5 === 0) interpolator.updateAircraft('a', seen(second));
  }
  expect(last.latitude).toBeCloseTo(0.01, 4);
  expect(last.longitude).toBeCloseTo(100 + 82 / 600, 4);
});

test('a radar track slides slowly to a corrected position', () => {
  const { interpolator, at } = setup();
  const radar = (latitude: number, positionTimeMs: number) => ({ ...report(100, positionTimeMs), latitude, speed: 0, asterixType: 'Cat048' }) as Cat021;
  at(T);
  interpolator.updateAircraft('a', radar(0, T));
  at(T + 4_000);
  interpolator.updateAircraft('a', radar(0.002, T + 4_000));
  // Between the two positions 8 seconds late, and averaged over 4 seconds
  expect(at(T + 10_000).latitude).toBeCloseTo(0.001, 6);
  expect(at(T + 19_000).latitude).toBeCloseTo(0.002, 6);
});

test('another source kilometres away does not pull the aircraft aside at once', () => {
  const { interpolator, at } = setup();
  // 0.017 degrees is 1,890 m, with a new report every 5 s
  const still = (latitude: number, positionTimeMs: number) => ({ ...report(100, positionTimeMs), latitude, speed: 0 }) as Cat021;
  at(T);
  interpolator.updateAircraft('a', still(0, T));
  let last = 0;
  for (let second = 1; second <= 120; second++) {
    const latitude = at(T + second * 1000).latitude!;
    // Metres a second
    expect((latitude - last) * 111_195).toBeLessThan(81);
    last = latitude;
    // Nor does it stay beside its path for a minute
    if (second === 45) expect((0.017 - latitude) * 111_195).toBeLessThan(200);
    if (second % 5 === 0) interpolator.updateAircraft('a', still(0.017, T + second * 1000));
    // The path goes through here, not through the report
    if (second === 40) expect(interpolator.getPosition('a')!.latitude).toBeCloseTo(latitude, 6);
  }
  expect(last).toBeCloseTo(0.017, 4);
});

test('an aircraft that turned while no sensor saw it is at its real position at once, and flies on', () => {
  const { interpolator, at } = setup();
  const radar = (latitude: number, longitude: number, positionTimeMs: number) => ({ ...report(longitude, positionTimeMs), latitude, asterixType: 'Cat048' }) as Cat021;
  at(T);
  interpolator.updateAircraft('a', radar(0, 100, T));
  // Seen again after 5 minutes, 0.06 degrees (6.7 km) beside where it was drawn
  const back = T + 300_000;
  setSystemTime(new Date(back));
  interpolator.updateAircraft('a', radar(0, 100, T));
  interpolator.updateAircraft('a', radar(0.06, 100.5, back));
  let { latitude, longitude } = { ...at(back) } as Cat021;
  expect(latitude).toBeCloseTo(0.06, 6);
  // 8 seconds late
  expect(longitude).toBeCloseTo(100.5 - 8 * 0.00167, 3);

  for (let second = 1; second <= 10; second++) {
    const next = { ...at(back + second * 1000) } as Cat021;
    expect(next.latitude).toBeCloseTo(0.06, 6);
    expect(next.longitude - longitude).toBeCloseTo(0.00167, 4);
    ({ latitude, longitude } = next);
  }
});

test('a standing aircraft takes the heading the backend remembers', () => {
  const { interpolator, at } = setup({ animateGround: false });
  const standing = (heading: number | null, positionTimeMs: number) =>
    ({ latitude: -6.141, longitude: 106.643, heading, speed: 1, flightLevel: 0, onGround: true, asterixType: 'Cat062', positionTimeMs }) as Cat021;
  at(T);
  interpolator.updateAircraft('a', standing(0, T));
  expect(at(T + 1000).heading).toBe(0);
  interpolator.updateAircraft('a', standing(153, T + 6000));
  expect(at(T + 7000).heading).toBe(153);
  // Unknown to the backend
  interpolator.updateAircraft('a', standing(null, T + 12000));
  expect(at(T + 13000).heading).toBe(153);
});

test('a standing aircraft that the radar moves around keeps its heading, and turns to it without a jerk', () => {
  const { interpolator, at } = setup();
  const standing = (latitude: number, heading: number, second: number) => ({ ...groundReport(latitude, 100, T + second * 1000), speed: 1, heading }) as Cat021;
  at(T);
  interpolator.updateAircraft('a', standing(0, 90, 0));
  // 60 m north and back, as from a reflection
  for (let second = 1; second <= 60; second++) {
    if (second % 6 === 0) interpolator.updateAircraft('a', standing(second % 12 ? 0.00054 : 0, 90, second));
    expect(at(T + second * 1000).heading).toBeCloseTo(90, 3);
  }
  interpolator.updateAircraft('a', standing(0, 180, 61));
  expect(at(T + 61_000).heading).toBeCloseTo(115, 0);
  at(T + 63_000);
  at(T + 64_000);
  expect(at(T + 65_000).heading).toBeCloseTo(180, 3);
});

test('corrections do not make the aircraft surge with every report', () => {
  const { interpolator, at } = setup();
  at(T);
  interpolator.updateAircraft('a', report(100, T));
  const speeds: number[] = [];
  let last = at(T).longitude!;
  // Every report is 100 m further ahead of the prediction than the one before, as when the speed is 20 m/s too low
  for (let tenth = 1; tenth <= 600; tenth++) {
    const longitude = at(T + tenth * 100).longitude!;
    speeds.push((longitude - last) * 1_111_950);
    last = longitude;
    if (tenth % 50 === 0) interpolator.updateAircraft('a', report(100 + tenth * 0.000167 + (tenth / 50) * 0.0009, T + tenth * 100));
  }
  // No sudden change of speed at a report, and in the end a steady one
  const changes = speeds.slice(1).map((speed, i) => Math.abs(speed - speeds[i]));
  expect(Math.max(...changes)).toBeLessThan(1);
  const steady = speeds.slice(-100);
  expect(Math.max(...steady) - Math.min(...steady)).toBeLessThan(5);
});

test('a landing aircraft brakes smoothly when the ground radar takes over', () => {
  const { interpolator, at } = setup();
  at(T);
  // LNI697 on 2026-12-24: seconds, knots and metres along the runway. ADS-B stops at touchdown.
  const reports = [[0, 146, 0], [5, 144, 373], [15, 121, 1054], [21, 95, 1388], [27, 72, 1645], [33, 50, 1834], [39, 37, 1968], [45, 31, 2073]];
  const speeds: number[] = [];
  let last = 0;
  for (let second = 0; second <= 50; second++) {
    const metres = (at(T + second * 1000).longitude ?? 100) * 111_195 - 100 * 111_195;
    if (second > 1) speeds.push((metres - last) / 0.514444);
    last = metres;
    const report = reports.find(([time]) => time === second);
    if (report) {
      const isGround = second > 5;
      interpolator.updateAircraft('a', { ...groundReport(0, 100 + report[2] / 111_195, T + second * 1000), heading: 90, speed: report[1], onGround: report[1] < 50, asterixType: isGround ? 'Cat062' : 'Cat021' });
    }
  }
  const changes = speeds.slice(1).map((speed, i) => Math.abs(speed - speeds[i]));
  expect(Math.max(...changes)).toBeLessThan(25);
  expect(Math.min(...speeds)).toBeGreaterThan(0);
});

test('keeps climbing between reports, and tells the altitude it draws', () => {
  const { interpolator, at } = setup();
  // 3,000 ft a minute, a report every 5 s
  const climbing = (seconds: number) => ({ ...report(100 + seconds * 0.00167, T + seconds * 1000), flightLevel: 50 + seconds / 2 });

  for (let seconds = 0; seconds <= 30; seconds += 5) {
    at(T + seconds * 1000);
    interpolator.updateAircraft('a', climbing(seconds));
  }

  expect(Math.abs(at(T + 33_000).flightLevel! - 66.5)).toBeLessThan(0.5);
  expect(interpolator.getPosition('a')!.flightLevel).toBeCloseTo(at(T + 33_000).flightLevel!, 6);
});
