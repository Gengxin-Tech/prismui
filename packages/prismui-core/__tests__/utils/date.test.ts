import moment from 'moment-timezone';
import {filterDate} from '../../src/utils/date';

const currentInstant = Date.parse('2024-03-31T23:30:45.900Z');
let previousTimezone: string | undefined;

beforeEach(() => {
  previousTimezone = moment().tz();
  jest.useFakeTimers({now: currentInstant});
});

afterEach(() => {
  jest.useRealTimers();
  moment.tz.setDefault(previousTimezone);
});

it.each([
  ['Pacific/Honolulu', false],
  ['Europe/Paris', false],
  ['Pacific/Honolulu', true],
  ['Europe/Paris', true]
] as const)(
  'relative dates use the selected Moment clock (zone %s, UTC %s)',
  (timezone, utc) => {
    moment.tz.setDefault(timezone);
    const now = utc ? moment.utc(currentInstant) : moment(currentInstant);
    const today = now.clone().startOf('day');

    expect(filterDate('today', {}, 'X', utc).valueOf()).toBe(today.valueOf());
    expect(filterDate('${today}', {}, 'X', utc).valueOf()).toBe(
      today.valueOf()
    );
    expect(filterDate('-1day', {}, 'X', utc).valueOf()).toBe(
      today.clone().subtract(1, 'day').valueOf()
    );
    expect(filterDate('+2hours', {}, 'X', utc).valueOf()).toBe(
      now.clone().startOf('second').add(2, 'hours').valueOf()
    );
    expect(filterDate('now', {}, 'X', utc).valueOf()).toBe(currentInstant);
  }
);
