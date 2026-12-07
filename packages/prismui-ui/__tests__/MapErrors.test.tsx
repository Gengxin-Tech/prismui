import {BaiduMapPicker} from '../src/components/BaiduMapPicker';
import {BaiduMapPicker as GaodeMapPicker} from '../src/components/GaodeMapPicker';

const props = {
  ak: 'test',
  coordinatesType: 'bd09',
  classnames: () => '',
  classPrefix: 'test-'
};

it('rejects a failed Baidu coordinate conversion with an Error', async () => {
  const picker = new BaiduMapPicker(props);
  picker.convertor = {
    translate: (
      _points: unknown,
      _from: number,
      _to: number,
      callback: (response: {status: number; points: unknown[]}) => void
    ) => callback({status: 1, points: []})
  };

  await expect(picker.covertPoint({lng: 1, lat: 2}, 5, 3)).rejects.toThrow(
    'Failed to convert coordinates'
  );
});

it('propagates a Gaode geocoder failure with its status and result', async () => {
  const picker = new GaodeMapPicker(props);
  const result = {info: 'SERVICE_NOT_AVAILABLE'};
  picker.geocoder = {
    getAddress: (
      _position: unknown,
      callback: (status: string, result: {info: string}) => void
    ) => callback('error', result)
  };

  const pending = picker.syncLocation({lng: 1, lat: 2});

  await expect(pending).rejects.toThrow('Failed to resolve address');
  await expect(pending).rejects.toMatchObject({status: 'error', result});
});

it('waits for a successful Gaode lookup before completing the operation', async () => {
  const onChange = jest.fn();
  const picker = new GaodeMapPicker({...props, onChange});
  let finish!: (status: string, result: object) => void;
  picker.geocoder = {
    getAddress: (_position: unknown, callback: typeof finish) => {
      finish = callback;
    }
  };
  const completed = jest.fn();
  const pending = picker.syncLocation({lng: 1, lat: 2}).then(completed);

  await Promise.resolve();
  expect(completed).not.toHaveBeenCalled();
  finish('complete', {
    info: 'OK',
    regeocode: {formattedAddress: 'Address', addressComponent: {city: 'City'}}
  });
  await pending;
  expect(completed).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith({
    lng: 1,
    lat: 2,
    address: 'Address',
    city: 'City',
    vendor: 'gaode'
  });
});
