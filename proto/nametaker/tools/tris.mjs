// triangles of every model of a district, full / light:  node tools/tris.mjs places/2
const { META: M } = await import('../' + process.argv[2] + '/gen/models.js'); console.log(Object.keys(M).filter((k) => !k.endsWith('F')).map((k) => `${k} ${M[k].ni / 3}/${(M[k + 'F']?.ni || 0) / 3}`).join(', '));
