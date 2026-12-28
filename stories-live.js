import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.4/+esm';
const client=createClient('https://zbchujjagdllvrkwzbgu.supabase.co','sb_publishable_Makh4mp2sk8I2jPLVdqsRw_8LvT2_7u');
const archive=document.getElementById('archive');
const count=document.getElementById('count');
const search=document.getElementById('search');
async function load(){
 const {data,error}=await client.from('stories').select('id,title,title_lt,excerpt,excerpt_lt,body,body_lt,language,cover_image_path,published_at').eq('is_published',true).order('published_at',{ascending:false});
 if(error){console.error('Could not load published stories:',error.message);return;}
 for(const story of data){
  const article=document.createElement('article');
  article.className='story-card database-story';
  article.dataset.title=story.title;
  article.dataset.date=story.published_at||'';
  const bodyId='db-story-'+story.id;
  const button=document.createElement('button');
  button.className='story-toggle';button.type='button';button.setAttribute('aria-controls',bodyId);button.setAttribute('aria-expanded','false');
  const label=document.createElement('span');
  const title=document.createElement('strong');title.textContent=story.title;
  label.append(title);
  if(story.title_lt){const translatedTitle=document.createElement('small');translatedTitle.className='story-title-lt';translatedTitle.textContent=story.title_lt;label.append(translatedTitle);}
  const meta=document.createElement('small');meta.textContent='Published: '+(story.published_at?new Date(story.published_at).toLocaleDateString():'')+' · '+(story.language||'en').toUpperCase();
  label.append(meta);
  const plus=document.createElement('span');plus.className='plus';plus.textContent='＋';
  button.append(label,plus);
  const body=document.createElement('div');body.className='story-body';body.hidden=true;body.id=bodyId;
  if(story.cover_image_path){
   const image=document.createElement('img');image.className='story-image';image.alt=story.title;image.loading='lazy';
   image.src=story.cover_image_path.startsWith('http')?story.cover_image_path:client.storage.from('site-media').getPublicUrl(story.cover_image_path).data.publicUrl;
   body.append(image);
  }
  const bilingual=document.createElement('div');bilingual.className=story.body_lt?'story-bilingual':'story-language-single';
  const english=document.createElement('section');english.className='story-language';
  const englishHeading=document.createElement('h3');englishHeading.textContent='English';english.append(englishHeading);
  if(story.excerpt){const excerpt=document.createElement('p');excerpt.className='story-excerpt';excerpt.textContent=story.excerpt;english.append(excerpt);}
  const englishText=document.createElement('p');englishText.textContent=story.body;english.append(englishText);bilingual.append(english);
  if(story.body_lt){const lithuanian=document.createElement('section');lithuanian.className='story-language';
   const lithuanianHeading=document.createElement('h3');lithuanianHeading.textContent='Lietuviškai';lithuanian.append(lithuanianHeading);
   if(story.excerpt_lt){const excerptLt=document.createElement('p');excerptLt.className='story-excerpt';excerptLt.textContent=story.excerpt_lt;lithuanian.append(excerptLt);}
   const lithuanianText=document.createElement('p');lithuanianText.textContent=story.body_lt;lithuanian.append(lithuanianText);bilingual.append(lithuanian);
  }
  body.append(bilingual);
  button.addEventListener('click',()=>{const open=button.getAttribute('aria-expanded')==='true';button.setAttribute('aria-expanded',String(!open));body.hidden=open;plus.textContent=open?'＋':'−';});
  article.append(button,body);
  const titleKey=value=>(value||'').normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().toLowerCase();
  const existing=[...archive.querySelectorAll('.story-card:not(.database-story)')].find(card=>{
   const existingTitle=card.dataset.title||card.querySelector('.story-toggle strong')?.textContent||'';
   return titleKey(existingTitle)===titleKey(story.title);
  });
  if(existing)existing.remove();
  archive.append(article);
 }
 const cards=[...archive.querySelectorAll('.story-card')];
 const timestamp=value=>{const parsed=Date.parse(value||'');return Number.isFinite(parsed)?parsed:0;};
 cards.sort((a,b)=>timestamp(b.dataset.date)-timestamp(a.dataset.date));
 cards.forEach(card=>archive.append(card));
 if(data.length)count.textContent=cards.length+' stories';
}
load();
search?.addEventListener('input',()=>{
 const q=search.value.toLowerCase().trim(),cards=[...document.querySelectorAll('.story-card')];let visible=0;
 cards.forEach(card=>{const match=(card.dataset.title+' '+card.dataset.date+' '+card.innerText).toLowerCase().includes(q);card.hidden=!match;if(match)visible++;});
 count.textContent=visible+' of '+cards.length+' stories';
});
