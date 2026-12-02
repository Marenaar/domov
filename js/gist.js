/* Jednorázový převod dat ze starého sdílení přes GitHub Gist (jen čtení). */
export async function readGist(token,gist){
  const H={Authorization:'Bearer '+token,Accept:'application/vnd.github+json'};
  const r=await fetch('https://api.github.com/gists/'+encodeURIComponent(gist),{headers:H});
  if(!r.ok)throw new Error('GitHub '+r.status);
  const f=(await r.json()).files['domov.json'];if(!f)throw new Error('gist neobsahuje domov.json');
  let c=f.content;
  if(f.truncated){const x=await fetch(f.raw_url);if(!x.ok)throw new Error('GitHub '+x.status);c=await x.text()}
  return JSON.parse(c);
}
