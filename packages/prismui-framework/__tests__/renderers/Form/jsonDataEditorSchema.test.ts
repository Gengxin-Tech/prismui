import JsonDataEditorControl from '../../../src/renderers/Form/JsonDataEditor';

it('owns only its model schema across updates, model changes and disposal', () => {
  const options: {
    diagnosticsOptions: {schemas: any[]};
    setDiagnosticsOptions: (value: any) => void;
  } = {
    diagnosticsOptions: {
      schemas: [
        {uri: 'existing', fileMatch: ['other'], schema: {type: 'string'}}
      ]
    },
    setDiagnosticsOptions(value) {
      this.diagnosticsOptions = value;
    }
  };
  const monaco = {languages: {json: {jsonDefaults: options}}};
  function create(uri: string) {
    const props = {
      jsonSchema: {type: 'object'},
      translate: (value: string) => value
    };
    const control = new JsonDataEditorControl(props as any);
    let modelUri = uri;
    let modelChanged = () => {};
    const dispose = jest.fn();
    const editor = {
      getModel: () => ({uri: {toString: () => modelUri}}),
      onDidChangeModelDecorations: () => ({dispose}),
      onDidChangeModel: (callback: () => void) => {
        modelChanged = callback;
        return {dispose};
      }
    };
    control.handleEditorMounted(editor as any, monaco as any);
    return {
      control,
      props,
      dispose,
      changeModel(next: string) {
        modelUri = next;
        modelChanged();
      }
    };
  }
  const first = create('model-1');
  const second = create('model-2');
  expect(options.diagnosticsOptions.schemas).toHaveLength(3);
  const previous = {...first.props};
  first.props.jsonSchema = {type: 'array'};
  first.control.componentDidUpdate(previous as any);
  expect(
    options.diagnosticsOptions.schemas.find(
      item => item.fileMatch[0] === 'model-1'
    ).schema
  ).toEqual({type: 'array'});
  first.changeModel('model-3');
  expect(
    options.diagnosticsOptions.schemas.some(
      item => item.fileMatch[0] === 'model-1'
    )
  ).toBe(false);
  expect(
    options.diagnosticsOptions.schemas.some(
      item => item.fileMatch[0] === 'model-3'
    )
  ).toBe(true);
  first.control.componentWillUnmount();
  expect(options.diagnosticsOptions.schemas).toHaveLength(2);
  expect(
    options.diagnosticsOptions.schemas.some(
      item => item.fileMatch[0] === 'model-2'
    )
  ).toBe(true);
  second.control.componentWillUnmount();
  expect(options.diagnosticsOptions.schemas).toEqual([
    {uri: 'existing', fileMatch: ['other'], schema: {type: 'string'}}
  ]);
  expect(first.dispose).toHaveBeenCalledTimes(2);
});
