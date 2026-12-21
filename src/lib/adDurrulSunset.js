import daily from './data/ad-durrul-solar-daily.json' with {type:'json'};
import { dataGerakKitab } from './adDurrulMotion.js';

const rad = d => d * Math.PI / 180;
const deg = r => r * 180 / Math.PI;

// Printed pp. 20–21: fixed month/day solar table (pp. 235–236) and
// khassah Syams from the book's year + month + date columns, before time.
// Longitude east is positive; zone is the fixed UTC offset in hours.
export function ghurubWasatyKitab({year, month, day, solarMonth, solarDay, latitude, longitude, elevation, zone} = {}) {
  if (!Number.isInteger(solarMonth) || solarMonth < 1 || solarMonth > 12 ||
      !Number.isInteger(solarDay) || solarDay < 1 || solarDay > daily.months[solarMonth].equationSeconds.length ||
      !Number.isFinite(latitude) || latitude <= -90 || latitude >= 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
      !Number.isFinite(elevation) || elevation < 0 || elevation > 9000 ||
      !Number.isInteger(zone) || zone < -12 || zone > 14) {
    throw new RangeError('Tanggal tabel Matahari, lokasi, elevasi, atau zona waktu tidak valid.');
  }
  // m for ghurub is calculated from year, month and date only, at the
  // table epoch; the longitude correction is applied later to motion data.
  const m = dataGerakKitab({year,month,day,hour:0,minute:0,second:0,longitude:113.25}).result.m;
  const entry = daily.months[solarMonth], declination = entry.declinationArcseconds[solarDay-1]/3600;
  const equationSeconds = entry.equationSeconds[solarDay-1];
  const semiDiameter = 0.267 / (1 - 0.017 * Math.cos(rad(m)));
  const dip = (1.76/60) * Math.sqrt(elevation);
  const solarAltitude = -(semiDiameter + 34.5/60 + dip);
  const cosHourAngle = -Math.tan(rad(latitude))*Math.tan(rad(declination)) + Math.sin(rad(solarAltitude))/(Math.cos(rad(latitude))*Math.cos(rad(declination)));
  // At ±1 the diurnal path only touches the selected altitude at an
  // extremum: there is no descending crossing. Reject a tiny neighbourhood
  // as an application safeguard against rounding deciding that boundary.
  if (!Number.isFinite(cosHourAngle) || Math.abs(cosHourAngle) >= 1-1e-12) throw new RangeError('Ghurub tidak terjadi atau tepat pada batas singgung untuk parameter tabel ini.');
  const hourAngle = deg(Math.acos(cosHourAngle));
  const lmtHours = 12 + hourAngle / 15 - equationSeconds / 3600;
  const zoneHours = lmtHours + zone - longitude / 15;
  const split = hours => {
    const total = Math.round(hours * 3600), dayOffset = Math.floor(total / 86400), inDay = total - dayOffset * 86400;
    return {hours, dayOffset, time:[Math.floor(inDay/3600),Math.floor(inDay%3600/60),inDay%60].map(x=>String(x).padStart(2,'0')).join(':')};
  };
  return {m,declination,equationSeconds,semiDiameter,dip,solarAltitude,hourAngle,lmt:split(lmtHours),zoneTime:split(zoneHours),tableMonth:solarMonth,tableDay:solarDay};
}
