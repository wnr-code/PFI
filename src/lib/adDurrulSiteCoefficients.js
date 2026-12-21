// Printed pp. 144–145: interpolation from user-supplied book-table rows,
// followed by TT/6378140 height correction. No table values are invented.
export function koefisienLokasiKitab({latitude,elevation,lower,upper,p1Lower,p1Upper,p2Lower,p2Upper}={}) {
 const n=[latitude,elevation,lower,upper,p1Lower,p1Upper,p2Lower,p2Upper];
 if(!n.every(Number.isFinite)||Math.abs(latitude)>90||elevation<0||elevation>9000||!Number.isInteger(lower)||!Number.isInteger(upper)||lower<0||upper>90||upper!==lower+1||Math.abs(latitude)<lower||Math.abs(latitude)>upper||p1Lower<0||p1Upper<0||p2Lower<0||p2Upper<0||[p1Lower,p1Upper,p2Lower,p2Upper].some(v=>v>1.01))throw new RangeError('Periksa lintang, elevasi dan dua baris tabel berurutan yang mengapit lintang.');
 if(lower===0 && p1Lower!==0)throw new RangeError('P1 tabel pada lintang 0° harus nol.');
 const f=Math.abs(latitude)-lower;
 const first=p1Lower+(p1Upper-p1Lower)*f,second=p2Lower+(p2Upper-p2Lower)*f;
 const p1=(latitude<0?-1:latitude>0?1:0)*first+(elevation/6378140)*Math.sin(latitude*Math.PI/180);
 const p2=second+(elevation/6378140)*Math.cos(latitude*Math.PI/180);
 if(Math.abs(p1)>1.01||p2<0||p2>1.01)throw new RangeError('Koefisien hasil di luar rentang yang didukung.');
 return {fraction:f,p1,p2};
}
