const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
vm.runInThisContext(fs.readFileSync('shared.js', 'utf8'));
vm.runInThisContext(fs.readFileSync('pmp-core.js', 'utf8'));
assert.equal(parsePmp('1.234,56'), 1234.56);
assert.equal(parsePmp('€1,570.00'), 1570);
assert.equal(parsePmp('€3,258,222.71'), 3258222.71);
assert.equal(parsePmp('12.3456'), 12.3456);
assert.equal(parsePmp('0'), 0);
assert.equal(parsePmp(''), null);
assert.equal(parsePmp('errore'), null);
const magento = { headers: ['SKU', 'barcode', 'descrizione'], skuCol: 0, rows: [['OT-ABCD', '001234', '=test'], ['WXYZ', '00001', ''], ['NONE', '', ''], ['ABCD', '', 'duplicato'], ['', '', 'vuoto']] };
const inventory = { skuCol: 0, storeCol: 1, priceCol: 2, headerIndex: 0, rows: [['ABC.D', 'Roma', 10], ['XYZABCD', 'Milano', '20,00'], ['XXABCDZZ', 'Bari', 0], ['ABCD', 'PUSH', 999], ['ABCD', 'Roma', ''], ['ABCDWXYZ', 'Roma', 500], ['WXYZ', 'Roma', 7], ['UNKNOWN', 'Roma', 3]] };
const result = buildPmpResult(magento, inventory);
assert.deepEqual(result.rows.map(r => r.price), [305.8, 253.5, null, 305.8, null]);
assert.equal(result.rows[0].count, 5);
assert.equal(result.issues.length, 2);
assert.equal(result.push, 0);
assert.equal(result.issues[1][4], 'Nessun match');
const matrix = pmpExportMatrix(magento, result);
assert.equal(matrix.length, magento.rows.length + 1);
assert.deepEqual(matrix[0], [...magento.headers, 'PMP NEGOZI', 'Brand', 'Negozio']);
for (let i = 0; i < magento.rows.length; i++) assert.deepEqual(matrix[i + 1].slice(0, -3), magento.rows[i]);
assert.equal(matrix[3][3], '');
// Original dashboard still delegates to the same matcher via its default state.
global.state = { central: { skuMap: new Map([['ABCD', true]]), byLength: new Map([[4, new Set(['ABCD'])]]), lengths: [4] } };
assert.equal(findCentralMatch('XYZABCD').method, 'prefix3');
assert.equal(findCentralMatch('ABCD').method, 'exact');
assert.equal(findCentralMatch('XXABCDZZ').method, 'contains');
console.log('PMP: parsing, matching, ambiguity, arithmetic mean, zero, PUSH, preservation and original matching passed.');
global.document = { getElementById: () => ({ value: 'all', addEventListener() {}, querySelector() { return {}; } }) };
vm.runInThisContext(fs.readFileSync('pmp.js', 'utf8'));
const grouped = parseSource([
  ['Report Semplificato - Solo Export Excel'], [],
  ['Cod', 'Descrizione', 'Esistenza', 'Costo Uni PM'],
  ['NS06', 'Negozio uno'], ['ABC.D', 'Articolo', 2, 10],
  ['OU04', 'Negozio due'], ['ABC.D', 'Articolo', 5, 20]
], 'inventory');
assert.equal(grouped.rows.length, 2);
assert.deepEqual(grouped.sourceRowNumbers, [5, 7]);
assert.equal(grouped.rows[1][grouped.storeCol], 'OU04 - Negozio due');
assert.equal(buildPmpResult(magento, grouped).rows[0].price, 15);
console.log('Grouped PMP report: store sections, source row numbers and cross-store mean passed.');
const typed = { headers: ['SKU', 'Product Type', 'Prezzo Acquisto'], skuCol: 0, rows: [
  ['ABCD', 'Configurable Product', '€9.00'],
  ['ABCD-L', 'Simple Product', '€8.00'],
  ['ABCD-RED', 'Configurable Product', '€7.00'],
  ['OT-ABCD-RED-37-5', 'Simple Product', '€6.00'],
  ['MISSING-S', 'Simple Product', '€5.00'],
  ['ABCDX-S', 'Simple Product', '€4.00']
] };
const typedInventory = { ...inventory, rows: [['XYZABCD', 'Roma', 10], ['XYZABCD', 'Bari', 20], ['XYZABCD-RED', 'Roma', 0]] };
const typedResult = buildPmpResult(typed, typedInventory);
const bari = buildPmpResult(typed, typedInventory, ['Bari']);
assert.deepEqual(bari.rows.map(r => r.sku), ['ABCD-L', 'ABCD']);
assert(bari.rows.every(r => r.price === 20 && r.stores.join() === 'Bari'));
assert.equal(pmpExportMatrix(typed, bari).length, 3);
const rome = buildPmpResult(typed, typedInventory, ['Roma']);
assert.equal(rome.rows.find(r => r.sku === 'ABCD-L').price, 5);
assert.equal(rome.rows.find(r => r.sku === 'ABCD-RED').price, 0);
assert.equal(buildPmpResult(typed, typedInventory, ['Roma', 'Bari']).rows.find(r => r.sku === 'ABCD').price, 10);
assert.equal(buildPmpResult(typed, typedInventory, []).rows.length, 0);
const invalidStore = buildPmpResult(typed, { ...typedInventory, rows: [['XYZABCD', 'Bari', ''], ['UNKNOWN', 'Roma', 8]] }, ['Bari']);
assert.equal(invalidStore.rows.length, 2);
assert(invalidStore.rows.every(r => r.price === null));
assert.equal(invalidStore.issues.length, 1);
assert.equal(invalidStore.issues[0][2], 'Bari');
const prices = new Map(typedResult.rows.map(row => [row.sku, row.price]));
assert.equal(prices.get('ABCD-L'), 10);
assert.equal(prices.get('ABCD'), 10);
assert.equal(prices.get('OT-ABCD-RED-37-5'), 0);
assert.equal(prices.get('MISSING-S'), null);
assert.equal(prices.get('ABCDX-S'), null);
assert.equal(typedResult.orphanSimpleCount, 2);
assert.deepEqual(typedResult.rows.map(row => row.kind), ['simple', 'simple', 'simple', 'configurable', 'simple', 'configurable']);
const typedExport = pmpExportMatrix(typed, typedResult);
assert.deepEqual(typedExport[0], [...typed.headers, 'PMP NEGOZI', 'Brand', 'Negozio']);
for (const row of typedExport.slice(1)) { const source = typed.rows.find(source => source[0] === row[0]); assert.deepEqual(row.slice(0, -3), [source[0], source[1], parsePmp(source[2])]); }
console.log('Configurable inheritance, longest parent, orphan handling, zero price, original columns and type Z-A ordering passed.');

const money = pmpExportMatrix({headers:['SKU','Margine','C','D','E','F']}, {rows:[{source:['001','47.81%','€12.80','€1.234,56','','€0.00'],price:10}]});
assert.deepEqual(money[1], ['001','47.81%',12.8,1234.56,'',0,10,'','']);
for (const parent of typedResult.rows.filter(r=>r.kind==='configurable')) { const children=typedResult.rows.filter(r=>r.parentKey===normalizeSku(parent.sku,true)); const end=typedResult.rows.indexOf(parent); assert.deepEqual(typedResult.rows.slice(end-children.length,end),children); }

assert(pmpExportMatrix(typed,bari).slice(1).every(r=>r.at(-1)==='Bari'));
assert(pmpExportMatrix(typed,invalidStore).slice(1).every(r=>r.at(-1)==='Bari'));
assert.equal(pmpExportMatrix(typed,typedResult).find(r=>r[0]==='ABCD').at(-1),'Bari / Roma');

const sizes = ['3XL','M','XS','XL','S','2XL','XXS','L','4XL','5XL'];
const sizedMagento = {headers:['SKU','Product Type'],skuCol:0,rows:[['SHIRT','Configurable Product'],...sizes.map(s=>['SHIRT-'+s,'Simple Product']),['SHOE','Configurable Product'],...['41','39','40.5','40','9','10'].map(s=>['SHOE-'+s,'Simple Product'])]};
const sizedResult = buildPmpResult(sizedMagento,{rows:[]});
assert.deepEqual(sizedResult.rows.filter(r=>r.parentKey==='SHIRT').map(pmpChildSize),['XXS','XS','S','M','L','XL','2XL','3XL','4XL','5XL']);
assert.deepEqual(sizedResult.rows.filter(r=>r.parentKey==='SHOE').map(pmpChildSize),['9','10','39','40','40.5','41']);
for(const key of ['SHIRT','SHOE']) {
 const parent=sizedResult.rows.findIndex(r=>r.sku===key);
 assert.equal(sizedResult.rows[parent-1].parentKey,key);
}
assert.equal(pmpChildSize({sku:'OT-AB.CD-RED-40.5',parentKey:'ABCD-RED'}),'40.5');
assert(comparePmpSizes('6-','7')<0);
console.log('Ascending clothing and numeric sizes, decimals and parent placement passed.');

const branded = pmpExportMatrix({headers:['SKU','Brand','Prezzo']}, {rows:[{source:['001','Nike',12],price:10,stores:['Roma']}]});
assert.deepEqual(branded,[['SKU','Prezzo','PMP NEGOZI','Brand','Negozio'],['001',12,10,'Nike','Roma']]);
assert.equal(pmpExportMatrix({headers:['SKU','Marca']},{rows:[{source:['001','Adidas'],price:0,stores:[]} ]})[1].at(-2),'Adidas');
assert.equal(matrix[1].at(-2),'');

const titleExport = pmpExportMatrix({headers:['SKU','title','Tipologia','Brand']},{rows:[{source:['001','Maglia cotone','Maglie','Nike'],price:12,stores:['Roma']}]});
assert.deepEqual(titleExport,[['SKU','Tipologia','title','PMP NEGOZI','Brand','Negozio'],['001','Maglie','Maglia cotone',12,'Nike','Roma']]);
const numericTitle = pmpExportMatrix({headers:['SKU','Tipologia','Title']},{rows:[{source:['002','Maglie','00123'],price:null}]});
assert.equal(numericTitle[1][2],'00123');
const noType = pmpExportMatrix({headers:['SKU','Title']},{rows:[{source:['003','Nome'],price:0}]});
assert.deepEqual(noType[0],['SKU','Title','PMP NEGOZI','Brand','Negozio']);
console.log('Title follows Tipologia, preserves text and remains available without Tipologia.');

const compact = parseSource([['Cod','Descrizione','Costo Uni PM'],['GH03','Roma',''],['ABCD','Articolo',10],['OU04','Brugnato',''],['WXYZ','Articolo',20]],'inventory');
assert.equal(compact.rows.length,2);
assert.equal(compact.rows[0][compact.storeCol],'GH03 - Roma');
assert.equal(compact.rows[1][compact.storeCol],'OU04 - Brugnato');
const named = pmpExportMatrix({headers:['SKU','Product Name','Tipologia']},{rows:[{source:['001','Nome','Tipo']}]});
assert.deepEqual(named[0].slice(0,3),['SKU','Tipologia','Product Name']);

const tbl = buildPmpResult({headers:['SKU','Product Type'],skuCol:0,rows:[['TB110361713','Configurable Product'],['TB110361713-40','Simple Product']]},{skuCol:0,storeCol:1,priceCol:2,rows:[['TBL TB110361 W  713','PUSH',84.59]]});
assert(tbl.rows.every(r=>r.price===84.59&&r.stores[0]==='PUSH'));

const timberInput = {headers:['SKU','Product Type'],skuCol:0,rows:['TB1A2BFYF13','TB0A2BFYF13','TB0CA2JVX000','TB0A6CW2EM4','OT-TB0A6CU6EP8'].map(s=>[s,'Configurable Product'])};
const timberStock = {skuCol:0,storeCol:1,priceCol:2,rows:[['TBL TB1A2BFY W F13','PUSH',50.57],['TBL TB0A2BFY W F13','PUSH',44.44],['TBL TB0A2JVX . 000','PUSH',11.16],['TBL TB0A6CW2 W EM4','PUSH',50.57],['TBL TB0A6CU6 M EP8','PUSH',44.79]]};
const timberPrices = new Map(buildPmpResult(timberInput,timberStock).rows.map(r=>[r.sku,r.price]));
assert.deepEqual(timberInput.rows.map(r=>timberPrices.get(r[0])),[50.57,44.44,11.16,50.57,44.79]);
console.log('Timberland W/M, alphanumeric colours and exact cleaning-kit alias passed.');

const orphanPmp = buildPmpResult({headers:['SKU','Product Type'],skuCol:0,rows:[['NAPNP0A4IOR . N1E - S','Simple Product']]},{skuCol:0,storeCol:1,priceCol:2,rows:[['NAP NP0A4IOR . N1E','PUSH',16.11]]});
assert.equal(orphanPmp.rows[0].price,16.11);
assert.deepEqual(orphanPmp.rows[0].stores,['PUSH']);
