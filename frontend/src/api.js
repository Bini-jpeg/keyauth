async function req(path,opts={}){const r=await fetch(path,opts);if(!r.ok)throw new Error(await r.text());return r.json();}
const J=b=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
export const getPhrase    = (n=0)             => req(`/api/phrase?n=${n}`);
export const getAuthPhrase= ()                => req('/api/auth-phrase');
export const getUser      = u                 => req(`/api/user/${encodeURIComponent(u)}`);
export const getHistory   = u                 => req(`/api/history/${encodeURIComponent(u)}`);
export const resetUser    = u                 => req(`/api/user/${encodeURIComponent(u)}/reset`,{method:'DELETE'});
export const submitSample = (username,phrase_index,events) => req('/api/enroll/sample',J({username,phrase_index,events}));
export const trainModel   = username          => req('/api/enroll/train',J({username}));
export const authenticate = (username,events,sensitivity) => req(`/api/authenticate?sensitivity=${sensitivity}`,J({username,events}));
