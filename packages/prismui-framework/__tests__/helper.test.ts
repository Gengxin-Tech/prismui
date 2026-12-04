import {wait} from './helper';

afterEach(() => {
  jest.useRealTimers();
});

it('waits on the original timer when Jest fake timers are enabled', async () => {
  jest.useFakeTimers();
  const callback = jest.fn();

  await wait(100, callback);

  expect(callback).toHaveBeenCalledTimes(1);
});
