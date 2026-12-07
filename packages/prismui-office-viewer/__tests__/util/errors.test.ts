import {xml2json} from '../../src/util/xml';
import {evalFormula} from '../../src/excel/formula/eval/evalFormula';
import {FormulaEnv} from '../../src/excel/formula/FormulaEnv';

it('rejects an empty XML document with an Error', async () => {
  const logged = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    await expect(xml2json('')).rejects.toThrow(new Error('xml2json error'));
  } finally {
    logged.mockRestore();
  }
});

it('throws an Error for an unsupported named intersection reference', () => {
  const environment: FormulaEnv = {
    getDefinedName: () => 'A1',
    getByRange: () => [],
    getByRangeIgnoreHidden: () => [],
    formulaCell: () => ({startRow: 0, startCol: 0, endRow: 0, endCol: 0})
  };

  expect(() => evalFormula('NamedRange A1', environment)).toThrow(
    new Error('only range ref is supported in intersection')
  );
});
