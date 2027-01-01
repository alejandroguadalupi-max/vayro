import { describe, expect, it } from 'vitest';
import { defaultNight, nightChip, nightPhrase } from '../plans';
import { fmtKm, kmBetween, norm } from '../geo';

describe('plans', () => {
  it('normaliza nombres y distancias', () => {
    expect(norm('  Discoteca SÉNTIDO!! ')).toBe('discoteca sentido');
    expect(Math.round(kmBetween({ lat: 40.4168, lng: -3.7038 }, { lat: 41.3874, lng: 2.1686 }))).toBe(505);
    expect(fmtKm(0.42)).toBe('400 m');
    expect(fmtKm(3.26)).toBe('3,3 km');
    expect(fmtKm(14.6)).toBe('15 km');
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
