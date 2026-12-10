const books = [
  {title:"Alice's Adventures in Wonderland",author:"Lewis Carroll",level:"beginner",score:"Easy · 6th grade",id:11,blurb:"A dreamlike rabbit hole adventure with playful, accessible prose.",audio:"https://librivox.org/alices-adventures-in-wonderland-by-lewis-carroll-8/"},
  {title:"The Adventures of Sherlock Holmes",author:"Arthur Conan Doyle",level:"beginner",score:"Easy · 6th grade",id:1661,blurb:"Twelve brisk mysteries, ideal for building reading momentum.",audio:"https://librivox.org/the-adventures-of-sherlock-holmes-by-sir-arthur-conan-doyle/"},
  {title:"Aesop's Fables: A Version for Young Readers",author:"Aesop · J. H. Stickney",level:"beginner",score:"Easy · 6th grade",id:49010,blurb:"Short, self-contained stories and clear moral vocabulary."},
  {title:"The Secret Garden",author:"Frances Hodgson Burnett",level:"beginner",score:"Accessible · 7th grade",id:17396,blurb:"A restorative story of friendship, nature, and new beginnings.",audio:"https://librivox.org/the-secret-garden-by-frances-hodgson-burnett/"},
  {title:"The Wonderful Wizard of Oz",author:"L. Frank Baum",level:"beginner",score:"Accessible · 7th grade",id:55,blurb:"A vivid journey across Oz with direct, lively narration.",audio:"https://librivox.org/the-wonderful-wizard-of-oz/"},
  {title:"The Prince",author:"Niccolò Machiavelli",level:"intermediate",score:"Intermediate",id:1232,blurb:"A compact political classic; read it slowly, argument by argument.",audio:"https://librivox.org/the-prince-by-niccolo-machiavelli/"},
  {title:"The Republic",author:"Plato",level:"intermediate",score:"Intermediate",id:1497,blurb:"Socratic dialogues on justice, education, and the ideal state."},
  {title:"The Federalist Papers",author:"Hamilton · Madison · Jay",level:"intermediate",score:"Intermediate",id:1404,blurb:"Foundational essays in American constitutional thought."},
  {title:"Gulliver's Travels",author:"Jonathan Swift",level:"intermediate",score:"Intermediate",id:829,blurb:"A sharp travel satire beneath its fantastic voyages.",audio:"https://librivox.org/gullivers-travels-by-jonathan-swift/"},
  {title:"Don Quixote",author:"Miguel de Cervantes",level:"intermediate",score:"Intermediate",id:996,blurb:"The landmark comic novel in John Ormsby's English translation.",audio:"https://librivox.org/don-quixote-by-miguel-de-cervantes-saavedra/"},
  {title:"Hamlet, Prince of Denmark",author:"William Shakespeare",level:"advanced",score:"Advanced · drama",id:1524,blurb:"Read aloud to hear the rhythm, argument, and emotional turns.",audio:"https://librivox.org/hamlet-by-william-shakespeare/"},
  {title:"Leviathan",author:"Thomas Hobbes",level:"advanced",score:"Advanced · philosophy",id:3207,blurb:"A dense, influential account of power, order, and the state."},
  {title:"The Divine Comedy",author:"Dante Alighieri",level:"advanced",score:"Advanced · poetry",id:8800,blurb:"Henry Wadsworth Longfellow's English translation of the epic."},
  {title:"On Liberty",author:"John Stuart Mill",level:"advanced",score:"Advanced · philosophy",id:34901,blurb:"A precise defense of individuality, dissent, and free expression."}
];
const librivoxIds=new Set([11,1661,17396,55,1232,1497,1404,829,996,1524,8800,34901]);
const $ = selector => document.querySelector(selector);
const els = {grid:$('#bookGrid'),template:$('#bookTemplate'),reader:$('#reader'),area:$('#readingArea'),title:$('#readerTitle'),author:$('#readerAuthor'),meta:$('#readerMeta'),cover:$('#readerCover'),link:$('#gutenbergLink'),audio:$('#librivoxLink'),voice:$('#voiceSelect'),rate:$('#rateSelect'),play:$('#playButton'),playLabel:$('#playLabel'),status:$('#statusText'),progress:$('#progressBar'),pageCount:$('#pageCount'),prev:$('#prevPage'),next:$('#nextPage'),sourceSwitch:$('#sourceSwitch'),recordingMode:$('#recordingMode'),browserMode:$('#browserMode'),recordingPanel:$('#recordingPanel'),browserControls:$('#browserControls'),recording:$('#recording'),recordingToggle:$('#recordingToggle'),chapter:$('#chapterSelect'),recordingStatus:$('#recordingStatus'),download:$('#downloadTrack'),followNote:$('#followNote')};
let selected=null,pages=[],pageStarts=[],totalWords=0,chapterWords=[],page=0,words=[],phrases=[],wordToPhrase=[],activePhrase=-1,playing=false,playbackId=0,loadId=0,boundaryTimer=null,activeUtterance=null,sections=[],syncOffsetWords=0,syncData=null;
const coverUrl = id => `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`;
function setCover(img,id){img.src=coverUrl(id);img.onerror=()=>{img.style.display='none'};img.style.display='block'}
function render(filter='all',query=''){
  els.grid.innerHTML='';
  books.filter(b=>(filter==='all'||b.level===filter)&&(`${b.title} ${b.author}`).toLowerCase().includes(query.toLowerCase())).forEach(book=>{
    const node=els.template.content.cloneNode(true);
    node.querySelector('.book-index').textContent=String(books.indexOf(book)+1).padStart(2,'0');
    node.querySelector('.cover-initial').textContent=book.title[0];
    setCover(node.querySelector('.cover-image'),book.id);
    node.querySelector('.level-badge').textContent=book.level.toUpperCase();
    node.querySelector('.author').textContent=book.author;
    node.querySelector('h3').textContent=book.title;
    node.querySelector('.desc').textContent=book.blurb;
    node.querySelector('.open-book').addEventListener('click',()=>openBook(book));
    els.grid.appendChild(node);
  });
}
function cleanText(raw){
  const start=raw.search(/\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK/i);
  const end=raw.search(/\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK/i);
  const body=raw.slice(start>=0?raw.indexOf('\n',start)+1:0,end>=0?end:raw.length);
  return body.replace(/\r/g,'').replace(/\n{3,}/g,'\n\n').trim();
}
function paginate(text){
  const tokens=text.match(/\S+|\s+/g)||[];
  const result=[];let current='', count=0;
  for(const token of tokens){
    if(!/^\s+$/.test(token))count++;
    current+=token;
    if(count>=360&&/\n\n/.test(token)){result.push(current.trim());current='';count=0}
    else if(count>=440){result.push(current.trim());current='';count=0}
  }
  if(current.trim())result.push(current.trim());
  return result;
}
async function fetchBookText(id){
  const sources=[`/books/${id}.txt`,`/books/${id}.txt?refresh=${Date.now()}`,`/api/book?id=${id}`];
  let lastError='';
  for(const source of sources){
    try{
      const response=await fetch(source,source.includes('refresh=')?{cache:'no-store'}:{});
      if(!response.ok){lastError=`서버 응답 ${response.status}`;continue}
      const body=cleanText(await response.text());
      if(body.length>100)return body;
      lastError='원문 파일이 비어 있음';
    }catch(error){lastError=error?.message||'네트워크 오류'}
  }
  throw Error(lastError||'원문을 가져오지 못함');
}
async function openBook(book){
  const request=++loadId;stopAll();selected=book;pages=[];pageStarts=[];totalWords=0;chapterWords=[];page=0;sections=[];syncOffsetWords=0;syncData=null;
  els.followNote.textContent=book.id===11?'앨리스는 같은 녹음의 시간 표시 자막에 맞춰 구절을 따라갑니다. 어긋나면 듣는 구절을 누르세요. 스페이스바로 일시정지할 수 있습니다.':'예상 구절이 녹음에 맞춰 움직입니다. 위치가 어긋나면 지금 듣는 원문을 누르세요. 스페이스바로 재생·일시정지할 수 있습니다.';
  els.reader.classList.add('open');els.reader.setAttribute('aria-hidden','false');els.reader.scrollTop=0;
  els.title.textContent=book.title;els.author.textContent=book.author;els.meta.textContent=`${book.score} · Project Gutenberg #${book.id}`;
  setCover(els.cover,book.id);
  els.link.href=`https://www.gutenberg.org/ebooks/${book.id}`;
  els.audio.href=book.audio||`https://librivox.org/search?title=${encodeURIComponent(book.title)}`;
  els.audio.textContent=book.audio?'LibriVox 낭독 듣기 ↗':'LibriVox에서 녹음 찾기 ↗';
  els.sourceSwitch.hidden=!librivoxIds.has(book.id);
  setMode(librivoxIds.has(book.id)?'recording':'browser');
  if(librivoxIds.has(book.id))loadRecording(book,request);
  if(book.id===11)loadSync(request);
  els.area.innerHTML='<p class="loading">원문을 불러오는 중…</p>';els.status.textContent='Project Gutenberg에서 원문을 가져오는 중';updateNav();
  try{
    const body=await fetchBookText(book.id);
    if(request!==loadId)return;
    pages=paginate(body);if(!pages.length)throw Error('Empty text');
    pageStarts=pages.map(part=>{const start=totalWords;totalWords+=(part.match(/\S+/g)||[]).length;return start});
    chapterWords=findChapters(body);
    showPage(0);followRecording();els.status.textContent='브라우저 낭독을 재생하면 구절이 따라 움직입니다';
  }catch(error){
    if(request!==loadId)return;
    els.area.innerHTML='<p class="loading">원문을 열지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요. <button type="button" id="retryBook">다시 불러오기</button></p>';
    $('#retryBook').addEventListener('click',()=>openBook(book));
    els.status.textContent=`원문 오류: ${error?.message||'원인 미확인'}`;
  }
}
async function loadSync(request){
  try{
    const response=await fetch('/sync/11.json');
    if(!response.ok)throw Error('Sync unavailable');
    const data=await response.json();
    if(request!==loadId)return;
    if(data.bookId!==11||data.librivoxId!==16702||data.chapters?.length!==12)throw Error('Sync mismatch');
    syncData=data;
    followRecording();
  }catch{
    if(request!==loadId)return;
    els.followNote.textContent='앨리스 시간표를 불러오지 못했습니다. 원문을 누르거나 잠시 뒤 다시 열어 주세요.';
  }
}
function findChapters(body){
  const found=new Map();
  for(const match of body.matchAll(/^CHAPTER\s+([IVXLCDM]+|\d+)\b[^\n]*/gim)){
    const label=match[1].toUpperCase();
    const number=/^\d+$/.test(label)?Number(label):[...label].reduceRight((sum,digit,index,array)=>{
      const values={I:1,V:5,X:10,L:50,C:100,D:500,M:1000};
      return sum+(values[digit]<(values[array[index+1]]||0)?-values[digit]:values[digit]);
    },0);
    if(number>0&&number<500)found.set(number,(body.slice(0,match.index).match(/\S+/g)||[]).length);
  }
  return [...found].sort((a,b)=>a[0]-b[0]);
}
function setMode(mode){
  const recording=mode==='recording'&&selected&&librivoxIds.has(selected.id);
  els.recordingPanel.hidden=!recording;
  els.browserControls.hidden=!!recording;
  els.recordingMode.classList.toggle('selected',!!recording);
  els.browserMode.classList.toggle('selected',!recording);
  els.reader.classList.toggle('recording-follow',!!recording);
  els.recordingToggle.hidden=!recording;
  if(recording){stopReading();followRecording()}
  else {els.recording.pause();highlight(-1);els.progress.style.width='0%'}
}
async function loadRecording(book,request){
  els.recordingStatus.textContent='LibriVox 녹음 목록을 불러오는 중…';
  els.chapter.innerHTML='';els.download.hidden=true;
  try{
    const response=await fetch(`/api/audio?id=${book.id}`);
    if(!response.ok)throw Error('Audio unavailable');
    const data=await response.json();
    if(request!==loadId)return;
    sections=data.sections;
    els.audio.href=data.source||book.audio;
    els.chapter.innerHTML='';
    sections.forEach((section,index)=>{
      const option=document.createElement('option');option.value=index;
      option.textContent=`${String(section.number).padStart(2,'0')} · ${section.title}${Number(section.seconds)<60?' (짧은 녹음)':''}${section.reader?' — '+section.reader:''}`;
      els.chapter.append(option);
    });
    chooseTrack();followRecording();
  }catch{
    if(request!==loadId)return;
    els.recordingStatus.textContent='녹음을 불러오지 못했습니다. LibriVox 링크에서 들어 주세요.';
    setMode('browser');
  }
}
function chooseTrack(){
  const section=sections[Number(els.chapter.value)];
  if(!section)return;
  syncOffsetWords=0;
  els.recording.pause();els.recording.dataset.fallbackTried='';els.recording.src=section.mp3;els.recording.load();
  updateRecordingToggle();
  els.download.href=section.mp3;els.download.hidden=false;
  els.recordingStatus.textContent=Number(section.seconds)<60?`${section.title} · 녹음이 1분 미만이라 원문과 맞지 않을 수 있습니다`:`${section.title} · LibriVox 원본 MP3`;
  els.progress.style.width='0%';
  followRecording();
}
function stopAll(){
  stopReading();els.recording.pause();els.recording.removeAttribute('src');els.recording.load();
}
function updateNav(){
  els.pageCount.textContent=pages.length?`${page+1} / ${pages.length}`:'—';
  els.prev.disabled=page===0;els.next.disabled=page>=pages.length-1;
}
function showPage(index){
  stopReading();page=index;setText(pages[page]);updateNav();
  els.reader.scrollTop=0;
}
function estimatedWord(){
  if(!sections.length||!totalWords)return null;
  const track=els.chapter.selectedIndex;
  if(track<0)return null;
  if(selected?.id===11){
    const chapter=syncData?.chapters[track];
    if(!chapter||!chapter.anchors?.length)return null;
    const anchors=chapter.anchors,time=els.recording.currentTime||0;
    if(time<anchors[0][0])return chapter.start;
    if(time>=anchors.at(-1)[0])return anchors.at(-1)[1];
    let low=0,high=anchors.length-1;
    while(low<high){const middle=Math.ceil((low+high)/2);if(anchors[middle][0]<=time)low=middle;else high=middle-1}
    const [fromTime,fromWord]=anchors[low],[toTime,toWord]=anchors[low+1];
    return Math.round(fromWord+(toWord-fromWord)*(time-fromTime)/(toTime-fromTime));
  }
  const aligned=chapterWords.length===sections.length&&sections.every((section,index)=>
    section.number===chapterWords[index][0]&&new RegExp(`^Chapter\\s+0*${section.number}\\b`,'i').test(section.title));
  const chapter=aligned?chapterWords[track]:null;
  const nextChapter=aligned?chapterWords[track+1]:null;
  if(chapter&&nextChapter&&Number(sections[track].seconds)>0){
    const duration=els.recording.duration||Number(sections[track].seconds);
    const fraction=Math.min(1,Math.max(0,(els.recording.currentTime||0)/duration));
    return Math.min(totalWords-1,Math.floor(chapter[1]+fraction*(nextChapter[1]-chapter[1])));
  }
  if(chapter&&sections[track].number===chapterWords.at(-1)?.[0]&&Number(sections[track].seconds)>0){
    const duration=els.recording.duration||Number(sections[track].seconds);
    const fraction=Math.min(1,Math.max(0,(els.recording.currentTime||0)/duration));
    return Math.min(totalWords-1,Math.floor(chapter[1]+fraction*(totalWords-chapter[1])));
  }
  const totalSeconds=sections.reduce((sum,section)=>sum+Number(section.seconds||0),0);
  if(totalSeconds<=0)return null;
  const before=sections.slice(0,track).reduce((sum,section)=>sum+Number(section.seconds||0),0);
  const elapsed=before+Math.max(0,els.recording.currentTime||0);
  return Math.min(totalWords-1,Math.max(0,Math.floor(elapsed/totalSeconds*totalWords)));
}
function followRecording(){
  if(els.recordingPanel.hidden||!pages.length)return;
  const estimate=estimatedWord();if(estimate===null)return;
  const target=Math.min(totalWords-1,Math.max(0,estimate+syncOffsetWords));
  let low=0,high=pageStarts.length-1;
  while(low<high){const middle=Math.ceil((low+high)/2);if(pageStarts[middle]<=target)low=middle;else high=middle-1}
  if(page!==low)showPage(low);
  highlight(target-pageStarts[low]);
  if(els.recording.duration>0)els.progress.style.width=`${els.recording.currentTime/els.recording.duration*100}%`;
}
function setText(text){
  els.area.innerHTML='';words=[];phrases=[];wordToPhrase=[];
  const lineBreakAfter=new Set();
  for(const token of text.match(/\S+|\s+/g)||[]){
    if(/^\s+$/.test(token)){
      if(token.includes('\n')&&words.length)lineBreakAfter.add(words.length-1);
      els.area.append(document.createTextNode(token));continue;
    }
    const span=document.createElement('span');span.className='word';span.textContent=token;els.area.append(span);words.push(span);
  }
  let start=0;
  words.forEach((word,index)=>{
    if(lineBreakAfter.has(index)||/[,;:.!?][”’"')\]]*$/.test(word.textContent)||index-start>=3||index===words.length-1){
      const phraseIndex=phrases.length;phrases.push({start,end:index});
      for(let i=start;i<=index;i++)wordToPhrase[i]=phraseIndex;
      start=index+1;
    }
  });
  activePhrase=-1;els.progress.style.width='0%';
}
function populateVoices(){
  const voices=speechSynthesis.getVoices().filter(v=>v.lang.startsWith('en'));
  const selected=els.voice.value;els.voice.innerHTML='';
  (voices.length?voices:[{name:'Browser default',lang:'en-US'}]).forEach((voice,index)=>{
    const option=document.createElement('option');option.value=index;option.textContent=`${voice.name} (${voice.lang})`;els.voice.append(option);
  });
  if(selected&&Number(selected)<els.voice.options.length)els.voice.value=selected;
}
populateVoices();speechSynthesis.onvoiceschanged=populateVoices;
function stopReading(){
  playbackId++;playing=false;clearInterval(boundaryTimer);boundaryTimer=null;activeUtterance=null;
  speechSynthesis.cancel();els.play.textContent='▶';els.playLabel.textContent='준비됨';highlight(-1);
}
function speak(){
  if(!words.length)return;
  if(playing){stopReading();return}
  playing=true;const current=++playbackId;
  const voice=speechSynthesis.getVoices().filter(v=>v.lang.startsWith('en'))[Number(els.voice.value)]||null;
  const rate=Number(els.rate.value);
  els.play.textContent='■';els.playLabel.textContent='읽고 있어요';els.status.textContent='강조된 구절을 따라 읽어보세요';
  function speakPart(start){
    if(current!==playbackId)return;
    if(start>=words.length){
      playing=false;els.play.textContent='▶';els.playLabel.textContent='페이지 완료';highlight(-1);return;
    }
    const end=Math.min(start+60,words.length),part=words.slice(start,end).map(w=>w.textContent).join(' ');
    const utterance=new SpeechSynthesisUtterance(part);activeUtterance=utterance;
    utterance.voice=voice;utterance.lang=voice?.lang||'en-US';utterance.rate=rate;
    let lastBoundaryAt=0,lastBoundaryIndex=start;
    utterance.onstart=()=>{
      if(current!==playbackId)return;
      highlight(start);lastBoundaryAt=performance.now();
      clearInterval(boundaryTimer);
      boundaryTimer=setInterval(()=>{
        if(current!==playbackId)return;
        const lag=performance.now()-lastBoundaryAt;
        if(lag<650)return;
        const estimate=Math.min(end-1,lastBoundaryIndex+Math.floor((lag-650)/1000*2.7*rate)+1);
        highlight(estimate);
      },200);
    };
    utterance.onboundary=e=>{
      if(current!==playbackId)return;
      const before=part.slice(0,e.charIndex).trim();
      lastBoundaryIndex=Math.min(start+(before?before.split(/\s+/).length:0),end-1);
      lastBoundaryAt=performance.now();highlight(lastBoundaryIndex);
    };
    utterance.onend=()=>{clearInterval(boundaryTimer);boundaryTimer=null;if(current===playbackId)speakPart(end)};
    utterance.onerror=()=>{if(current===playbackId){stopReading();els.status.textContent='음성 재생에 실패했습니다. 다른 목소리를 선택해 주세요.'}};
    speechSynthesis.speak(utterance);
  }
  speakPart(0);
}
function highlight(index){
  const next=index<0?-1:wordToPhrase[index];
  if(next===activePhrase)return;
  if(activePhrase>=0){const old=phrases[activePhrase];for(let i=old.start;i<=old.end;i++)words[i]?.classList.remove('active')}
  activePhrase=next;
  if(next>=0){
    const current=phrases[next];for(let i=current.start;i<=current.end;i++)words[i].classList.add('active');
    const marker=words[current.start],rect=marker.getBoundingClientRect(),viewport=els.reader.getBoundingClientRect();
    if(rect.top<viewport.top+100||rect.bottom>viewport.bottom-70){
      els.reader.scrollTo({top:els.reader.scrollTop+rect.top-viewport.top-160,behavior:'instant'});
    }
    els.progress.style.width=`${((current.end+1)/words.length)*100}%`;
  }
}
$('#closeReader').addEventListener('click',()=>{loadId++;stopAll();els.reader.classList.remove('open');els.reader.setAttribute('aria-hidden','true')});
els.play.addEventListener('click',speak);
els.recordingMode.addEventListener('click',()=>setMode('recording'));
els.browserMode.addEventListener('click',()=>setMode('browser'));
els.chapter.addEventListener('change',chooseTrack);
function updateRecordingToggle(){
  const paused=els.recording.paused;
  els.recordingToggle.innerHTML=`${paused?'▶ 재생':'Ⅱ 일시정지'} <kbd>Space</kbd>`;
  els.recordingToggle.setAttribute('aria-label',paused?'녹음 재생':'녹음 일시정지');
}
function toggleRecording(){
  if(!els.recording.src)return;
  if(els.recording.paused)els.recording.play().catch(()=>{els.recordingStatus.textContent='재생할 수 없습니다. 다른 장을 선택해 주세요.'});
  else els.recording.pause();
}
els.recordingToggle.addEventListener('click',toggleRecording);
els.recording.addEventListener('play',updateRecordingToggle);
els.recording.addEventListener('pause',updateRecordingToggle);
document.addEventListener('keydown',event=>{
  if(event.code!=='Space'||!els.reader.classList.contains('open')||els.recordingPanel.hidden||event.repeat)return;
  if(event.target.closest?.('input,select,textarea,audio,[contenteditable="true"]'))return;
  event.preventDefault();toggleRecording();
});
els.recording.addEventListener('timeupdate',followRecording);
els.recording.addEventListener('seeked',followRecording);
els.recording.addEventListener('loadedmetadata',followRecording);
els.area.addEventListener('click',event=>{
  if(els.recordingPanel.hidden||!pages.length)return;
  const word=event.target.closest?.('.word');if(!word||!els.area.contains(word))return;
  const estimate=estimatedWord();if(estimate===null)return;
  syncOffsetWords=pageStarts[page]+words.indexOf(word)-estimate;
  followRecording();
  els.recordingStatus.textContent='예상 위치를 맞췄습니다 · 어긋나면 현재 구절을 다시 누르세요';
});
els.recording.addEventListener('error',()=>{
  updateRecordingToggle();
  if(!els.recording.src)return;
  const current=els.recording.currentSrc||els.recording.src;
  if(!els.recording.dataset.fallbackTried&&/_64kb\.mp3(?:$|\?)/i.test(current)){
    els.recording.dataset.fallbackTried='1';
    const backup=current.replace(/_64kb\.mp3/i,'_128kb.mp3');
    els.recording.src=backup;els.download.href=backup;els.recording.load();
    els.recordingStatus.textContent='다른 음질의 MP3로 다시 연결하는 중…';
    els.recording.play().catch(()=>{
      if(els.recordingStatus.textContent.includes('다시 연결하는 중'))els.recordingStatus.textContent='다시 연결했습니다. 재생 버튼을 눌러 주세요.';
    });
    return;
  }
  els.recordingStatus.textContent='MP3 재생에 실패했습니다. LibriVox 링크에서 들어 주세요.';
});
els.recording.addEventListener('ended',()=>{
  if(els.chapter.selectedIndex<sections.length-1){
    els.chapter.selectedIndex++;chooseTrack();els.recording.play().catch(()=>{els.recordingStatus.textContent='다음 장을 재생 버튼으로 시작해 주세요.'});
  }
});
function goToPage(index){
  showPage(index);
  if(!els.recordingPanel.hidden){const estimate=estimatedWord();if(estimate!==null){syncOffsetWords=pageStarts[page]-estimate;followRecording()}}
}
els.prev.addEventListener('click',()=>{if(page>0)goToPage(page-1)});
els.next.addEventListener('click',()=>{if(page<pages.length-1)goToPage(page+1)});
$('#search').addEventListener('input',event=>render($('.filter.active').dataset.filter,event.target.value));
document.querySelectorAll('.filter').forEach(button=>button.addEventListener('click',()=>{
  $('.filter.active').classList.remove('active');button.classList.add('active');render(button.dataset.filter,$('#search').value);
}));
render();
