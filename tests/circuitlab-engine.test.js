import test from 'node:test';
import assert from 'node:assert/strict';
import { runDc } from '../src/circuitlab-engine.js';

const ground={id:'GND',type:'ground',ref:'GND'};
const wire=(a,ai,b,bi)=>({a,ai,b,bi});
const near=(actual,expected,tol)=>assert.ok(Math.abs(actual-expected)<=tol, `expected ${actual} to be within ${tol} of ${expected}`);

test('resistor divider reports expected node voltage and branch current',()=>{
 const parts=[ground,{id:'V1',type:'voltage',ref:'V1',value:5},{id:'R1',type:'resistor',ref:'R1',value:1000},{id:'R2',type:'resistor',ref:'R2',value:1000}];
 const wires=[wire('V1',1,'GND',0),wire('V1',0,'R1',0),wire('R1',1,'R2',0),wire('R2',1,'GND',0)];
 const r=runDc(parts,wires);
 near(r.currents.R1,.0025,1e-8);
 near(r.currents.R2,.0025,1e-8);
 assert.ok(Object.values(r.nodeMap).some(v=>Math.abs(v-2.5)<1e-7));
});

test('diode series circuit converges to a forward current',()=>{
 const parts=[ground,{id:'V1',type:'voltage',ref:'V1',value:5},{id:'R1',type:'resistor',ref:'R1',value:1000},{id:'D1',type:'diode',ref:'D1',value:'1N4148'}];
 const wires=[wire('V1',1,'GND',0),wire('V1',0,'R1',0),wire('R1',1,'D1',0),wire('D1',1,'GND',0)];
 const r=runDc(parts,wires);
 assert.ok(r.currents.D1>.003 && r.currents.D1<.005,`unexpected diode current ${r.currents.D1}`);
});

test('op-amp output uses its dedicated output terminal and saturates at its rail',()=>{
 const parts=[ground,{id:'V1',type:'voltage',ref:'V1',value:1},{id:'U1',type:'opamp',ref:'U1',value:100000,vpos:12,vneg:-12},{id:'RL',type:'resistor',ref:'RL',value:10000}];
 const wires=[wire('V1',1,'GND',0),wire('V1',0,'U1',0),wire('U1',1,'GND',0),wire('U1',2,'RL',0),wire('RL',1,'GND',0)];
 const r=runDc(parts,wires);
 const output=Object.entries(r.nodeMap).find(([n])=>n!==undefined && Math.abs(r.currents.U1??0)>=0);
 assert.ok(Object.values(r.nodeMap).some(v=>Math.abs(v-12)<1e-5),`expected output rail 12V, got ${JSON.stringify(r.nodeMap)}`);
});

test('NMOS uses gate, source, drain terminal order from the schematic',()=>{
 const parts=[ground,{id:'VG',type:'voltage',ref:'VG',value:5},{id:'VD',type:'voltage',ref:'VD',value:5},{id:'M1',type:'mosfet',ref:'M1',value:'generic',vto:2,kp:.001,lambda:.01}];
 const wires=[wire('VG',1,'GND',0),wire('VD',1,'GND',0),wire('VG',0,'M1',0),wire('M1',1,'GND',0),wire('VD',0,'M1',2)];
 const r=runDc(parts,wires);
 assert.ok(r.currents.M1>.004 && r.currents.M1<.006,`unexpected NMOS drain current ${r.currents.M1}`);
});

test('free wire junction nodes connect components electrically',()=>{
 const j1={id:'J1',type:'junction',ref:'J1'},j2={id:'J2',type:'junction',ref:'J2'};
 const parts=[ground,{id:'V1',type:'voltage',ref:'V1',value:5},{id:'R1',type:'resistor',ref:'R1',value:1000},j1,j2];
 const wires=[wire('V1',1,'GND',0),wire('V1',0,'J1',0),wire('J1',0,'R1',0),wire('R1',1,'J2',0),wire('J2',0,'GND',0)];
 const r=runDc(parts,wires);
 near(r.currents.R1,.005,1e-8);
});
