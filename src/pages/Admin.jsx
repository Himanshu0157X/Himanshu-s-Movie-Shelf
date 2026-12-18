import { useState } from 'react'; import { addDoc,collection,deleteDoc,doc,setDoc,writeBatch } from 'firebase/firestore'; import { signInWithPopup,signOut } from 'firebase/auth'; import { Check,Download,LogIn,LogOut,Pencil,Plus,Trash2,Upload,X,Loader2 } from 'lucide-react'; import { auth,db,firebaseEnabled,googleProvider,isAdmin } from '../firebase'; import { useMovieShelf } from '../context/MovieShelfContext'; import { useAuth } from '../context/AuthContext';

const blank={title:'',year:new Date().getFullYear(),director:'',runtime:'',genres:'Drama',moods:'Emotional',rating:'8',story:'',characters:'',cinematography:'',emotion:'',rewatchability:'',poster:'',backdrop:'',tagline:'',myTake:'',whyIRecommend:'',whoShouldWatch:'Movie lovers',tags:'',trailerUrl:'',favorite:false,featured:false,draft:true};
const fields=[['title','Movie title','text'],['year','Release year','number'],['director','Director','text'],['runtime','Runtime (minutes)','number'],['rating','Your rating (0–10)','number'],['poster','Poster image URL','url'],['backdrop','Backdrop image URL','url'],['trailerUrl','Official trailer URL','url'],['genres','Genres','text'],['moods','Moods','text'],['tags','Tags','text'],['whoShouldWatch','Who should watch this?','text']];
const scoreFields=[['story','Story'],['characters','Characters'],['cinematography','Cinematography'],['emotion','Emotion'],['rewatchability','Rewatchability']];
const csvHeaders=['title','year','director','runtime','rating','genres','moods','tags','whoShouldWatch','poster','backdrop','trailerUrl','tagline','myTake','whyIRecommend','story','characters','cinematography','emotion','rewatchability','favorite','featured','draft'];
const exampleRow={title:'Interstellar',year:'2014',director:'Christopher Nolan',runtime:'169',rating:'9.5',genres:'Sci-Fi, Drama',moods:'Mind-Bending, Emotional',tags:'Epic, Space',whoShouldWatch:'Sci-fi dreamers, Anyone who likes to feel something',poster:'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=1200&q=85',backdrop:'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=1200&q=85',trailerUrl:'https://www.youtube.com/watch?v=zSWdZVtXT7E',tagline:'Some movies stay with you.',myTake:'A giant, aching space epic that somehow makes the universe feel intimate.',whyIRecommend:'Its ideas are huge, but the beating heart is a father trying to find his way home.',story:'9.5',characters:'9',cinematography:'10',emotion:'9.5',rewatchability:'9',favorite:'true',featured:'true',draft:'false'};
const toMovie=v=>({...v,year:Number(v.year),runtime:Number(v.runtime),rating:Number(v.rating),genres:v.genres.split(',').map(x=>x.trim()).filter(Boolean),moods:v.moods.split(',').map(x=>x.trim()).filter(Boolean),tags:v.tags.split(',').map(x=>x.trim()).filter(Boolean),whoShouldWatch:v.whoShouldWatch.split(',').map(x=>x.trim()).filter(Boolean),ratings:{story:Number(v.story),characters:Number(v.characters),cinematography:Number(v.cinematography),emotion:Number(v.emotion),rewatchability:Number(v.rewatchability)},addedAt:new Date().toISOString().slice(0,10),draft:v.draft===true||v.draft==='true'});

function parseCSV(text){
  if(text.startsWith('\uFEFF')) text=text.slice(1);
  const delimiter = text.includes(';') && !text.includes(',') ? ';' : ',';
  const rows=[];let cur='';let inQuotes=false;let row=[];
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ch==='"'){if(inQuotes&&text[i+1]==='"'){cur+='"';i++;}else{inQuotes=!inQuotes;}}
    else if(ch===delimiter&&!inQuotes){row.push(cur.trim());cur='';}
    else if((ch==='\n'||ch==='\r')&&!inQuotes){
      if(cur||row.length){row.push(cur.trim());if(row.some(c=>c))rows.push(row);}
      row=[];cur='';
      if(ch==='\r'&&text[i+1]==='\n')i++;
    }else{cur+=ch;}
  }
  if(cur||row.length){row.push(cur.trim());if(row.some(c=>c))rows.push(row);}
  if(rows.length===0)return {headers:[],rows:[]};
  const headers=rows[0].map(h=>h.toLowerCase().trim());
  return {headers,rows:rows.slice(1).filter(r=>r.some(c=>c)).map(r=>{
    const obj={};headers.forEach((h,i)=>{obj[h]=r[i]??'';});
    return obj;
  })};
}

const requiredFields=['title','genres','poster','mytake','whyrecommend'];
const optionalFields=['year','director','runtime','rating','genres','moods','tags','whoshouldwatch','poster','backdrop','trailerurl','tagline','mytake','whyrecommend','story','characters','cinematography','emotion','rewatchability','favorite','featured','draft'];

function validateRow(row,movies){
  const errors=[];
  const missing=[];
  requiredFields.forEach(f=>{if(!row[f]?.trim())missing.push(f);});
  if(missing.length)errors.push(`Missing required: ${missing.join(', ')}`);
  if(row.poster?.trim() && !/^https:\/\//i.test(row.poster))errors.push('Poster must be HTTPS');
  if(row.backdrop?.trim() && !/^https:\/\//i.test(row.backdrop))errors.push('Backdrop must be HTTPS');
  if(row.trailerurl?.trim() && !/^https:\/\//i.test(row.trailerurl))errors.push('Trailer must be HTTPS');
  const rating=Number(row.rating);if(row.rating?.trim() && (!Number.isFinite(rating)||rating<0||rating>10))errors.push('Rating 0–10');
  const year=Number(row.year);if(row.year?.trim() && (!Number.isFinite(year)||year<1888||year>2100))errors.push('Year 1888–2100');
  const runtime=row.runtime?Number(row.runtime):null;if(row.runtime?.trim() && (runtime===null||!Number.isFinite(runtime)||runtime<=0))errors.push('Runtime >0');
  scoreFields.forEach(([key,label])=>{const val=Number(row[key]);if(row[key]?.trim() && (!Number.isFinite(val)||val<0||val>10))errors.push(`${label} 0–10`);});
  const dup=movies.find(m=>m.title.toLowerCase()===row.title?.toLowerCase()&&String(m.year)===String(row.year));
  return {errors,missing,dup:dup?dup.id:null,found:Object.keys(row).filter(k=>row[k]?.trim())};
}

function normalizeRow(row){
  const out={...blank};
  csvHeaders.forEach(h=>{out[h]=row[h]??'';});
  ['favorite','featured','draft'].forEach(k=>{out[k]=out[k]==='true'||out[k]===true;});
  return out;
}

export default function Admin(){
  const {movies}=useMovieShelf();
  const {user}=useAuth();
  const [form,setForm]=useState(blank);
  const [editing,setEditing]=useState(null);
  const [message,setMessage]=useState('');
  const [deleteConfirm,setDeleteConfirm]=useState(null);
  const [importOpen,setImportOpen]=useState(false);
  const [importRows,setImportRows]=useState([]);
  const [importStatus,setImportStatus]=useState('idle');
  const [importProgress,setImportProgress]=useState({done:0,total:0,added:0,updated:0,skipped:0,errors:[]});
  const update=(key,value)=>setForm(v=>({...v,[key]:value}));
  const exportData=()=>{if(!movies.length)return;const blob=new Blob([JSON.stringify(movies,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`movies-${new Date().toISOString().slice(0,10)}.json`;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);setMessage(`Exported ${movies.length} movie${movies.length===1?'':'s'} as JSON.`);};
  if(!firebaseEnabled)return <Notice title="Connect Firebase first" text="Add your project values to a local .env file using .env.example, then restart the app."/>;
  if(!user)return <Notice title="Admin sign in" text="Sign in with the Google account configured as the shelf owner." action={()=>signInWithPopup(auth,googleProvider)} actionText="Sign in with Google"/>;
  if(!isAdmin(user))return <Notice title="This shelf is read-only" text={`${user.email} is not the configured admin account.`} action={()=>signOut(auth)} actionText="Sign out"/>;
  const edit=m=>{setEditing(m.id);setForm({...m,genres:m.genres.join(', '),moods:m.moods.join(', '),tags:m.tags.join(', '),whoShouldWatch:m.whoShouldWatch.join(', '),story:String(m.ratings?.story??''),characters:String(m.ratings?.characters??''),cinematography:String(m.ratings?.cinematography??''),emotion:String(m.ratings?.emotion??''),rewatchability:String(m.ratings?.rewatchability??''),draft:m.draft===true||m.draft==='true'});window.scrollTo({top:0,behavior:'smooth'})};
  const confirmDelete=id=>setDeleteConfirm(id);
  const cancelDelete=()=>setDeleteConfirm(null);
  const doDelete=async id=>{try{await deleteDoc(doc(db,'movies',id));setMessage('Deleted.');}catch(e){setMessage(`Could not delete: ${e?.message||'error'}`);}finally{setDeleteConfirm(null);}};
  const validate=()=>{const errors=[];if(!form.title.trim())errors.push('Title is required.');if(!form.genres.trim())errors.push('Genres are required.');if(!form.poster.trim())errors.push('Poster URL is required.');if(!form.myTake.trim())errors.push('My take is required.');if(!form.whyIRecommend.trim())errors.push('Why I recommend it is required.');const rating=Number(form.rating);if(!Number.isFinite(rating)||rating<0||rating>10)errors.push('Rating must be a number between 0 and 10.');const year=Number(form.year);if(!Number.isFinite(year)||year<1888||year>2100)errors.push('Year must be between 1888 and 2100.');const runtime=form.runtime?Number(form.runtime):null;if(runtime!==null&&(!Number.isFinite(runtime)||runtime<=0))errors.push('Runtime must be greater than 0.');const isHttps=url=>!url||/^https:\/\//i.test(url);if(form.poster&&!isHttps(form.poster))errors.push('Poster must be an HTTPS URL.');if(form.backdrop&&!isHttps(form.backdrop))errors.push('Backdrop must be an HTTPS URL.');if(form.trailerUrl&&!isHttps(form.trailerUrl))errors.push('Trailer must be an HTTPS URL.');scoreFields.forEach(([key,label])=>{const val=Number(form[key]);if(!form[key].trim())errors.push(`${label} is required.`);else if(!Number.isFinite(val)||val<0||val>10)errors.push(`${label} must be a number between 0 and 10.`);});return errors;};
  const submit=async e=>{e.preventDefault();const errors=validate();if(errors.length)return setMessage(errors.join(' '));const movie=toMovie(form);setMessage('Saving your recommendation…');try{if(editing)await setDoc(doc(db,'movies',editing),movie);else await addDoc(collection(db,'movies'),movie);setForm(blank);setEditing(null);setMessage('Saved to your shelf.')}catch(e){setMessage(`Could not save: ${e?.message||'check that your Firestore Rules are published.'}`)}};

  const downloadTemplate=()=>{const header=csvHeaders.join(',');const row=csvHeaders.map(h=>{const v=exampleRow[h]??'';return /[",\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v;}).join(',');const blob=new Blob([header+'\n'+row],{type:'text/csv'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='movie-import-template.csv';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);};

  const handleFile=e=>{const file=e.target.files[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const {headers,rows}=parseCSV(reader.result);const missingRequired=requiredFields.filter(f=>!headers.includes(f.toLowerCase()));const extraHeaders=headers.filter(h=>!optionalFields.includes(h.toLowerCase()) && !requiredFields.includes(h.toLowerCase()));const validated=rows.map((r,i)=>{const norm=normalizeRow(r);const {errors,missing,dup,found}=validateRow(norm,movies);return {index:i,original:r,normalized:norm,errors,missing,dup,found,status:errors.length?'error':dup?'duplicate':'valid',action:dup?'skip':'import'};});setImportRows(validated);setImportOpen(true);if(missingRequired.length)setMessage(`CSV missing required columns: ${missingRequired.join(', ')}`);if(extraHeaders.length)setMessage((prev=>prev+'\nExtra columns (ignored): '+extraHeaders.join(', ')));}catch(e){setMessage(`Failed to parse CSV: ${e.message}`);}};reader.readAsText(file);e.target.value='';};

  const setRowAction=(idx,action)=>setImportRows(r=>r.map((row,i)=>i===idx?{...row,action}:row));
  const toggleAllAction=(action)=>setImportRows(r=>r.map(row=>row.errors.length?row:{...row,action}));

  const runImport=async()=>{
    const toImport=importRows.filter(r=>r.action==='import'&&!r.errors.length);
    const toUpdate=importRows.filter(r=>r.action==='update'&&!r.errors.length);
    const all=[...toImport.map(r=>({...r,mode:'create'})),...toUpdate.map(r=>({...r,mode:'update'}))];
    if(!all.length){setMessage('No valid rows to import.');return;}
    setImportStatus('running');setImportProgress({done:0,total:all.length,added:0,updated:0,skipped:0,errors:[]});
    const BATCH_SIZE=400;
    for(let i=0;i<all.length;i+=BATCH_SIZE){
      const chunk=all.slice(i,i+BATCH_SIZE);
      const batch=writeBatch(db);
      for(const row of chunk){
        const movie=toMovie(row.normalized);
        if(row.mode==='update'){
          batch.update(doc(db,'movies',row.dup),movie);
        }else{
          batch.set(doc(collection(db,'movies')),movie);
        }
      }
      try{await batch.commit();}catch(e){setImportProgress(p=>({...p,errors:[...p.errors,`Batch ${Math.floor(i/BATCH_SIZE)+1} failed: ${e.message}`]}));break;}
      const added=chunk.filter(r=>r.mode==='create').length;
      const updated=chunk.filter(r=>r.mode==='update').length;
      setImportProgress(p=>({...p,done:p.done+chunk.length,added:p.added+added,updated:p.updated+updated}));
    }
    setImportStatus('done');setMessage(`Import complete: ${importProgress.added} added, ${importProgress.updated} updated, ${importRows.filter(r=>r.action==='skip').length} skipped.`);
  };

  const closeImport=()=>{setImportOpen(false);setImportRows([]);setImportStatus('idle');setImportProgress({done:0,total:0,added:0,updated:0,skipped:0,errors:[]});};

  const renderImportModal=()=>{
    if(!importOpen) return null;
    const close=()=>closeImport();
    if(importStatus==='idle'){
      return (
        <div className="import-modal-overlay" onClick={close}>
          <div className="import-modal" onClick={e=>e.stopPropagation()}>
            <header style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
              <h2>Bulk Import Movies</h2>
              <button className="text-button" onClick={close}><X size={20}/></button>
            </header>
            <p style={{color:'var(--fg-muted)',marginBottom:16}}>Preview rows below. Choose action for duplicates. Only valid rows can be imported.</p>
            <div style={{display:'flex',gap:8,marginBottom:12}}>
              <button className="text-button" onClick={()=>toggleAllAction('import')}>Import All Valid</button>
              <button className="text-button" onClick={()=>toggleAllAction('skip')}>Skip All</button>
            </div>
            {importRows.length>0 && (()=>{
              const first=importRows[0];
              const allHeaders=new Set(importRows.flatMap(r=>r.found||[]));
              const missingReq=requiredFields.filter(f=>!allHeaders.has(f));
              const extraCols=[...allHeaders].filter(h=>!optionalFields.includes(h) && !requiredFields.includes(h));
              return (
                <div style={{marginBottom:12,padding:12,background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:4,fontSize:12}}>
                  <strong>Column analysis:</strong>
                  <div style={{display:'flex',gap:24,flexWrap:'wrap',marginTop:8}}>
                    <div><strong>Found ({allHeaders.size}):</strong> {[...allHeaders].sort().join(', ')}</div>
                    {missingReq.length && <div style={{color:'var(--error)'}}><strong>Missing required:</strong> {missingReq.join(', ')}</div>}
                    {extraCols.length && <div style={{color:'var(--fg-muted)'}}><strong>Extra (ignored):</strong> {extraCols.join(', ')}</div>}
                  </div>
                </div>
              );
            })()}
            <div style={{maxHeight:500,overflow:'auto',border:'1px solid var(--border)',borderRadius:4}}>
              <table style={{width:'100%',borderCollapse:'collapse',fontSize:12}}>
                <thead>
                  <tr style={{background:'var(--bg-card)',position:'sticky',top:0}}>
                    <th style={{padding:8,textAlign:'left'}}>#</th>
                    <th style={{padding:8,textAlign:'left'}}>Title</th>
                    <th style={{padding:8,textAlign:'left'}}>Year</th>
                    <th style={{padding:8,textAlign:'left'}}>Status</th>
                    <th style={{padding:8,textAlign:'left'}}>Errors</th>
                    <th style={{padding:8,textAlign:'left'}}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {importRows.map((row,i)=>
                    <tr key={i} style={{borderBottom:'1px solid var(--border)',background:row.errors.length?'var(--error-bg)':row.dup?'#fff8e1':''}}>
                      <td style={{padding:8}}>{i+1}</td>
                      <td style={{padding:8}}>{row.normalized.title}</td>
                      <td style={{padding:8}}>{row.normalized.year}</td>
                      <td style={{padding:8}}>
                        <span style={{
                          display:'inline-block',padding:'2px 8px',borderRadius:4,fontSize:11,
                          background: row.errors.length ? 'var(--error)' : row.dup ? '#fff3cd' : 'var(--success)',
                          color: row.errors.length ? '#15100b' : row.dup ? '#856404' : '#15100b'
                        }}>
                          {row.errors.length ? 'Invalid' : row.dup ? 'Duplicate' : 'Valid'}
                        </span>
                      </td>
                      <td style={{padding:8,color:'var(--error)',maxWidth:300,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                        {row.errors.join('; ')}
                      </td>
                      <td style={{padding:8}}>
                        {row.errors.length ? (
                          <span style={{color:'var(--fg-muted)'}}>—</span>
                        ) : (
                          <select value={row.action} onChange={e=>setRowAction(i,e.target.value)} style={{padding:'4px 8px',border:'1px solid var(--border)',borderRadius:3,background:'var(--bg-card)',color:'var(--fg)'}}>
                            <option value="import">Import</option>
                            <option value="update">Update existing</option>
                            <option value="skip">Skip</option>
                          </select>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div style={{display:'flex',justifyContent:'flex-end',gap:12,marginTop:16}}>
              <button className="primary" onClick={runImport} disabled={!importRows.some(r=>r.action==='import'&&!r.errors.length) || importStatus==='running'}>
                {importStatus==='running' && <Loader2 size={16} style={{animation:'spin 1s linear infinite'}} />}
                {importStatus==='running' ? 'Importing...' : 'Confirm Import'}
              </button>
            </div>
          </div>
        </div>
      );
    }
    if(importStatus==='running'){
      return (
        <div className="import-modal-overlay">
          <div className="import-modal" onClick={e=>e.stopPropagation()}>
            <header style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
              <h2>Bulk Import Movies</h2>
              <button className="text-button" disabled><X size={20}/></button>
            </header>
            <p style={{color:'var(--fg-muted)',marginBottom:16}}>Importing…</p>
            <div style={{height:8,background:'var(--bg-card)',borderRadius:4,overflow:'hidden'}}>
              <div style={{height:'100%',background:'var(--accent)',width:`${(importProgress.done/importProgress.total*100).toFixed(1)}%`,transition:'width .3s'}}/>
            </div>
            <p style={{marginTop:8,fontSize:13,color:'var(--fg-muted)'}}>{importProgress.done}/{importProgress.total} processed</p>
          </div>
        </div>
      );
    }
    if(importStatus==='done'){
      return (
        <div className="import-modal-overlay" onClick={()=>closeImport()}>
          <div className="import-modal" onClick={e=>e.stopPropagation()}>
            <header style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
              <h2>Bulk Import Movies</h2>
              <button className="text-button" onClick={closeImport}><X size={20}/></button>
            </header>
            <p style={{color:'var(--success)',fontWeight:600,marginBottom:16}}>Import Complete</p>
            <ul style={{color:'var(--fg-muted)',fontSize:13}}>
              <li>Added: {importProgress.added}</li>
              <li>Updated: {importProgress.updated}</li>
              <li>Skipped: {importRows.filter(r=>r.action==='skip').length}</li>
              <li>Errors: {importProgress.errors.length}</li>
            </ul>
            {importProgress.errors.length && (
              <details style={{marginTop:12,color:'var(--error)',fontSize:12}}>
                <summary>Error details</summary>
                <pre style={{whiteSpace:'pre-wrap'}}>{importProgress.errors.join('\n')}</pre>
              </details>
            )}
            <div style={{display:'flex',justifyContent:'flex-end',marginTop:16}}>
              <button className="primary" onClick={closeImport}>Done</button>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="page admin">
      <header className="admin-header">
        <div><p className="eyebrow">OWNER DASHBOARD</p><h1>{editing?'Edit recommendation':'Publish a movie'}</h1><p>Everything you publish is visible to your friends instantly.</p></div>
        <button className="text-button" onClick={()=>signOut(auth)}><LogOut size={16}/> Sign out</button>
      </header>
      <form className="publisher" onSubmit={submit}>
        <section className="form-section"><div className="form-heading"><span>01</span><div><h2>The essentials</h2><p>The basics your visitors see first.</p></div></div>
          <div className="field-grid">{fields.slice(0,5).map(([key,label,type])=><Field key={key} label={label}><input required={key==='title'} type={type} min={type==='number'?'0':undefined} step={key==='rating'?'0.1':undefined} value={form[key]} onChange={e=>update(key,e.target.value)}/></Field>)}</div>
        </section>
        <section className="form-section"><div className="form-heading"><span>02</span><div><h2>Visuals & links</h2><p>Use public image and official trailer URLs.</p></div></div>
          <div className="field-grid">{fields.slice(5,8).map(([key,label,type])=><Field key={key} label={label} wide><input type={type} value={form[key]} onChange={e=>update(key,e.target.value)} placeholder="https://..."/></Field>)}</div>
        </section>
        <section className="form-section"><div className="form-heading"><span>03</span><div><h2>Your recommendation</h2><p>Keep notes personal and spoiler-free.</p></div></div>
          <div className="field-grid">{fields.slice(8).map(([key,label,type])=><Field key={key} label={`${label} (comma-separated)`} wide><input type={type} value={form[key]} onChange={e=>update(key,e.target.value)}/></Field>)}<Field label="My take" wide><textarea required value={form.myTake} onChange={e=>update('myTake',e.target.value)} placeholder="What stayed with you about this film?"/></Field><Field label="Why I recommend it" wide><textarea required value={form.whyIRecommend} onChange={e=>update('whyIRecommend',e.target.value)} placeholder="Why should a friend give it their evening?"/></Field></div>
        </section>
        <section className="form-section"><div className="form-heading"><span>04</span><div><h2>Scorecard</h2><p>Rate each aspect 0–10 (one decimal).</p></div></div>
          <div className="field-grid">{scoreFields.map(([key,label])=><Field key={key} label={label}><input required type="number" min="0" max="10" step="0.1" value={form[key]} onChange={e=>update(key,e.target.value)}/></Field>)}</div>
        </section>
        <section className="form-section switches"><label><input type="checkbox" checked={form.favorite} onChange={e=>update('favorite',e.target.checked)}/><span><b>Personal favourite</b><small>Feature it in your Top Picks collection.</small></span></label><label><input type="checkbox" checked={form.featured} onChange={e=>update('featured',e.target.checked)}/><span><b>Make current pick</b><small>Show it as the leading recommendation on Home.</small></span></label><label><input type="checkbox" checked={form.draft} onChange={e=>update('draft',e.target.checked)}/><span><b>Draft</b><small>Hide from public until unchecked.</small></span></label></section>
        <div className="publish-row"><div>{message&&<span className="save-message"><Check size={15}/>{message}</span>}</div><div>{editing&&<button type="button" className="text-button" onClick={()=>{setForm(blank);setEditing(null);setMessage('')}}>Cancel</button>}<button className="primary" type="submit"><Plus size={17}/>{editing?'Save changes':'Publish movie'}</button></div></div>
      </form>

      <section className="admin-library">
        <div className="admin-library-head">
          <div><p className="eyebrow">YOUR LIBRARY</p><h2>Published movies <small>{movies.length}</small></h2></div>
          <div style={{display:'flex',gap:12,alignItems:'center'}}>
            <button className="text-button" onClick={exportData} disabled={!movies.length}><Download size={16}/> Export JSON</button>
            <button className="text-button" onClick={downloadTemplate}><Download size={16}/> Download CSV Template</button>
            <label className="text-button" style={{cursor:'pointer'}}><Upload size={16}/> Import CSV<input type="file" accept=".csv" onChange={handleFile} style={{display:'none'}}/></label>
          </div>
        </div>
        {movies.length?movies.map(m=>deleteConfirm===m.id?(
          <article key={m.id} className="delete-confirm"><p>Delete <strong>{m.title}</strong>?</p><div className="confirm-actions"><button className="primary" onClick={()=>doDelete(m.id)}>Yes, delete</button><button className="text-button" onClick={cancelDelete}>Cancel</button></div></article>
        ):(
          <article key={m.id}><img src={m.poster} alt=""/><div><h3>{m.title}</h3><p>{m.year} · {m.genres?.join(', ')}</p></div><button onClick={()=>edit(m)} aria-label={`Edit ${m.title}`}><Pencil size={16}/> Edit</button><button className="delete" onClick={()=>confirmDelete(m.id)} aria-label={`Delete ${m.title}`}><Trash2 size={16}/></button></article>
        )):<p className="library-empty">Your first recommendation will appear here after publishing.</p>}
      </section>

      {renderImportModal()}
    </div>
  );
}

function Field({label,children,wide}){return <label className={wide?'wide':''}><span>{label}</span>{children}</label>};
function Notice({title,text,action,actionText}){return <div className="page admin-message"><p className="eyebrow">PRIVATE AREA</p><h1>{title}</h1><p>{text}</p>{action&&<button className="primary" onClick={action}><LogIn size={17}/>{actionText}</button>}</div>;};