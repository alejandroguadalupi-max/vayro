import { describe, expect, it } from 'vitest';
import { defaultNight, nightChip, nightPhrase, placeKey } from '../plans';

describe('plans', () => {
  it('agrupa la misma fiesta escrita distinto', () => {
    expect(placeKey('  Discoteca KÁPITAL!! ')).toBe('kapital');
    expect(placeKey('kapital')).toBe('kapital');
    expect(placeKey('Sala But')).toBe('but');
  });
  it('nombra las noches', () => {
    // 2027-01-01 es viernes
    expect(nightChip('2027-01-01', '2027-01-01')).toBe('Hoy');
    expect(nightChip('2027-01-02', '2027-01-01')).toBe('Mañana');
    expect(nightChip('2027-01-04', '2027-01-01')).toBe('lun 4');
    expect(nightPhrase('2027-01-02', '2027-01-01')).toBe('mañana');
    expect(nightPhrase('2027-01-03', '2027-01-01')).toBe('el domingo');
  });
  it('abre el finde por defecto', () => {
    expect(defaultNight('2027-01-01')).toBe('2027-01-01'); // viernes
    expect(defaultNight('2027-01-03')).toBe('2027-01-08'); // domingo → viernes
    expect(defaultNight('2027-01-05')).toBe('2027-01-08'); // martes → viernes
  });
});
