import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../vision.js',import.meta.url),'utf8');
function harness(getMedia){const selectors=['#horse-camera','#camera-message','#start-camera','#camera-idle','#camera-label','#take-photo','#stop-camera'];const elements=Object.fromEntries(selectors.map(s=>[s,{hidden:false,disabled:false,textContent:'',srcObject:null,play:async()=>{}}]));const context={navigator:{mediaDevices:{getUserMedia:getMedia}},location:{hash:'#scan'},document:{addEventListener(){},querySelectorAll(){return[]}},window:{addEventListener(){}},$:s=>elements[s],render(){},console};vm.createContext(context);vm.runInContext(source,context);context.openHorseScan('h1');return {context,elements}}
let stopped=0,request;
const stream={getTracks:()=>[{stop:()=>stopped++}]};
const a=harness(async options=>{request=options;return stream});await a.context.startHorseCamera();assert.equal(request.audio,false);assert.equal(a.elements['#horse-camera'].srcObject,stream);assert.equal(a.elements['#take-photo'].disabled,false);a.context.stopHorseCamera();assert.equal(stopped,1);assert.equal(a.elements['#horse-camera'].srcObject,null);
const denied=harness(async()=>{const e=new Error('denied');e.name='NotAllowedError';throw e});await denied.context.startHorseCamera();assert.match(denied.elements['#camera-message'].textContent,/not granted/);assert.equal(denied.elements['#start-camera'].disabled,false);
let resolveMedia;const late=harness(()=>new Promise(r=>resolveMedia=r));const pending=late.context.startHorseCamera();late.context.location.hash='#overview';late.context.stopHorseCamera();resolveMedia(stream);await pending;assert.equal(stopped,2);assert.equal(late.elements['#horse-camera'].srcObject,null);
console.log('Passed: video-only request, camera cleanup, denied-permission fallback, late stream cleanup after navigation.');
