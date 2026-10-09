// Unit tests for reading import sheets in the browser (BP-1.3).
import { errorRowsTable, parseCsv, rowsFromTable, SheetError, toCsv, TEMPLATE_COLUMNS } from './user-import.parse';

describe('parseCsv', () => {
  it('reads quotes, doubled quotes, commas and line breaks inside quotes, CRLF and a BOM', () => {
    const text = '﻿name,email\r\n"Sharma, Aanya",a@x.com\r\n"He said ""hi""","b@x.com"\n"Two\nlines",c@x.com';
    expect(parseCsv(text)).toEqual([
      ['name', 'email'],
      ['Sharma, Aanya', 'a@x.com'],
      ['He said "hi"', 'b@x.com'],
      ['Two\nlines', 'c@x.com'],
    ]);
  });

  it('round-trips with toCsv', () => {
    const table = [['a,b', 'c"d', ' e '], ['x', '', 'y']];
    expect(parseCsv(toCsv(table).replace(/\r\n$/, ''))).toEqual(table);
  });
});

describe('rowsFromTable', () => {
  it('maps header spellings, skips blank lines and keeps sheet row numbers', () => {
    const table = [
      ['Full Name', 'Email Address', 'Dept', 'Roles', 'Employee_ID', 'Phone', 'Unknown'],
      ['Aanya', 'a@x.com', 'Sales', 'admin', 'E1', '98765', 'ignored'],
      ['', '', '', '', '', '', ''],
      ['Ravi', 'r@x.com', null, undefined, 42, '', ''],
    ];
    const { rows, sheetRows } = rowsFromTable(table);
    expect(rows).toEqual([
      { name: 'Aanya', email: 'a@x.com', department: 'Sales', role: 'admin', employeeId: 'E1', mobile: '98765' },
      { name: 'Ravi', email: 'r@x.com', employeeId: '42' },
    ]);
    expect(sheetRows).toEqual([2, 4]);
  });

  it('needs name and email columns', () => {
    expect(() => rowsFromTable([['email'], ['a@x.com']])).toThrow(SheetError);
  });

  it('refuses an empty sheet and a sheet with only headers', () => {
    expect(() => rowsFromTable([])).toThrow(/empty/);
    expect(() => rowsFromTable([['name', 'email']])).toThrow(/no people/);
  });

  it('refuses more than 500 people', () => {
    const table = [['name', 'email'], ...Array.from({ length: 501 }, (_, i) => [`P${i}`, `p${i}@x.com`])];
    expect(() => rowsFromTable(table)).toThrow(/at most 500/);
  });
});

describe('errorRowsTable', () => {
  it('lists failed rows in template layout with the error message', () => {
    const rows = [{ name: 'Ok', email: 'ok@x.com' }, { name: 'Bad', email: 'bad', password: 'weak' }];
    expect(errorRowsTable(rows, new Map([[1, 'Email is not valid.']]))).toEqual([
      [...TEMPLATE_COLUMNS, 'error'],
      ['Bad', 'bad', 'weak', '', '', '', '', '', 'Email is not valid.'],
    ]);
  });
});
