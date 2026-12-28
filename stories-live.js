import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.4/+esm';
const client=createClient('https://zbchujjagdllvrkwzbgu.supabase.co','sb_publishable_Makh4mp2sk8I2jPLVdqsRw_8LvT2_7u');
const archive=document.getElementById('archive');
const count=document.getElementById('count');
const search=document.getElementById('search');
async function load(){
 const {data,error}=await client.from('stories').select('id,title,excerpt,body,language,cover_image_path,published_at').eq('is_published',true).order('published_at',{ascending:false});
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
  const meta=document.createElement('small');meta.textContent='Published: '+(story.published_at?new Date(story.published_at).toLocaleDateString():'')+' · '+(story.language||'en').toUpperCase();
  label.append(title,meta);
  const plus=document.createElement('span');plus.className='plus';plus.textContent='＋';
  button.append(label,plus);
  const body=document.createElement('div');body.className='story-body';body.hidden=true;body.id=bodyId;
  if(story.cover_image_path){
   const image=document.createElement('img');image.className='story-image';image.alt=story.title;image.loading='lazy';
   image.src=story.cover_image_path.startsWith('http')?story.cover_image_path:client.storage.from('site-media').getPublicUrl(story.cover_image_path).data.publicUrl;
   body.append(image);
  }
  if(story.excerpt){const excerpt=document.createElement('p');const strong=document.createElement('strong');strong.textContent=story.excerpt;excerpt.append(strong);body.append(excerpt);}
  const text=document.createElement('p');text.textContent=story.body;body.append(text);
  button.addEventListener('click',()=>{const open=button.getAttribute('aria-expanded')==='true';button.setAttribute('aria-expanded',String(!open));body.hidden=open;plus.textContent=open?'＋':'−';});
  article.append(button,body);archive.append(article);
 }
 const cards=[...archive.querySelectorAll('.story-card')];
 cards.sort((a,b)=>new Date(b.dataset.date||0).getTime()-new Date(a.dataset.date||0).getTime());
 cards.forEach(card=>archive.append(card));
 if(data.length)count.textContent=document.querySelectorAll('.story-card').length+' stories';
}
load();
search?.addEventListener('input',()=>{
 const q=search.value.toLowerCase().trim(),cards=[...document.querySelectorAll('.story-card')];let visible=0;
 cards.forEach(card=>{const match=(card.dataset.title+' '+card.dataset.date+' '+card.innerText).toLowerCase().includes(q);card.hidden=!match;if(match)visible++;});
 count.textContent=visible+' of '+cards.length+' stories';
});
