// Reading window.localStorage can itself throw, before any Storage method runs.
// Returning null lets preference readers use their documented in-memory defaults;
// it deliberately does not provide a fake successful write for saved gear.
export function localPreferencesStorage(host=globalThis){
 try{return host.localStorage??null;}catch{return null;}
}
