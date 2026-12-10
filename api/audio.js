const catalogIds = new Map([
  [11,16702],[1661,314],[17396,56],[55,332],[1232,368],[1497,2707],
  [1404,670],[829,693],[996,21533],[1524,346],[8800,67],[34901,304]
]);

module.exports = async function handler(request,response){
  const catalogId=catalogIds.get(Number(request.query.id));
  if(!catalogId)return response.status(404).json({error:'No matched recording'});
  try{
    const source=await fetch(`https://librivox.org/api/feed/audiobooks/?id=${catalogId}&extended=1&format=json`);
    if(!source.ok)throw Error('Catalog unavailable');
    const book=(await source.json()).books?.[0];
    if(!book||String(book.id)!==String(catalogId))throw Error('Recording unavailable');
    const sections=(book.sections||[]).filter(section=>/^https:\/\/(www\.)?archive\.org\//.test(section.listen_url||'')).map(section=>({
      number:Number(section.section_number),title:section.title,mp3:section.listen_url,
      seconds:Number(section.playtime)||0,reader:(section.readers||[]).map(reader=>reader.display_name).join(', ')
    }));
    if(!sections.length)throw Error('No audio tracks');
    response.setHeader('Cache-Control','public, s-maxage=86400, stale-while-revalidate=604800');
    return response.status(200).json({title:book.title,source:book.url_librivox,sections});
  }catch{
    return response.status(502).json({error:'Recording unavailable'});
  }
};
