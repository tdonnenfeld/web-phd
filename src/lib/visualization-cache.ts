// Metadata only: never cache or aggregate measurements in this store.
type Entry = {expires: number; promise: Promise<unknown>};
export class MetadataCache {
  private entries = new Map<string, Entry>();
  private ttl:number;
  private maxEntries:number;
  constructor(ttl=60_000,maxEntries=128){this.ttl=ttl;this.maxEntries=maxEntries;}
  get<T>(key:string, load:()=>Promise<T>):Promise<T> {
    const cached=this.entries.get(key);
    if(cached && cached.expires>Date.now())return cached.promise as Promise<T>;
    const promise=Promise.resolve().then(load);
    const entry={expires:Date.now()+this.ttl,promise};
    this.entries.delete(key);
    this.entries.set(key,entry);
    while(this.entries.size>this.maxEntries)this.entries.delete(this.entries.keys().next().value!);
    promise.catch(()=>{if(this.entries.get(key)===entry)this.entries.delete(key);});
    return promise;
  }
  clear(){this.entries.clear();}
}
// Next's route bundles can share a Node process. TTL also bounds staleness when
// multiple processes are running or an operator imports data directly in SQL.
const host=globalThis as typeof globalThis & {phdVisualizationMetadata?:MetadataCache};
export const metadataCache=host.phdVisualizationMetadata??=new MetadataCache();
