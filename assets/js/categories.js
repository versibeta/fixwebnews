export function categoryTree(rows, activeOnly=true) {
 const visible=rows.filter(r=>!activeOnly||r.active);
 const groups=new Map();
 for(const r of visible){const key=r.parent_id||null;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
 for(const list of groups.values())list.sort((a,b)=>(a.sort_order-b.sort_order)||a.title.localeCompare(b.title));
 const walk=(parent,seen)=> (groups.get(parent)||[]).filter(r=>!seen.has(r.id)).map(r=>({...r,children:walk(r.id,new Set([...seen,r.id]))}));
 return walk(null,new Set());
}
export function flattenCategories(tree, depth=0, path=[]) {
 return tree.flatMap(r=>[{...r,depth,path:[...path,r.title]},...flattenCategories(r.children||[],depth+1,[...path,r.title])]);
}
export function categoryDescendants(rows,id){
 const found=new Set([id]);let changed=true;
 while(changed){changed=false;for(const r of rows)if(found.has(r.parent_id)&&!found.has(r.id)){found.add(r.id);changed=true;}}
 return found;
}
export function categoryLink(row){return '/?category='+encodeURIComponent(row.slug)}
export async function readCategories(client){
 const {data,error}=await client.from('categories').select('*').order('sort_order').order('title');
 if(error)throw error;return data||[];
}
