const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const declarations = app.slice(app.indexOf('const ALICE_TEXT='), app.indexOf('// ALICE_EMBED_END'));
const functions = app.slice(app.indexOf('function cleanText('), app.indexOf('async function openBook('));
let requests = 0;
const context = vm.createContext({fetch: () => {requests++; throw Error('Failed to fetch')}, Date});
vm.runInContext(`${declarations}\n${functions}\nthis.check = async () => ({body: await fetchBookText(11), tracks: ALICE_SECTIONS.length, chapters: ALICE_SYNC.chapters.length});`, context);
context.check().then(({body, tracks, chapters}) => {
  assert.match(body, /Alice was beginning to get very tired/);
  assert.equal(tracks, 12);
  assert.equal(chapters, 12);
  assert.equal(requests, 0);
  console.log('Alice text, timing, and chapter catalog load with all network requests blocked.');
}).catch(error => {console.error(error); process.exitCode = 1});
